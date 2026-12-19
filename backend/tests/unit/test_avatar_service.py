"""Unit tests for POST /me/avatar's file validation and avatar URL logic (US-004.2):
no HTTP, no Postgres."""

from io import BytesIO
from uuid import uuid4

import pytest
from PIL import Image

from app.errors import ApiException
from app.models import User
from app.services import MAX_AVATAR_BYTES, avatar_url, validate_avatar_upload


def _jpeg_bytes(*, size: tuple[int, int] = (200, 200)) -> bytes:
    image = Image.new("RGB", size, color=(10, 20, 30))
    buffer = BytesIO()
    image.save(buffer, format="JPEG")
    return buffer.getvalue()


def _png_bytes(*, size: tuple[int, int] = (200, 200)) -> bytes:
    image = Image.new("RGB", size, color=(30, 20, 10))
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def test_ac013_accepts_a_valid_jpg_within_the_size_limit() -> None:
    assert validate_avatar_upload("image/jpeg", _jpeg_bytes()) == "jpg"


def test_ac013_accepts_a_valid_png_within_the_size_limit() -> None:
    assert validate_avatar_upload("image/png", _png_bytes()) == "png"


def test_tc042_rejects_a_file_that_is_not_jpg_or_png() -> None:
    """A GIF upload is rejected (AC-013, TC-042): the previous avatar is left alone
    because the handler never gets past this validation."""
    with pytest.raises(ApiException) as excinfo:
        validate_avatar_upload("image/gif", b"GIF89a not really an image")
    assert excinfo.value.detail["code"] == "INVALID_AVATAR_FILE"


def test_tc043_rejects_a_file_larger_than_the_size_limit() -> None:
    oversized = _png_bytes() + (b"\x00" * (MAX_AVATAR_BYTES + 1))
    assert len(oversized) > MAX_AVATAR_BYTES
    with pytest.raises(ApiException) as excinfo:
        validate_avatar_upload("image/png", oversized)
    assert excinfo.value.detail["code"] == "INVALID_AVATAR_FILE"
    assert "5MB" in excinfo.value.detail["message"] or "5 MB" in excinfo.value.detail["message"]


def test_ac013_rejects_content_whose_bytes_do_not_match_its_declared_type() -> None:
    with pytest.raises(ApiException):
        validate_avatar_upload("image/jpeg", _png_bytes())


def _user(*, username: str | None, avatar_key: str | None) -> User:
    return User(
        id=str(uuid4()),
        email="user@example.com",
        username=username,
        password_hash="x",
        role="user",
        banned=False,
        bio="",
        avatar_key=avatar_key,
        avatar_content_type="image/jpeg" if avatar_key else None,
    )


def test_ac015_avatar_url_is_none_when_no_avatar_has_ever_been_uploaded() -> None:
    """No avatar yet (AC-015): the caller gets None back, and the screen shows a
    default placeholder instead of a broken link."""
    assert avatar_url(_user(username="newuser456", avatar_key=None)) is None


def test_ac013_avatar_url_points_at_the_stored_avatar_once_uploaded() -> None:
    user = _user(username="alice123", avatar_key="avatars/alice.jpg")
    assert avatar_url(user) == "/users/alice123/avatar/image"
