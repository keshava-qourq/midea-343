"""Unit tests for the photo upload validation and processing logic (US-006.2): no HTTP,
no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise), and its own
temporary folder standing in for the S3 bucket `store_photo_object`/`load_photo_object`
fall back to when PHOTOS_S3_BUCKET is not set.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from io import BytesIO
from uuid import uuid4

import pytest
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.errors import ApiException
from app.models import Photo, User
from app.services import (
    MAX_PHOTO_BYTES,
    PHOTO_STATUS_COMPLETED,
    PHOTO_STATUS_PROCESSING,
    THUMBNAIL_MAX_DIMENSION,
    add_comment,
    likes_count,
    list_comments_for_photo,
    process_photo,
    strip_exif_and_thumbnail,
    toggle_like,
    validate_photo_upload,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


@pytest.fixture(autouse=True)
def _photo_storage(tmp_path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Stand in for S3 with a throwaway folder, and make process_photo run instantly."""
    monkeypatch.setattr("app.services._PHOTO_STORAGE_DIR", tmp_path)
    monkeypatch.setattr("app.services.PHOTO_PROCESSING_DELAY_SECONDS", 0)


def _jpeg_bytes(*, size: tuple[int, int] = (800, 600), exif: bytes | None = None) -> bytes:
    image = Image.new("RGB", size, color=(200, 120, 40))
    buffer = BytesIO()
    if exif is not None:
        image.save(buffer, format="JPEG", exif=exif)
    else:
        image.save(buffer, format="JPEG")
    return buffer.getvalue()


def _png_bytes(*, size: tuple[int, int] = (400, 400)) -> bytes:
    image = Image.new("RGB", size, color=(10, 10, 10))
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def _gps_exif_bytes() -> bytes:
    """A real EXIF blob carrying GPS/location data (AC-021)."""
    image = Image.new("RGB", (64, 64))
    exif = image.getexif()
    gps_ifd = {
        1: "N",
        2: (37.0, 46.0, 29.64),
        3: "W",
        4: (122.0, 25.0, 9.84),
    }
    exif[0x8825] = gps_ifd  # GPSInfo IFD pointer tag
    return exif.tobytes()


def test_ac019_accepts_a_valid_jpg_within_the_size_limit() -> None:
    assert validate_photo_upload("image/jpeg", _jpeg_bytes()) == "jpg"


def test_ac019_accepts_a_valid_png_within_the_size_limit() -> None:
    assert validate_photo_upload("image/png", _png_bytes()) == "png"


def test_ac020_rejects_a_file_that_is_not_jpg_or_png() -> None:
    with pytest.raises(ApiException) as excinfo:
        validate_photo_upload("application/pdf", b"%PDF-1.4 not really an image")
    assert excinfo.value.detail["code"] == "INVALID_PHOTO_FILE"


def test_ac020_rejects_a_file_larger_than_the_size_limit() -> None:
    oversized = _jpeg_bytes() + (b"\x00" * (MAX_PHOTO_BYTES + 1))
    assert len(oversized) > MAX_PHOTO_BYTES
    with pytest.raises(ApiException) as excinfo:
        validate_photo_upload("image/jpeg", oversized)
    assert excinfo.value.detail["code"] == "INVALID_PHOTO_FILE"
    assert "5MB" in excinfo.value.detail["message"] or "5 MB" in excinfo.value.detail["message"]


def test_ac020_rejects_content_whose_bytes_do_not_match_its_declared_type() -> None:
    """A PNG file renamed to look like a JPG is still rejected (AC-020): the content is
    read, not trusted from the header alone."""
    with pytest.raises(ApiException):
        validate_photo_upload("image/jpeg", _png_bytes())


def test_ac021_stripping_removes_exif_gps_location_data() -> None:
    source = _jpeg_bytes(exif=_gps_exif_bytes())
    stripped, _thumbnail = strip_exif_and_thumbnail(source, "JPEG")

    with Image.open(BytesIO(stripped)) as result:
        assert dict(result.getexif()) == {}
        assert "exif" not in result.info


def test_ac019_thumbnail_is_within_the_max_dimension() -> None:
    source = _jpeg_bytes(size=(2000, 1000))
    _original, thumbnail_bytes = strip_exif_and_thumbnail(source, "JPEG")

    with Image.open(BytesIO(thumbnail_bytes)) as thumbnail:
        assert max(thumbnail.size) <= THUMBNAIL_MAX_DIMENSION


def test_ac022_process_photo_moves_a_photo_from_processing_to_completed(
    session: Session,
) -> None:
    from app import services

    photo = Photo(
        id=str(uuid4()),
        owner_id=str(uuid4()),
        caption="Morning run",
        status=PHOTO_STATUS_PROCESSING,
        content_type="image/jpeg",
        original_key=f"originals/{uuid4()}.jpg",
        thumbnail_key=None,
        exif_stripped=False,
        created_at=datetime.now(UTC),
    )
    services.store_photo_object(
        photo.original_key, _jpeg_bytes(exif=_gps_exif_bytes()), photo.content_type
    )
    session.add(photo)
    session.commit()

    process_photo(session, photo.id)

    refreshed = session.get(Photo, photo.id)
    assert refreshed is not None
    assert refreshed.status == PHOTO_STATUS_COMPLETED
    assert refreshed.exif_stripped is True
    assert refreshed.thumbnail_key is not None
    assert refreshed.caption == "Morning run"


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


def _make_photo(db: Session, owner: User) -> Photo:
    photo = Photo(
        id=str(uuid4()),
        owner_id=owner.id,
        caption="Autumn colours",
        status=PHOTO_STATUS_COMPLETED,
        content_type="image/jpeg",
        original_key=f"originals/{uuid4()}.jpg",
        thumbnail_key=None,
        exif_stripped=True,
        created_at=datetime.now(UTC),
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return photo


def test_ac041_photo_detail_data_includes_likes_count_and_comments(session: Session) -> None:
    """TC-117: a photo with 3 likes and 2 comments reports both counts and the comment
    text."""
    kara = _make_user(session, "kara")
    leo = _make_user(session, "leo")
    mira = _make_user(session, "mira")
    nico = _make_user(session, "nico")
    photo = _make_photo(session, kara)

    toggle_like(session, photo, leo)
    toggle_like(session, photo, mira)
    toggle_like(session, photo, nico)
    add_comment(session, photo, leo, "Beautiful shot")
    add_comment(session, photo, mira, "Love this")

    assert likes_count(session, photo.id) == 3
    comments = list_comments_for_photo(session, photo.id)
    assert [c.text for c in comments] == ["Beautiful shot", "Love this"]
