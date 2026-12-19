"""Unit tests for the delete-photo logic (US-007.1): no HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise), and its own
temporary folder standing in for the S3 bucket `store_photo_object`/`delete_photo_object`
fall back to when PHOTOS_S3_BUCKET is not set.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Photo, User
from app.services import (
    PHOTO_STATUS_COMPLETED,
    delete_photo_object,
    ensure_photo_owner,
    load_photo_object,
    remove_photo,
    store_photo_object,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


@pytest.fixture(autouse=True)
def _photo_storage(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Stand in for S3 with a throwaway folder."""
    monkeypatch.setattr("app.services._PHOTO_STORAGE_DIR", tmp_path)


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


def _make_photo(session: Session, owner: User, *, with_thumbnail: bool = True) -> Photo:
    photo_id = str(uuid4())
    original_key = f"originals/{photo_id}.jpg"
    thumbnail_key = f"thumbnails/{photo_id}.jpg" if with_thumbnail else None
    store_photo_object(original_key, b"original-bytes", "image/jpeg")
    if thumbnail_key:
        store_photo_object(thumbnail_key, b"thumb-bytes", "image/jpeg")
    photo = Photo(
        id=photo_id,
        owner_id=owner.id,
        caption="Sunset",
        status=PHOTO_STATUS_COMPLETED,
        content_type="image/jpeg",
        original_key=original_key,
        thumbnail_key=thumbnail_key,
        exif_stripped=True,
        created_at=datetime.now(UTC),
    )
    session.add(photo)
    session.commit()
    return photo


def test_ac023_removes_the_photo_row(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    remove_photo(session, photo)
    assert session.get(Photo, photo.id) is None


def test_ac023_removes_the_stored_original_and_thumbnail(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    original_key, thumbnail_key = photo.original_key, photo.thumbnail_key
    remove_photo(session, photo)
    with pytest.raises(FileNotFoundError):
        load_photo_object(original_key)
    assert thumbnail_key is not None
    with pytest.raises(FileNotFoundError):
        load_photo_object(thumbnail_key)


def test_ac023_removes_a_photo_that_never_got_a_thumbnail(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner, with_thumbnail=False)
    remove_photo(session, photo)
    assert session.get(Photo, photo.id) is None


def test_delete_photo_object_is_a_no_op_when_already_gone(tmp_path: Path) -> None:
    delete_photo_object("originals/does-not-exist.jpg")


def test_ac024_rejects_deleting_another_users_photo(session: Session) -> None:
    owner = _make_user(session)
    other = _make_user(session)
    photo = _make_photo(session, owner)
    with pytest.raises(HTTPException) as excinfo:
        ensure_photo_owner(photo, other)
    assert excinfo.value.status_code == 403
    assert excinfo.value.detail["code"] == "PHOTO_DELETE_FORBIDDEN"
    # Refused, so nothing about the photo should have changed.
    assert session.get(Photo, photo.id) is not None


def test_ac024_allows_the_owner_to_delete_their_own_photo(session: Session) -> None:
    owner = _make_user(session)
    photo = _make_photo(session, owner)
    ensure_photo_owner(photo, owner)  # does not raise
