"""Unit tests for GET /search/users's matching logic (US-012.1): no HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise).
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import User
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
