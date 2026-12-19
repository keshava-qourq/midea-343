"""Unit tests for the report service logic (US-015.2): no HTTP, no Postgres.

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
from app.models import Comment, Photo, Report, User
from app.services import (
    PHOTO_STATUS_COMPLETED,
    REPORT_TARGET_COMMENT,
    REPORT_TARGET_PHOTO,
    create_report,
    ensure_not_own_content,
    find_existing_report,
    get_report_target_comment,
    get_report_target_photo,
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


def _make_comment(session: Session, photo: Photo, author: User) -> Comment:
    comment = Comment(
        id=str(uuid4()),
        photo_id=photo.id,
        author_id=author.id,
        text="Nice!",
        created_at=datetime.now(UTC),
    )
    session.add(comment)
    session.commit()
    return comment


def test_ac045_reporting_a_photo_records_a_report(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)

    report, already_reported = create_report(
        session,
        reporter,
        target_type=REPORT_TARGET_PHOTO,
        photo_id=photo.id,
        comment_id=None,
        reason="Inappropriate content",
    )

    assert already_reported is False
    assert report.reporter_id == reporter.id
    assert report.photo_id == photo.id
    assert report.reason == "Inappropriate content"
    stored = list(session.scalars(select(Report)))
    assert len(stored) == 1


def test_ac045_reporting_a_comment_without_a_reason_still_records_it(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)
    author = _make_user(session)
    comment = _make_comment(session, photo, author)

    report, already_reported = create_report(
        session,
        reporter,
        target_type=REPORT_TARGET_COMMENT,
        photo_id=None,
        comment_id=comment.id,
        reason=None,
    )

    assert already_reported is False
    assert report.comment_id == comment.id
    assert report.reason is None


def test_ac045_cannot_report_own_photo(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)

    with pytest.raises(ApiException) as exc_info:
        ensure_not_own_content(photo.owner_id, owner)
    assert exc_info.value.status_code == 403
    assert list(session.scalars(select(Report))) == []


def test_ac045_cannot_report_own_comment(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    comment = _make_comment(session, photo, owner)

    with pytest.raises(ApiException) as exc_info:
        ensure_not_own_content(comment.author_id, owner)
    assert exc_info.value.status_code == 403


def test_ac046_reporting_the_same_photo_twice_returns_already_reported(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)

    first, first_already = create_report(
        session,
        reporter,
        target_type=REPORT_TARGET_PHOTO,
        photo_id=photo.id,
        comment_id=None,
        reason="Inappropriate",
    )
    second, second_already = create_report(
        session,
        reporter,
        target_type=REPORT_TARGET_PHOTO,
        photo_id=photo.id,
        comment_id=None,
        reason="Inappropriate",
    )

    assert first_already is False
    assert second_already is True
    assert second.id == first.id
    stored = list(session.scalars(select(Report)))
    assert len(stored) == 1


def test_ac046_find_existing_report_returns_none_for_a_new_item(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)

    assert find_existing_report(session, reporter, photo_id=photo.id, comment_id=None) is None


def test_ac045_reporting_a_missing_photo_raises_not_found(session: Session) -> None:
    with pytest.raises(ApiException) as exc_info:
        get_report_target_photo(session, str(uuid4()))
    assert exc_info.value.status_code == 404


def test_ac045_reporting_a_missing_comment_raises_not_found(session: Session) -> None:
    with pytest.raises(ApiException) as exc_info:
        get_report_target_comment(session, str(uuid4()))
    assert exc_info.value.status_code == 404
