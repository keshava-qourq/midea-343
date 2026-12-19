"""Unit tests for the like-toggle logic (US-010.2): no HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise).
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

import app.services as services
from app.database import Base
from app.models import Like, Notification, Photo, User
from app.services import (
    PHOTO_STATUS_COMPLETED,
    has_liked,
    likes_count,
    remove_photo,
    toggle_like,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def _make_user(session: Session) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{uuid4().hex[:8]}@example.com",
        username=f"user{uuid4().hex[:8]}",
        password_hash="hash",
        role="user",
        banned=False,
        bio="",
    )
    session.add(user)
    session.commit()
    return user


def _make_photo(session: Session, owner: User) -> Photo:
    photo_id = str(uuid4())
    photo = Photo(
        id=photo_id,
        owner_id=owner.id,
        caption="Sunset",
        status=PHOTO_STATUS_COMPLETED,
        content_type="image/jpeg",
        original_key=f"originals/{photo_id}.jpg",
        thumbnail_key=None,
        exif_stripped=True,
        created_at=datetime.now(UTC),
    )
    session.add(photo)
    session.commit()
    return photo


def test_ac031_liking_an_unliked_photo_records_the_like_and_increases_the_count(
    session: Session,
) -> None:
    owner = _make_user(session)
    liker = _make_user(session)
    photo = _make_photo(session, owner)

    liked, count = toggle_like(session, photo, liker)

    assert liked is True
    assert count == 1
    assert has_liked(session, photo.id, liker.id) is True


def test_ac031_liking_a_photo_notifies_the_owner(session: Session) -> None:
    owner = _make_user(session)
    liker = _make_user(session)
    photo = _make_photo(session, owner)

    toggle_like(session, photo, liker)

    notifications = list(session.scalars(select(Notification)))
    assert len(notifications) == 1
    assert notifications[0].recipient_id == owner.id
    assert notifications[0].actor_id == liker.id
    assert notifications[0].type == "like"
    assert notifications[0].photo_id == photo.id


def test_ac031_liking_your_own_photo_does_not_notify_yourself(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)

    toggle_like(session, photo, owner)

    assert list(session.scalars(select(Notification))) == []


def test_ac032_liking_an_already_liked_photo_removes_the_like_and_decreases_the_count(
    session: Session,
) -> None:
    owner = _make_user(session)
    liker = _make_user(session)
    photo = _make_photo(session, owner)
    toggle_like(session, photo, liker)

    liked, count = toggle_like(session, photo, liker)

    assert liked is False
    assert count == 0
    assert has_liked(session, photo.id, liker.id) is False


def test_ac032_unliking_does_not_create_a_second_notification(session: Session) -> None:
    owner = _make_user(session)
    liker = _make_user(session)
    photo = _make_photo(session, owner)
    toggle_like(session, photo, liker)

    toggle_like(session, photo, liker)

    assert len(list(session.scalars(select(Notification)))) == 1


def test_ac033_liking_the_same_photo_repeatedly_counts_once(session: Session) -> None:
    owner = _make_user(session)
    liker = _make_user(session)
    photo = _make_photo(session, owner)

    toggle_like(session, photo, liker)  # like
    toggle_like(session, photo, liker)  # unlike
    toggle_like(session, photo, liker)  # like again

    assert likes_count(session, photo.id) == 1
    rows = list(session.scalars(select(Like).where(Like.photo_id == photo.id)))
    assert len(rows) == 1
    assert rows[0].user_id == liker.id


def test_ac033_a_like_already_recorded_by_a_concurrent_request_is_not_duplicated(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Recreates the TC-074 race without relying on real thread timing: `has_liked`
    (the check toggle_like makes before deciding to insert) is forced to report "not
    liked" even though another, concurrent request has in fact already recorded the
    like by the time this call tries to insert. The `(user_id, photo_id)` primary key
    then rejects the duplicate insert, and toggle_like must absorb that as the like
    already standing -- liked=True, no second notification, no delete -- rather than
    letting the IntegrityError escape or flipping to an unlike."""
    owner = _make_user(session)
    liker = _make_user(session)
    photo = _make_photo(session, owner)

    # A concurrent request already recorded the like and was notified.
    toggle_like(session, photo, liker)
    monkeypatch.setattr(services, "has_liked", lambda db, photo_id, user_id: False)

    liked, count = toggle_like(session, photo, liker)

    assert liked is True
    assert count == 1
    assert has_liked(session, photo.id, liker.id) is True
    assert len(list(session.scalars(select(Notification)))) == 1


def test_deleting_a_photo_removes_its_likes_and_notifications(session: Session) -> None:
    owner = _make_user(session)
    liker = _make_user(session)
    photo = _make_photo(session, owner)
    toggle_like(session, photo, liker)

    remove_photo(session, photo)

    assert list(session.scalars(select(Like))) == []
    assert list(session.scalars(select(Notification))) == []
