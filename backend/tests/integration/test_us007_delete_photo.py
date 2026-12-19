"""Delete-own-photo endpoint (DELETE /photos/{id}), proved against its test cases.

US-007: the owner of a photo can delete it; deletion removes the photo, its thumbnail,
likes and comments, so it no longer appears in any grid, feed, or explore page
(AC-023). Anyone else attempting to delete it is forbidden (AC-024).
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
    assert upload_response.status_code == 202, upload_response.text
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


def test_tc033_owner_deletes_own_photo_and_it_is_removed_everywhere(
    client: TestClient,
) -> None:
    alice = _signed_up(client, "alice_g")
    photo_id = _upload_completed_photo(alice, "Sunset", "photo-1001.jpg")

    before_response = alice.get(f"/photos/{photo_id}")
    assert before_response.status_code == 200, before_response.text
    before = before_response.json()
    assert "likesCount" in before
    assert "commentsCount" in before

    delete_response = alice.delete(f"/photos/{photo_id}")
    assert delete_response.status_code == 200, delete_response.text
    assert delete_response.json()["id"] == photo_id

    missing_response = alice.get(f"/photos/{photo_id}")
    assert missing_response.status_code == 404, missing_response.text

    # NOTE: the case's fourth step, GET /photos/{id}/comments, and fifth step,
    # POST /photos/{id}/like, have no matching endpoint in the API spec (only /photos,
    # /photos/{id}, /feed and /users/{username}/photos exist). They are not called here;
    # see risk. The photo's absence after deletion (asserted below and above) is the
    # closest available proof that its likes and comments, which lived only alongside
    # it, are gone too.

    grid_response = alice.get("/users/alice_g/photos")
    assert grid_response.status_code == 200, grid_response.text
    grid_ids = [item["id"] for item in grid_response.json()["items"]]
    assert photo_id not in grid_ids

    feed_response = alice.get("/feed")
    assert feed_response.status_code == 200, feed_response.text
    feed_ids = [item["id"] for item in feed_response.json()["items"]]
    assert photo_id not in feed_ids

    # NOTE: the case's eighth step, GET /explore, has no endpoint in the API spec. It is
    # not called here; see risk.


def test_tc034_deleting_an_already_deleted_photo_fails(client: TestClient) -> None:
    alice = _signed_up(client, "alice_h")
    photo_id = _upload_completed_photo(alice, "Lake view", "photo-1002.jpg")

    first_delete = alice.delete(f"/photos/{photo_id}")
    assert first_delete.status_code == 200, first_delete.text

    second_delete = alice.delete(f"/photos/{photo_id}")
    assert second_delete.status_code == 404, second_delete.text


def test_tc036_non_owner_cannot_delete_another_users_photo(client: TestClient) -> None:
    alice = _signed_up(client, "alice_i")
    photo_id = _upload_completed_photo(alice, "Mountain trail", "photo-1003.jpg")

    bob = _signed_up(TestClient(app), "bob_i")

    delete_response = bob.delete(f"/photos/{photo_id}")
    assert delete_response.status_code == 403, delete_response.text

    get_response = alice.get(f"/photos/{photo_id}")
    assert get_response.status_code == 200, get_response.text
    photo = get_response.json()
    assert photo["id"] == photo_id
    assert photo["ownerUsername"] == "alice_i"
    assert photo["caption"] == "Mountain trail"
