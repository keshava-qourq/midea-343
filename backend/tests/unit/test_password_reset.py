"""Unit tests for the password-reset request/confirm logic (US-003.2, US-003.3): no
HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise), fast enough
to run per test.
"""

import secrets
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

import app.services as services_module
from app.auth import (
    RESET_TOKEN_LIFETIME,
    USER_ROLE,
    create_user,
    find_reset_token,
    find_user,
    issue_password_reset_token,
    reset_token_is_valid,
    verify_password,
)
from app.database import Base
from app.errors import RESET_TOKEN_INVALID, ApiException
from app.routers.password_reset import confirm_password_reset, request_password_reset
from app.schemas import PasswordResetConfirmRequest, PasswordResetRequestRequest


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def _make_user(session: Session, email: str) -> tuple[str, object]:
    pw = secrets.token_urlsafe(16)
    user = create_user(
        session, email=email, username=email.split("@")[0], password=pw, role=USER_ROLE
    )
    return pw, user


def test_ac009_requesting_a_reset_issues_a_valid_unused_unexpired_token(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("SENDGRID_API_KEY", raising=False)
    _, user = _make_user(session, "alice@example.com")

    request_password_reset(PasswordResetRequestRequest(email="alice@example.com"), session)

    from app.models import PasswordResetToken

    tokens = session.query(PasswordResetToken).filter_by(user_id=user.id).all()
    assert len(tokens) == 1
    row = tokens[0]
    assert row.used_at is None
    assert reset_token_is_valid(row) is True


def test_ac009_sends_the_reset_email_via_sendgrid_when_configured(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _, user = _make_user(session, "bea@example.com")
    sent: dict[str, object] = {}

    class _FakeResponse:
        def send(self, message: object) -> None:
            sent["message"] = message

    class _FakeClient:
        def __init__(self, api_key: str) -> None:
            sent["api_key"] = api_key

        def send(self, message: object) -> None:
            sent["message"] = message

    monkeypatch.setenv("SENDGRID_API_KEY", secrets.token_urlsafe(16))
    monkeypatch.setattr(services_module, "SendGridAPIClient", _FakeClient)

    request_password_reset(PasswordResetRequestRequest(email="bea@example.com"), session)

    assert "message" in sent


def test_ac010_unregistered_email_gets_same_confirmation_and_no_token(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("SENDGRID_API_KEY", raising=False)

    registered_result = request_password_reset(
        PasswordResetRequestRequest(email="unknown@example.com"), session
    )

    from app.models import PasswordResetToken

    assert session.query(PasswordResetToken).count() == 0
    assert find_user(session, "unknown@example.com") is None
    assert (
        registered_result.message
        == "If that email is registered, a password reset link has been sent."
    )


def test_ac011_valid_token_updates_password_as_hash_only_and_invalidates_token(
    session: Session,
) -> None:
    old_pw, user = _make_user(session, "mia@example.com")
    old_hash = user.password_hash
    token = issue_password_reset_token(session, user)
    session.commit()

    new_pw = secrets.token_urlsafe(16)
    confirm_password_reset(
        PasswordResetConfirmRequest(token=token, new_password=new_pw, confirm_password=new_pw),
        session,
    )

    assert user.password_hash != old_hash
    assert new_pw not in user.password_hash
    assert verify_password(new_pw, user.password_hash) is True
    assert verify_password(old_pw, user.password_hash) is False

    row = find_reset_token(session, token)
    assert row is not None
    assert row.used_at is not None
    assert reset_token_is_valid(row) is False


def test_ac012_reusing_an_already_used_token_is_rejected(session: Session) -> None:
    _, user = _make_user(session, "noah@example.com")
    token = issue_password_reset_token(session, user)
    session.commit()
    first_pw = secrets.token_urlsafe(16)
    confirm_password_reset(
        PasswordResetConfirmRequest(token=token, new_password=first_pw, confirm_password=first_pw),
        session,
    )

    with pytest.raises(ApiException) as exc_info:
        second_pw = secrets.token_urlsafe(16)
        confirm_password_reset(
            PasswordResetConfirmRequest(
                token=token, new_password=second_pw, confirm_password=second_pw
            ),
            session,
        )

    assert exc_info.value.status_code == RESET_TOKEN_INVALID.status
    assert exc_info.value.detail["code"] == RESET_TOKEN_INVALID.code


def test_ac012_expired_token_is_rejected_and_password_unchanged(session: Session) -> None:
    _, user = _make_user(session, "ethan@example.com")
    old_hash = user.password_hash
    token = issue_password_reset_token(session, user)
    session.commit()
    row = find_reset_token(session, token)
    assert row is not None
    row.expires_at = datetime.now(UTC) - timedelta(minutes=1)
    session.flush()

    with pytest.raises(ApiException) as exc_info:
        new_pw = secrets.token_urlsafe(16)
        confirm_password_reset(
            PasswordResetConfirmRequest(token=token, new_password=new_pw, confirm_password=new_pw),
            session,
        )

    assert exc_info.value.status_code == RESET_TOKEN_INVALID.status
    assert exc_info.value.detail["code"] == RESET_TOKEN_INVALID.code
    assert user.password_hash == old_hash


def test_ac012_unknown_token_is_rejected(session: Session) -> None:
    with pytest.raises(ApiException) as exc_info:
        new_pw = secrets.token_urlsafe(16)
        confirm_password_reset(
            PasswordResetConfirmRequest(
                token="not-a-real-token", new_password=new_pw, confirm_password=new_pw
            ),
            session,
        )

    assert exc_info.value.status_code == RESET_TOKEN_INVALID.status
    assert exc_info.value.detail["code"] == RESET_TOKEN_INVALID.code


def test_ac011_rejects_mismatched_new_and_confirm_password() -> None:
    from pydantic import ValidationError

    with pytest.raises(ValidationError):
        PasswordResetConfirmRequest(
            token="irrelevant-token",
            new_password=secrets.token_urlsafe(16),
            confirm_password=secrets.token_urlsafe(16),
        )


def test_reset_token_lifetime_is_a_positive_duration() -> None:
    assert RESET_TOKEN_LIFETIME > timedelta(0)
