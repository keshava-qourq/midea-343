"""Unit tests for notification fan-out and listing (US-014.2, US-014.3): no HTTP, no
Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise).
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Comment, Notification, Photo, User
from app.services import (
    PHOTO_STATUS_COMPLETED,
    add_comment,
    follow_user,
    list_notifications_for_recipient,
    notify_new_follow,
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


def test_ac042_following_a_user_notifies_them_identifying_the_follower(
    session: Session,
) -> None:
    alice = _make_user(session)
    bob = _make_user(session)

    follow_user(session, alice, bob)

    notifications = list(session.scalars(select(Notification)))
    assert len(notifications) == 1
    assert notifications[0].recipient_id == bob.id
    assert notifications[0].actor_id == alice.id
    assert notifications[0].type == "follow"
    assert notifications[0].photo_id is None


def test_ac042_commenting_on_a_photo_notifies_the_owner_identifying_the_commenter(
    session: Session,
) -> None:
    bob = _make_user(session)
    dave = _make_user(session)
    photo = _make_photo(session, bob)

    add_comment(session, photo, dave, "Great shot!")

    notifications = list(session.scalars(select(Notification)))
    assert len(notifications) == 1
    assert notifications[0].recipient_id == bob.id
    assert notifications[0].actor_id == dave.id
    assert notifications[0].type == "comment"
    assert notifications[0].photo_id == photo.id


def test_ac044_following_twice_notifies_only_on_the_first_follow(session: Session) -> None:
    alice = _make_user(session)
    bob = _make_user(session)

    follow_user(session, alice, bob)
    follow_user(session, alice, bob)  # already following: a no-op, not a second follow

    assert len(list(session.scalars(select(Notification)))) == 1


def test_ac044_notify_new_follow_never_notifies_yourself(session: Session) -> None:
    alice = _make_user(session)

    notify_new_follow(session, alice, alice)

    assert list(session.scalars(select(Notification))) == []


def test_ac044_liking_your_own_photo_does_not_notify_yourself(session: Session) -> None:
    carol = _make_user(session)
    photo = _make_photo(session, carol)

    toggle_like(session, photo, carol)

    assert list(session.scalars(select(Notification))) == []


def test_ac044_commenting_on_your_own_photo_does_not_notify_yourself(session: Session) -> None:
    carol = _make_user(session)
    photo = _make_photo(session, carol)

    add_comment(session, photo, carol, "Love this one!")

    assert list(session.scalars(select(Notification))) == []
    assert len(list(session.scalars(select(Comment)))) == 1


def test_ac043_notifications_are_listed_newest_first(session: Session) -> None:
    alice = _make_user(session)
    carol = _make_user(session)
    dave = _make_user(session)
    bob = _make_user(session)
    photo = _make_photo(session, bob)

    follow_user(session, alice, bob)
    toggle_like(session, photo, carol)
    add_comment(session, photo, dave, "Great shot!")

    items = list_notifications_for_recipient(session, bob.id)

    assert [item.type for item in items] == ["comment", "like", "follow"]


def test_ac043_first_retrieval_still_shows_unread_but_marks_them_read(
    session: Session,
) -> None:
    alice = _make_user(session)
    bob = _make_user(session)
    follow_user(session, alice, bob)

    first = list_notifications_for_recipient(session, bob.id)

    assert first[0].is_read is False
    stored = session.scalar(select(Notification).where(Notification.recipient_id == bob.id))
    assert stored is not None
    assert stored.is_read is True


def test_ac043_second_retrieval_shows_notifications_already_marked_read(
    session: Session,
) -> None:
    alice = _make_user(session)
    bob = _make_user(session)
    follow_user(session, alice, bob)

    list_notifications_for_recipient(session, bob.id)
    second = list_notifications_for_recipient(session, bob.id)

    assert len(second) == 1
    assert second[0].is_read is True
