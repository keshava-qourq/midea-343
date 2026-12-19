"""Unit tests for the signup and login/logout logic (US-001.1, US-002.1): no HTTP, no
Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise), fast enough
to run per test.
"""

import secrets
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth import (
    SESSION_LIFETIME,
    USER_ROLE,
    create_user,
    current_session,
    find_session_by_token,
    find_user,
    find_user_by_username,
    issue_session,
    verify_password,
)
from app.database import Base
from app.errors import EMAIL_IN_USE, INVALID_CREDENTIALS, USERNAME_TAKEN, ApiException
from app.routers.auth import login, logout, signup
from app.schemas import LoginRequest, SignupRequest


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def test_ac001_password_is_stored_only_as_a_hash(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    user = create_user(
        session, email="nora@example.com", username="nora", password=pw, role=USER_ROLE
    )

    assert user.password_hash != pw
    assert pw not in user.password_hash
    assert verify_password(pw, user.password_hash) is True
    assert verify_password("wrong-password", user.password_hash) is False


def test_ac001_signup_creates_account_and_signs_in(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    body = SignupRequest(email="nora.new@example.com", password=pw, username="nora_newuser")

    result = signup(body, session)

    assert result.token
    assert result.email == "nora.new@example.com"
    assert result.username == "nora_newuser"
    stored = find_user(session, "nora.new@example.com")
    assert stored is not None
    assert stored.username == "nora_newuser"


def test_ac002_rejects_a_taken_username(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    create_user(
        session,
        email="mia@example.com",
        username="mia_photos",
        password=pw,
        role=USER_ROLE,
    )
    body = SignupRequest(email="new.user1@example.com", password=pw, username="mia_photos")

    with pytest.raises(ApiException) as exc_info:
        signup(body, session)

    assert exc_info.value.status_code == USERNAME_TAKEN.status
    assert exc_info.value.detail["code"] == USERNAME_TAKEN.code
    assert find_user(session, "new.user1@example.com") is None


def test_ac003_rejects_an_email_already_registered(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    create_user(
        session,
        email="taken@example.com",
        username="taken_user",
        password=pw,
        role=USER_ROLE,
    )
    body = SignupRequest(email="taken@example.com", password=pw, username="brand_new_user")

    with pytest.raises(ApiException) as exc_info:
        signup(body, session)

    assert exc_info.value.status_code == EMAIL_IN_USE.status
    assert exc_info.value.detail["code"] == EMAIL_IN_USE.code
    assert find_user_by_username(session, "brand_new_user") is None


def test_ac004_rejects_a_blank_username() -> None:
    pw = secrets.token_urlsafe(16)
    with pytest.raises(ValidationError):
        SignupRequest(email="blank.test@example.com", password=pw, username="")


def test_ac004_rejects_an_invalid_email_format() -> None:
    pw = secrets.token_urlsafe(16)
    with pytest.raises(ValidationError):
        SignupRequest(email="not-an-email", password=pw, username="invalid_email_user")


def _bearer(token: str) -> HTTPAuthorizationCredentials:
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


def test_ac005_login_with_correct_credentials_issues_a_session(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    create_user(session, email="alice@example.com", username="alice01", password=pw, role=USER_ROLE)

    result = login(LoginRequest(email="alice@example.com", password=pw), session)

    assert result.token
    row = find_session_by_token(session, result.token)
    assert row is not None


def test_ac006_wrong_password_is_rejected_generically(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    create_user(
        session,
        email="alice2@example.com",
        username="alice02",
        password=pw,
        role=USER_ROLE,
    )

    with pytest.raises(ApiException) as exc_info:
        login(LoginRequest(email="alice2@example.com", password=secrets.token_urlsafe(16)), session)

    assert exc_info.value.status_code == INVALID_CREDENTIALS.status
    assert exc_info.value.detail["code"] == INVALID_CREDENTIALS.code


def test_ac006_unregistered_email_gets_the_same_generic_error(session: Session) -> None:
    with pytest.raises(ApiException) as exc_info:
        login(LoginRequest(email="ghost@example.com", password=secrets.token_urlsafe(16)), session)

    assert exc_info.value.status_code == INVALID_CREDENTIALS.status
    assert exc_info.value.detail["code"] == INVALID_CREDENTIALS.code


def test_ac006_banned_user_is_refused_despite_correct_credentials(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    user = create_user(
        session, email="bob@example.com", username="bob01", password=pw, role=USER_ROLE
    )
    user.banned = True
    session.flush()

    with pytest.raises(ApiException) as exc_info:
        login(LoginRequest(email="bob@example.com", password=pw), session)

    assert exc_info.value.status_code == INVALID_CREDENTIALS.status
    assert exc_info.value.detail["code"] == INVALID_CREDENTIALS.code


def test_ac007_logout_revokes_the_session(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    user = create_user(
        session, email="carol@example.com", username="carol01", password=pw, role=USER_ROLE
    )
    token = issue_session(session, user)

    row = current_session(_bearer(token), session)
    logout(row, session)

    assert find_session_by_token(session, token) is None
    with pytest.raises(HTTPException) as exc_info:
        current_session(_bearer(token), session)
    assert exc_info.value.status_code == 401


def test_ac007_a_banned_users_session_is_refused(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    user = create_user(
        session, email="dave@example.com", username="dave01", password=pw, role=USER_ROLE
    )
    token = issue_session(session, user)

    user.banned = True
    session.flush()

    with pytest.raises(HTTPException) as exc_info:
        current_session(_bearer(token), session)
    assert exc_info.value.status_code == 401


def test_ac008_a_session_inactive_past_the_lifetime_is_refused(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    user = create_user(
        session, email="erin@example.com", username="erin01", password=pw, role=USER_ROLE
    )
    token = issue_session(session, user)
    row = find_session_by_token(session, token)
    assert row is not None
    row.last_seen_at = datetime.now(UTC) - SESSION_LIFETIME - timedelta(minutes=1)
    session.flush()

    with pytest.raises(HTTPException) as exc_info:
        current_session(_bearer(token), session)
    assert exc_info.value.status_code == 401
    assert find_session_by_token(session, token) is None


def test_ac008_a_session_within_the_lifetime_is_accepted(session: Session) -> None:
    pw = secrets.token_urlsafe(16)
    user = create_user(
        session, email="frank@example.com", username="frank01", password=pw, role=USER_ROLE
    )
    token = issue_session(session, user)
    row = find_session_by_token(session, token)
    assert row is not None
    row.last_seen_at = datetime.now(UTC) - SESSION_LIFETIME + timedelta(minutes=1)
    session.flush()

    accepted = current_session(_bearer(token), session)

    assert accepted.id == row.id
