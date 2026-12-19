"""Unit tests for the signup logic (US-001.1): no HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise), fast enough
to run per test.
"""

from collections.abc import Iterator

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth import (
    USER_ROLE,
    create_user,
    find_user,
    find_user_by_username,
    verify_password,
)
from app.database import Base
from app.errors import EMAIL_IN_USE, USERNAME_TAKEN, ApiException
from app.routers.auth import signup
from app.schemas import SignupRequest


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def test_ac001_password_is_stored_only_as_a_hash(session: Session) -> None:
    pw = "StrongPass!23"
    user = create_user(
        session, email="nora@example.com", username="nora", password=pw, role=USER_ROLE
    )

    assert user.password_hash != pw
    assert pw not in user.password_hash
    assert verify_password(pw, user.password_hash) is True
    assert verify_password("wrong-password", user.password_hash) is False


def test_ac001_signup_creates_account_and_signs_in(session: Session) -> None:
    body = SignupRequest(
        email="nora.new@example.com", password="StrongPass!23", username="nora_newuser"
    )

    result = signup(body, session)

    assert result.token
    assert result.email == "nora.new@example.com"
    assert result.username == "nora_newuser"
    stored = find_user(session, "nora.new@example.com")
    assert stored is not None
    assert stored.username == "nora_newuser"


def test_ac002_rejects_a_taken_username(session: Session) -> None:
    create_user(
        session,
        email="mia@example.com",
        username="mia_photos",
        password="NewPass!456",
        role=USER_ROLE,
    )
    body = SignupRequest(
        email="new.user1@example.com", password="NewPass!456", username="mia_photos"
    )

    with pytest.raises(ApiException) as exc_info:
        signup(body, session)

    assert exc_info.value.status_code == USERNAME_TAKEN.status
    assert exc_info.value.detail["code"] == USERNAME_TAKEN.code
    assert find_user(session, "new.user1@example.com") is None


def test_ac003_rejects_an_email_already_registered(session: Session) -> None:
    create_user(
        session,
        email="taken@example.com",
        username="taken_user",
        password="AnotherPass!789",
        role=USER_ROLE,
    )
    body = SignupRequest(
        email="taken@example.com", password="AnotherPass!789", username="brand_new_user"
    )

    with pytest.raises(ApiException) as exc_info:
        signup(body, session)

    assert exc_info.value.status_code == EMAIL_IN_USE.status
    assert exc_info.value.detail["code"] == EMAIL_IN_USE.code
    assert find_user_by_username(session, "brand_new_user") is None


def test_ac004_rejects_a_blank_username() -> None:
    with pytest.raises(ValidationError):
        SignupRequest(email="blank.test@example.com", password="BlankPass!123", username="")


def test_ac004_rejects_an_invalid_email_format() -> None:
    with pytest.raises(ValidationError):
        SignupRequest(
            email="not-an-email", password="InvalidEmail!123", username="invalid_email_user"
        )
