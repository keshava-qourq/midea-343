"""Unit tests for the home feed logic (US-009.1): no HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise).
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Photo, User
from app.services import feed_photos_page, follow_user


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def _make_user(db: Session, username: str) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{username}@example.com",
        username=username,
        password_hash="x",
        role="user",
        banned=False,
        bio="",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _make_photo(db: Session, owner: User, created_at: datetime, caption: str = "") -> Photo:
    photo = Photo(
        id=str(uuid4()),
        owner_id=owner.id,
        caption=caption,
        status="completed",
        content_type="image/jpeg",
        original_key=f"originals/{uuid4()}.jpg",
        thumbnail_key=None,
        exif_stripped=False,
        created_at=created_at,
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return photo


def test_ac028_feed_returns_followed_users_photos_newest_first(session: Session) -> None:
    """TC-076: Alice follows Bob and Carol; Carol's later photo P2 comes before Bob's
    earlier photo P1."""
    alice = _make_user(session, "alice")
    bob = _make_user(session, "bob")
    carol = _make_user(session, "carol")
    follow_user(session, alice, bob)
    follow_user(session, alice, carol)
    base = datetime(2026, 12, 18, 10, 0, tzinfo=UTC)
    p1 = _make_photo(session, bob, base, caption="Lazy Sunday")
    p2 = _make_photo(session, carol, base + timedelta(hours=1), caption="City lights")

    items, _next_cursor = feed_photos_page(session, alice.id, cursor=None)

    assert [p.id for p in items] == [p2.id, p1.id]


def test_ac029_feed_is_empty_when_the_caller_follows_no_one(session: Session) -> None:
    """TC-080: Dana follows no one, so her feed has nothing to show."""
    dana = _make_user(session, "dana")

    items, next_cursor = feed_photos_page(session, dana.id, cursor=None)

    assert items == []
    assert next_cursor is None


def test_ac029_feed_is_empty_when_followed_users_have_no_photos(session: Session) -> None:
    """TC-081: Eva follows Frank, but Frank has not uploaded any photos."""
    eva = _make_user(session, "eva")
    frank = _make_user(session, "frank")
    follow_user(session, eva, frank)

    items, next_cursor = feed_photos_page(session, eva.id, cursor=None)

    assert items == []
    assert next_cursor is None


def test_ac030_a_newly_uploaded_photo_appears_at_the_top_of_the_feed(session: Session) -> None:
    """TC-084: Gina follows Hank, who already has 'Beach day'; once he uploads 'Up the
    mountain', it comes back first."""
    gina = _make_user(session, "gina")
    hank = _make_user(session, "hank")
    follow_user(session, gina, hank)
    beach_day = _make_photo(
        session, hank, datetime(2026, 12, 18, 8, 0, tzinfo=UTC), caption="Beach day"
    )

    items, _next_cursor = feed_photos_page(session, gina.id, cursor=None)
    assert [p.id for p in items] == [beach_day.id]

    up_the_mountain = _make_photo(
        session, hank, datetime(2026, 12, 19, 9, 0, tzinfo=UTC), caption="Up the mountain"
    )
    items, _next_cursor = feed_photos_page(session, gina.id, cursor=None)

    assert [p.id for p in items] == [up_the_mountain.id, beach_day.id]


def test_ac028_feed_never_includes_photos_from_users_not_followed(session: Session) -> None:
    alice = _make_user(session, "alice")
    stranger = _make_user(session, "stranger")
    _make_photo(session, stranger, datetime.now(UTC))

    items, _next_cursor = feed_photos_page(session, alice.id, cursor=None)

    assert items == []
