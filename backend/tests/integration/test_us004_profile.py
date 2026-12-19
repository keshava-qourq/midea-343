"""Profile endpoints (PATCH /me/profile, POST /me/avatar), proved against their test cases.

US-004: set and update an avatar (JPG/PNG, stored in S3) and a bio (rejected over the
length limit); a user who has never set an avatar shows a default placeholder.

NOTE: several test cases call `GET /me` and `GET /users/{username}` to read back the
saved profile, but neither route exists in the current API spec (only `PATCH
/me/profile` and `POST /me/avatar` are defined for this story; `/auth/me` returns only
id/email/role, no bio or avatar). The calls below are written exactly as the cases say;
see risk in the report.
"""

from __future__ import annotations

import io
import secrets

from fastapi.testclient import TestClient
from PIL import Image


def _jpeg_bytes(
    size: tuple[int, int] = (120, 90), color: tuple[int, int, int] = (200, 100, 50)
) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, format="JPEG")
    return buffer.getvalue()


def _gif_bytes(size: tuple[int, int] = (120, 90)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (10, 200, 30)).save(buffer, format="GIF")
    return buffer.getvalue()


def _oversized_png_bytes(min_size: int = 8 * 1024 * 1024) -> bytes:
    """A PNG whose byte size is over the allowed limit (padded past its own data)."""
    buffer = io.BytesIO()
    Image.new("RGB", (120, 90), (40, 60, 80)).save(buffer, format="PNG")
    base = buffer.getvalue()
    pad = max(0, min_size - len(base))
    return base + (b"\x00" * pad)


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


def test_tc040_upload_avatar_and_save_bio_succeeds(client: TestClient) -> None:
    alice = _signed_up(client, "alice123")
    bio = "Travel photographer based in Lisbon."

    avatar_response = alice.post(
        "/me/avatar",
        files={"file": ("avatar-alice.jpg", _jpeg_bytes(), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text
    avatar_body = avatar_response.json()
    assert avatar_body["avatarUrl"]

    profile_response = alice.patch("/me/profile", json={"bio": bio})
    assert profile_response.status_code == 200, profile_response.text
    profile_body = profile_response.json()
    assert profile_body["bio"] == bio

    me_response = alice.get("/me")
    assert me_response.status_code == 200, me_response.text
    me_body = me_response.json()
    assert me_body["avatarUrl"] == avatar_body["avatarUrl"]
    assert me_body["bio"] == bio

    public_response = client.get("/users/alice123")
    assert public_response.status_code == 200, public_response.text
    public_body = public_response.json()
    assert public_body["avatarUrl"] == avatar_body["avatarUrl"]
    assert public_body["bio"] == bio


def test_tc042_avatar_upload_rejects_unsupported_file_format(client: TestClient) -> None:
    alice = _signed_up(client, "alice123")

    before_response = alice.get("/me")
    assert before_response.status_code == 200, before_response.text
    avatar_before = before_response.json()["avatarUrl"]

    upload_response = alice.post(
        "/me/avatar",
        files={"file": ("avatar-alice.gif", _gif_bytes(), "image/gif")},
    )
    assert upload_response.status_code == 400, upload_response.text

    after_response = alice.get("/me")
    assert after_response.status_code == 200, after_response.text
    assert after_response.json()["avatarUrl"] == avatar_before


def test_tc043_avatar_upload_rejects_oversized_file(client: TestClient) -> None:
    alice = _signed_up(client, "alice123")

    before_response = alice.get("/me")
    assert before_response.status_code == 200, before_response.text
    avatar_before = before_response.json()["avatarUrl"]

    upload_response = alice.post(
        "/me/avatar",
        files={"file": ("big-avatar.png", _oversized_png_bytes(), "image/png")},
    )
    assert upload_response.status_code == 400, upload_response.text

    after_response = alice.get("/me")
    assert after_response.status_code == 200, after_response.text
    assert after_response.json()["avatarUrl"] == avatar_before


def test_tc045_bio_over_length_limit_is_rejected(client: TestClient) -> None:
    alice = _signed_up(client, "alice123")
    bio = "Travel photographer based in Lisbon."

    setup_response = alice.patch("/me/profile", json={"bio": bio})
    assert setup_response.status_code == 200, setup_response.text

    oversized_bio = "A" * 1000
    reject_response = alice.patch("/me/profile", json={"bio": oversized_bio})

    assert reject_response.status_code == 422, reject_response.text
    text = reject_response.text.lower()
    assert "150" in text
    assert "character" in text

    after_response = alice.get("/me")
    assert after_response.status_code == 200, after_response.text
    assert after_response.json()["bio"] == bio


def test_tc047_profile_shows_default_placeholder_avatar_when_none_set(
    client: TestClient,
) -> None:
    _signed_up(client, "newuser456")

    public_response = client.get("/users/newuser456")

    assert public_response.status_code == 200, public_response.text
    body = public_response.json()
    assert body["avatarUrl"]
    assert "default" in body["avatarUrl"].lower() or "placeholder" in body["avatarUrl"].lower()
