"""Profile endpoints (PATCH /me/profile, POST /me/avatar), proved against their test cases.

US-004: set and update an avatar (JPG/PNG, stored in S3) and a bio (rejected over the
length limit); a user who has never set an avatar shows a default placeholder.
"""

from __future__ import annotations

import io
import secrets

from fastapi.testclient import TestClient
from PIL import Image


def _jpeg_bytes(
    size: tuple[int, int] = (120, 90),
    color: tuple[int, int, int] = (200, 100, 50),
    min_size: int = 0,
) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, format="JPEG")
    base = buffer.getvalue()
    pad = max(0, min_size - len(base))
    return base + (b"\x00" * pad)


def _gif_bytes(size: tuple[int, int] = (120, 90)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (10, 200, 30)).save(buffer, format="GIF")
    return buffer.getvalue()


def _signed_up(client: TestClient, username: str) -> TestClient:
    """`client`, signed up and signed in through the app's own signup, under this exact username."""
    pw = secrets.token_urlsafe(16)
    response = client.post(
        "/auth/signup",
        json={"email": f"{username}@example.com", "password": pw, "username": username},
    )
    assert response.status_code == 201, response.text
    tok = response.json()["token"]
    client.headers["Authorization"] = f"Bearer {tok}"
    return client


def test_tc038_upload_valid_avatar_and_save_bio_succeeds(client: TestClient) -> None:
    mia = _signed_up(client, "mia123")
    bio = "Travel photographer based in Lisbon."

    avatar_response = mia.post(
        "/me/avatar",
        files={"file": ("avatar-mia.jpg", _jpeg_bytes(min_size=2 * 1024 * 1024), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text
    avatar_body = avatar_response.json()
    assert avatar_body["avatarUrl"]

    profile_response = mia.patch("/me/profile", json={"bio": bio})
    assert profile_response.status_code == 200, profile_response.text
    assert profile_response.json()["bio"] == bio

    me_response = mia.get("/me")
    assert me_response.status_code == 200, me_response.text
    me_body = me_response.json()
    assert me_body["avatarUrl"] == avatar_body["avatarUrl"]
    assert me_body["bio"] == bio

    public_response = mia.get("/users/mia123")
    assert public_response.status_code == 200, public_response.text
    public_body = public_response.json()
    assert public_body["avatarUrl"] == avatar_body["avatarUrl"]
    assert public_body["bio"] == bio


def test_tc039_oversize_avatar_upload_is_rejected(client: TestClient) -> None:
    mia = _signed_up(client, "mia123")

    upload_response = mia.post(
        "/me/avatar",
        files={
            "file": (
                "avatar-large.jpg",
                _jpeg_bytes(min_size=12 * 1024 * 1024),
                "image/jpeg",
            )
        },
    )
    assert upload_response.status_code == 400, upload_response.text

    me_response = mia.get("/me")
    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["avatarUrl"] is None


def test_tc040_unsupported_avatar_format_is_rejected(client: TestClient) -> None:
    mia = _signed_up(client, "mia123")

    upload_response = mia.post(
        "/me/avatar",
        files={"file": ("avatar-anim.gif", _gif_bytes(), "image/gif")},
    )
    assert upload_response.status_code == 400, upload_response.text

    me_response = mia.get("/me")
    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["avatarUrl"] is None


def test_tc044_bio_exceeding_maximum_length_is_rejected(client: TestClient) -> None:
    mia = _signed_up(client, "mia123")

    setup_response = mia.patch("/me/profile", json={"bio": "Hi there"})
    assert setup_response.status_code == 200, setup_response.text

    oversized_bio = "A" * 1001
    reject_response = mia.patch("/me/profile", json={"bio": oversized_bio})

    assert reject_response.status_code == 422, reject_response.text
    text = reject_response.text.lower()
    assert "character" in text

    me_response = mia.get("/me")
    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["bio"] == "Hi there"


def test_tc046_public_profile_shows_default_avatar_when_none_is_set(
    client: TestClient,
) -> None:
    _signed_up(client, "noah77")

    response = client.get("/users/noah77")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["avatarUrl"]
    assert "default" in body["avatarUrl"].lower() or "placeholder" in body["avatarUrl"].lower()
