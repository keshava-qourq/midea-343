"""Unit tests for the comment service logic (US-011.3): no HTTP, no Postgres.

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
from app.errors import ApiException
from app.models import Comment, Notification, Photo, User
from app.services import (
    PHOTO_STATUS_COMPLETED,
    add_comment,
    can_delete_comment,
    delete_comment,
    ensure_comment_delete_allowed,
    list_comments_for_photo,
    remove_photo,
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


def test_ac034_posting_a_comment_stores_it_with_the_authors_id(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    photo = _make_photo(session, owner)

    comment = add_comment(session, photo, commenter, "Great shot!")

    assert comment.author_id == commenter.id
    assert comment.photo_id == photo.id
    assert comment.text == "Great shot!"
    stored = list(session.scalars(select(Comment)))
    assert len(stored) == 1


def test_ac034_posting_a_comment_notifies_the_photo_owner(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    photo = _make_photo(session, owner)

    add_comment(session, photo, commenter, "Great shot!")

    notifications = list(session.scalars(select(Notification)))
    assert len(notifications) == 1
    assert notifications[0].recipient_id == owner.id
    assert notifications[0].actor_id == commenter.id
    assert notifications[0].type == "comment"
    assert notifications[0].photo_id == photo.id


def test_ac034_commenting_on_your_own_photo_does_not_notify_yourself(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)

    add_comment(session, photo, owner, "My own shot!")

    assert list(session.scalars(select(Notification))) == []


def test_ac034_list_comments_returns_oldest_first(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    photo = _make_photo(session, owner)

    first = add_comment(session, photo, commenter, "First")
    second = add_comment(session, photo, commenter, "Second")

    comments = list_comments_for_photo(session, photo.id)

    assert [c.id for c in comments] == [first.id, second.id]


def test_ac036_the_comment_author_may_delete_it(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    photo = _make_photo(session, owner)
    comment = add_comment(session, photo, commenter, "Great shot!")

    assert can_delete_comment(comment, photo, commenter) is True
    ensure_comment_delete_allowed(comment, photo, commenter)  # does not raise


def test_ac036_the_photo_owner_may_delete_another_users_comment(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    photo = _make_photo(session, owner)
    comment = add_comment(session, photo, commenter, "Love this!")

    assert can_delete_comment(comment, photo, owner) is True
    ensure_comment_delete_allowed(comment, photo, owner)  # does not raise


def test_ac036_an_unrelated_user_cannot_delete_a_comment(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    stranger = _make_user(session)
    photo = _make_photo(session, owner)
    comment = add_comment(session, photo, commenter, "Beautiful!")

    assert can_delete_comment(comment, photo, stranger) is False
    with pytest.raises(ApiException) as exc_info:
        ensure_comment_delete_allowed(comment, photo, stranger)
    assert exc_info.value.status_code == 403

    remaining = list(session.scalars(select(Comment)))
    assert len(remaining) == 1


def test_ac036_deleting_a_comment_removes_it_from_the_photo(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    photo = _make_photo(session, owner)
    comment = add_comment(session, photo, commenter, "Great shot!")

    delete_comment(session, comment)

    assert list_comments_for_photo(session, photo.id) == []


def test_deleting_a_photo_removes_its_comments(session: Session) -> None:
    owner = _make_user(session)
    commenter = _make_user(session)
    photo = _make_photo(session, owner)
    add_comment(session, photo, commenter, "Great shot!")

    remove_photo(session, photo)

    assert list(session.scalars(select(Comment))) == []
