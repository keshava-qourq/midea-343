"""Unit tests for the moderation queue and removal service logic (US-016.1): no HTTP,
no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise).
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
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
    get_report_or_404,
    list_moderation_queue,
    resolve_report,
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


def _make_report(
    session: Session,
    reporter: User,
    *,
    target_type: str,
    photo_id: str | None = None,
    comment_id: str | None = None,
    reason: str | None = None,
    created_at: datetime | None = None,
) -> Report:
    report = Report(
        id=str(uuid4()),
        reporter_id=reporter.id,
        target_type=target_type,
        photo_id=photo_id,
        comment_id=comment_id,
        reason=reason,
        created_at=created_at or datetime.now(UTC),
    )
    session.add(report)
    session.commit()
    return report


def test_ac047_queue_lists_a_reported_photo_with_reason_and_reporter_count(
    session: Session,
) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    reporter_one = _make_user(session)
    reporter_two = _make_user(session)
    first = _make_report(
        session,
        reporter_one,
        target_type=REPORT_TARGET_PHOTO,
        photo_id=photo.id,
        reason="Nudity",
        created_at=datetime.now(UTC) - timedelta(minutes=5),
    )
    _make_report(
        session,
        reporter_two,
        target_type=REPORT_TARGET_PHOTO,
        photo_id=photo.id,
        reason="Nudity",
    )

    entries = list_moderation_queue(session)

    assert len(entries) == 1
    entry = entries[0]
    assert entry.report_id == first.id
    assert entry.target_type == REPORT_TARGET_PHOTO
    assert entry.photo_id == photo.id
    assert entry.reason == "Nudity"
    assert entry.reporter_count == 2


def test_ac047_queue_lists_a_reported_comment_with_reason_and_reporter_count(
    session: Session,
) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    author = _make_user(session)
    comment = _make_comment(session, photo, author)
    reporter = _make_user(session)
    _make_report(
        session,
        reporter,
        target_type=REPORT_TARGET_COMMENT,
        comment_id=comment.id,
        reason="Spam",
    )

    entries = list_moderation_queue(session)

    assert len(entries) == 1
    entry = entries[0]
    assert entry.target_type == REPORT_TARGET_COMMENT
    assert entry.comment_id == comment.id
    assert entry.reason == "Spam"
    assert entry.reporter_count == 1


def test_ac047_queue_omits_an_item_whose_content_was_already_removed(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    reporter = _make_user(session)
    _make_report(session, reporter, target_type=REPORT_TARGET_PHOTO, photo_id=photo.id)
    session.delete(photo)
    session.commit()

    assert list_moderation_queue(session) == []


def test_ac049_removing_a_reported_photo_deletes_it_and_resolves_its_reports(
    session: Session,
) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    reporter_one = _make_user(session)
    reporter_two = _make_user(session)
    target_report = _make_report(
        session, reporter_one, target_type=REPORT_TARGET_PHOTO, photo_id=photo.id
    )
    _make_report(session, reporter_two, target_type=REPORT_TARGET_PHOTO, photo_id=photo.id)

    resolve_report(session, target_report)

    assert session.get(Photo, photo.id) is None
    assert list(session.scalars(select(Report).where(Report.photo_id == photo.id))) == []
    assert list_moderation_queue(session) == []


def test_ac049_removing_a_reported_comment_deletes_it_and_resolves_its_report(
    session: Session,
) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    author = _make_user(session)
    comment = _make_comment(session, photo, author)
    reporter = _make_user(session)
    report = _make_report(
        session, reporter, target_type=REPORT_TARGET_COMMENT, comment_id=comment.id
    )

    resolve_report(session, report)

    assert session.get(Comment, comment.id) is None
    assert list(session.scalars(select(Report).where(Report.comment_id == comment.id))) == []
    assert session.get(Photo, photo.id) is not None


def test_ac049_removing_an_unknown_report_raises_not_found(session: Session) -> None:
    with pytest.raises(ApiException) as exc_info:
        get_report_or_404(session, str(uuid4()))
    assert exc_info.value.status_code == 404
