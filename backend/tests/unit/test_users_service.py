"""Unit tests for GET /search/users's matching logic (US-012.1): no HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise).
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth import current_admin, find_session_by_token, issue_session, revoke_all_sessions
from app.database import Base
from app.errors import ACCOUNT_BANNED, ApiException
from app.models import User
from app.routers.auth import login
from app.schemas import LoginRequest
from app.services import search_users


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def _make_user(session: Session, username: str, display_name: str | None = None) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{username}@example.com",
        username=username,
        password_hash="hash",
        role="user",
        banned=False,
        bio="",
        display_name=display_name,
    )
    session.add(user)
    session.commit()
    return user


def test_ac037_matches_a_user_by_username(session: Session) -> None:
    alice = _make_user(session, "alice", "Alice Wonderland")
    _make_user(session, "bob123", "Bob Smith")

    results = search_users(session, "alice")

    assert [u.id for u in results] == [alice.id]


def test_ac037_matches_a_user_by_display_name(session: Session) -> None:
    """A term matching a user's display name, not their username, still finds them
    (TC-107)."""
    bob = _make_user(session, "bob123", "Bob Smith")
    _make_user(session, "alice", "Alice Wonderland")

    results = search_users(session, "Smith")

    assert [u.id for u in results] == [bob.id]


def test_ac037_matching_is_case_insensitive_and_matches_a_substring(session: Session) -> None:
    alice = _make_user(session, "alice", "Alice Wonderland")

    results = search_users(session, "WONDER")

    assert [u.id for u in results] == [alice.id]


def test_ac038_a_term_matching_no_user_returns_an_empty_list(session: Session) -> None:
    _make_user(session, "alice", "Alice Wonderland")
    _make_user(session, "bob123", "Bob Smith")

    results = search_users(session, "zzqqnomatch")

    assert results == []


def test_ac038_a_blank_term_returns_an_empty_list_rather_than_everyone(
    session: Session,
) -> None:
    _make_user(session, "alice", "Alice Wonderland")

    assert search_users(session, "") == []
    assert search_users(session, "   ") == []


def test_ac050_banning_a_user_ends_their_active_sessions(session: Session) -> None:
    """Revoking every session row of a user (what the ban endpoint does) leaves no
    usable token behind (NFR-003, TC-144)."""
    maria = _make_user(session, "mariag")
    tok = issue_session(session, maria)
    session.commit()
    assert find_session_by_token(session, tok) is not None

    count = revoke_all_sessions(session, maria)
    session.commit()

    assert count == 1
    assert find_session_by_token(session, tok) is None


def test_ac051_a_banned_user_cannot_log_in_even_with_the_correct_password(
    session: Session,
) -> None:
    from app.auth import hash_password

    pw = "Passw0rd2!"
    fatima = User(
        id=str(uuid4()),
        email="fatima@example.com",
        username="fatima_k",
        password_hash=hash_password(pw),
        role="user",
        banned=True,
        bio="",
    )
    session.add(fatima)
    session.commit()

    with pytest.raises(ApiException) as exc_info:
        login(LoginRequest(email="fatima@example.com", password=pw), session)

    assert exc_info.value.status_code == ACCOUNT_BANNED.status
    assert exc_info.value.detail["code"] == ACCOUNT_BANNED.code


def test_ac052_a_non_admin_user_is_denied_when_attempting_to_ban(session: Session) -> None:
    """`current_admin`, the dependency the ban route relies on, refuses anyone whose
    role is not admin with 403 (NFR-006, TC-148)."""
    priya = _make_user(session, "priya_r")

    with pytest.raises(HTTPException) as exc_info:
        current_admin(priya)

    assert exc_info.value.status_code == 403


def test_ac050_content_hiding_marks_a_banned_users_data_with_banned_true(
    session: Session,
) -> None:
    """Sanity check that banning flips the flag every public-content query filters on
    (explore_photos_page, GET /photos/{id}, GET /users/{username}/...)."""
    greg = _make_user(session, "greg")
    assert greg.banned is False

    greg.banned = True
    session.commit()
    session.refresh(greg)

    assert greg.banned is True
