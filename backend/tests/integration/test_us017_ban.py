"""Banning a user (POST /admin/users/{id}/ban), proved against its test cases.

US-017: an admin bans a user, which ends their active sessions, blocks their further
sign-in with a message that states the account is banned, and hides their content from
public view (AC-050, AC-051); a non-admin's attempt to ban anyone is denied (AC-052).
"""

from __future__ import annotations

import io
import secrets
import time

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app


def _jpeg_bytes(
    size: tuple[int, int] = (120, 90), color: tuple[int, int, int] = (200, 100, 50)
) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, format="JPEG")
    return buffer.getvalue()


def _signed_up(client: TestClient, username: str, email: str, pw: str) -> TestClient:
    """`client`, signed up and signed in through the app's own signup, under this exact identity."""
    response = client.post(
        "/auth/signup",
        json={"email": email, "password": pw, "username": username},
    )
    assert response.status_code == 201, response.text
    tok = response.json()["token"]
    client.headers["Authorization"] = f"Bearer {tok}"
    return client


def _upload_completed_photo(owner: TestClient, caption: str, filename: str) -> str:
    """Upload a photo as `owner` and wait for it to finish processing, returning its id."""
    upload_response = owner.post(
        "/photos",
        files={"file": (filename, _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )
    assert upload_response.status_code in (201, 202), upload_response.text
    photo_id = upload_response.json()["id"]

    deadline = time.monotonic() + 10
    status = None
    while time.monotonic() < deadline:
        polled = owner.get(f"/photos/{photo_id}")
        assert polled.status_code == 200, polled.text
        status = polled.json()["status"]
        if status == "completed":
            break
        time.sleep(1)
    assert status == "completed", f"photo did not finish processing, last status: {status}"
    return photo_id


def test_tc144_admin_ban_ends_sessions_blocks_login_hides_content(
    admin_client: TestClient, client: TestClient
) -> None:
    pw = secrets.token_urlsafe(16)
    maria = _signed_up(client, "mariag144", "maria144@example.com", pw)
    maria_token = maria.headers["Authorization"]
    photo_id = _upload_completed_photo(maria, "Maria's photo", "photo-144.jpg")

    me_response = maria.get("/auth/me")
    assert me_response.status_code == 200, me_response.text
    user_id = me_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{user_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    after_ban_me = TestClient(app)
    after_ban_me.headers["Authorization"] = maria_token
    revoked_response = after_ban_me.get("/auth/me")
    assert revoked_response.status_code == 401, revoked_response.text

    login_response = TestClient(app).post(
        "/auth/login", json={"email": "maria144@example.com", "password": pw}
    )
    assert login_response.status_code == 403, login_response.text
    assert login_response.json()["code"] == "ACCOUNT_BANNED", login_response.text
    assert "banned" in login_response.json()["message"].lower(), login_response.text

    photo_response = admin_client.get(f"/photos/{photo_id}")
    assert photo_response.status_code == 404, photo_response.text


def test_tc146_banned_user_cannot_log_in(admin_client: TestClient, client: TestClient) -> None:
    pw = secrets.token_urlsafe(16)
    fatima = _signed_up(client, "fatima_k146", "fatima146@example.com", pw)

    me_response = fatima.get("/auth/me")
    assert me_response.status_code == 200, me_response.text
    user_id = me_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{user_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    login_response = TestClient(app).post(
        "/auth/login", json={"email": "fatima146@example.com", "password": pw}
    )
    assert login_response.status_code == 403, login_response.text
    assert login_response.json()["code"] == "ACCOUNT_BANNED", login_response.text
    assert "banned" in login_response.json()["message"].lower(), login_response.text
    assert "token" not in login_response.json()


def test_tc148_non_admin_cannot_ban_a_user(auth_client: TestClient, client: TestClient) -> None:
    pw = secrets.token_urlsafe(16)
    noah = _signed_up(client, "noah148", "noah148@example.com", pw)

    me_response = noah.get("/auth/me")
    assert me_response.status_code == 200, me_response.text
    user_id = me_response.json()["id"]

    ban_response = auth_client.post(f"/admin/users/{user_id}/ban")
    assert ban_response.status_code == 403, ban_response.text

    still_active_login = TestClient(app).post(
        "/auth/login", json={"email": "noah148@example.com", "password": pw}
    )
    assert still_active_login.status_code == 200, still_active_login.text
