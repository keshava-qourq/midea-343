"""Photo comment endpoints (POST/GET /photos/{id}/comments, DELETE /comments/{id}),
proved against their test cases.

US-011: add comments to a photo, with validation on length (AC-034, AC-035) and
deletion allowed only for the comment's author or the photo's owner (AC-036).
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


def test_tc094_posting_a_valid_comment_succeeds_and_notifies_the_owner(
    client: TestClient,
) -> None:
    alice = _signed_up(client, "alice_w")
    photo_id = _upload_completed_photo(alice, "Sunset at the pier", "photo-094.jpg")

    bob = _signed_up(TestClient(app), "bob_k")

    post_response = bob.post(f"/photos/{photo_id}/comments", json={"text": "Great shot!"})
    assert post_response.status_code == 201, post_response.text
    post_body = post_response.json()
    assert post_body["text"] == "Great shot!"
    assert post_body["authorUsername"] == "bob_k"

    list_response = bob.get(f"/photos/{photo_id}/comments")
    assert list_response.status_code == 200, list_response.text
    items = list_response.json()["items"]
    assert any(
        item["text"] == "Great shot!" and item["authorUsername"] == "bob_k" for item in items
    ), f"expected the comment 'Great shot!' by bob_k, got {items}"

    notifications_response = alice.get("/notifications")
    assert notifications_response.status_code == 200, notifications_response.text
    notifications = notifications_response.json()["items"]
    assert any(
        "bob_k" in str(notification) and photo_id in str(notification)
        for notification in notifications
    ), f"expected a notification about bob_k's comment on {photo_id}, got {notifications}"
    # RISK: the API spec (frontend/src/api/openapi.json) defines no /notifications
    # endpoint at all, so this last step cannot be proved against the real contract.
    # The test is written exactly as the case says; see risk.


def test_tc096_empty_comment_is_rejected(client: TestClient) -> None:
    alice = _signed_up(client, "alice_w096")
    photo_id = _upload_completed_photo(alice, "Sunset at the pier", "photo-096.jpg")

    bob = _signed_up(TestClient(app), "bob_k096")

    response = bob.post(f"/photos/{photo_id}/comments", json={"text": ""})
    assert response.status_code == 422, response.text
    body = response.json()
    detail = str(body).lower()
    assert "empty" in detail or "length" in detail or "short" in detail or "blank" in detail, body

    list_response = bob.get(f"/photos/{photo_id}/comments")
    assert list_response.status_code == 200, list_response.text
    items = list_response.json()["items"]
    assert not any(item["text"] == "" for item in items)


def test_tc097_over_length_comment_is_rejected(client: TestClient) -> None:
    alice = _signed_up(client, "alice_w097")
    photo_id = _upload_completed_photo(alice, "Sunset at the pier", "photo-097.jpg")

    bob = _signed_up(TestClient(app), "bob_k097")
    over_length_text = "a" * 501

    response = bob.post(f"/photos/{photo_id}/comments", json={"text": over_length_text})
    assert response.status_code == 422, response.text
    body = response.json()
    detail = str(body).lower()
    assert "length" in detail or "long" in detail or "exceed" in detail or "500" in detail, body

    list_response = bob.get(f"/photos/{photo_id}/comments")
    assert list_response.status_code == 200, list_response.text
    items = list_response.json()["items"]
    assert not any(item["text"] == over_length_text for item in items)


def test_tc100_comment_author_deletes_their_own_comment(client: TestClient) -> None:
    alice = _signed_up(client, "alice_w100")
    photo_id = _upload_completed_photo(alice, "Sunset at the pier", "photo-100.jpg")

    bob = _signed_up(TestClient(app), "bob_k100")

    post_response = bob.post(f"/photos/{photo_id}/comments", json={"text": "Great shot!"})
    assert post_response.status_code == 201, post_response.text
    comment_id = post_response.json()["id"]

    delete_response = bob.delete(f"/comments/{comment_id}")
    assert delete_response.status_code == 200, delete_response.text

    list_response = bob.get(f"/photos/{photo_id}/comments")
    assert list_response.status_code == 200, list_response.text
    items = list_response.json()["items"]
    assert not any(item["id"] == comment_id for item in items)


def test_tc101_photo_owner_deletes_another_users_comment(client: TestClient) -> None:
    alice = _signed_up(client, "alice_w101")
    photo_id = _upload_completed_photo(alice, "Sunset at the pier", "photo-101.jpg")

    bob = _signed_up(TestClient(app), "bob_k101")

    post_response = bob.post(f"/photos/{photo_id}/comments", json={"text": "Love this!"})
    assert post_response.status_code == 201, post_response.text
    comment_id = post_response.json()["id"]

    delete_response = alice.delete(f"/comments/{comment_id}")
    assert delete_response.status_code == 200, delete_response.text

    list_response = alice.get(f"/photos/{photo_id}/comments")
    assert list_response.status_code == 200, list_response.text
    items = list_response.json()["items"]
    assert not any(item["id"] == comment_id for item in items)


def test_tc102_unrelated_user_cannot_delete_a_comment(client: TestClient) -> None:
    alice = _signed_up(client, "alice_w102")
    photo_id = _upload_completed_photo(alice, "Sunset at the pier", "photo-102.jpg")

    bob = _signed_up(TestClient(app), "bob_k102")
    post_response = bob.post(f"/photos/{photo_id}/comments", json={"text": "Beautiful!"})
    assert post_response.status_code == 201, post_response.text
    comment_id = post_response.json()["id"]

    carol = _signed_up(TestClient(app), "carol_z102")

    delete_response = carol.delete(f"/comments/{comment_id}")
    assert delete_response.status_code == 403, delete_response.text

    list_response = bob.get(f"/photos/{photo_id}/comments")
    assert list_response.status_code == 200, list_response.text
    items = list_response.json()["items"]
    assert any(item["id"] == comment_id for item in items)
