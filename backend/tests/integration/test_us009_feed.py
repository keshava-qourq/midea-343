"""Home feed endpoint (GET /feed), proved against its test cases.

US-009: see a feed of photos from followed users, newest first (AC-028); an
empty-state prompt when there is nothing to show (AC-029); and a newly uploaded
photo from a followed user appears at the top on the next fetch (AC-030).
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
    upload_body = upload_response.json()
    assert upload_body["status"]
    photo_id = upload_body["id"]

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


def test_tc076_feed_returns_followed_users_photos_newest_first_with_all_fields(
    client: TestClient,
) -> None:
    bob = _signed_up(client, "bob_076")
    p1_id = _upload_completed_photo(bob, "Lazy Sunday", "photo-076-p1.jpg")

    carol = _signed_up(TestClient(app), "carol_076")
    p2_id = _upload_completed_photo(carol, "City lights", "photo-076-p2.jpg")

    alice = _signed_up(TestClient(app), "alice_076")
    follow_bob = alice.post("/users/bob_076/follow")
    assert follow_bob.status_code == 200, follow_bob.text
    follow_carol = alice.post("/users/carol_076/follow")
    assert follow_carol.status_code == 200, follow_carol.text

    response = alice.get("/feed")

    assert response.status_code == 200, response.text
    items = response.json()["items"]
    assert len(items) == 2
    assert items[0]["id"] == p2_id
    assert items[0]["ownerUsername"] == "carol_076"
    assert items[0]["caption"] == "City lights"
    assert items[1]["id"] == p1_id
    assert items[1]["ownerUsername"] == "bob_076"
    assert items[1]["caption"] == "Lazy Sunday"
    for item in items:
        assert item["photoUrl"]
        assert "caption" in item
        assert "ownerUsername" in item
        assert "likesCount" in item
        assert "commentsCount" in item


def test_tc078_feed_request_with_no_session_token_is_refused(client: TestClient) -> None:
    response = client.get("/feed")

    assert response.status_code == 401, response.text
    assert "items" not in response.json()


def test_tc079_feed_request_with_an_invalid_session_token_is_refused(
    client: TestClient,
) -> None:
    client.headers["Authorization"] = "Bearer abc123invalid"

    response = client.get("/feed")

    assert response.status_code == 401, response.text
    assert "items" not in response.json()


def test_tc080_feed_shows_empty_state_when_user_follows_no_one(client: TestClient) -> None:
    dana = _signed_up(client, "dana_080")

    response = dana.get("/feed")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["items"] == []
    assert body["emptyStateMessage"]
    message = body["emptyStateMessage"].lower()
    assert "follow" in message or "explore" in message


def test_tc081_feed_shows_empty_state_when_followed_users_have_no_photos(
    client: TestClient,
) -> None:
    _signed_up(TestClient(app), "frank_081")
    eva = _signed_up(client, "eva_081")

    follow_response = eva.post("/users/frank_081/follow")
    assert follow_response.status_code == 200, follow_response.text

    response = eva.get("/feed")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["items"] == []
    assert body["emptyStateMessage"]
    message = body["emptyStateMessage"].lower()
    assert "follow" in message or "explore" in message


def test_tc084_newly_uploaded_photo_from_a_followed_user_appears_at_top_of_feed(
    client: TestClient,
) -> None:
    hank = _signed_up(client, "hank_084")
    beach_day_id = _upload_completed_photo(hank, "Sandy toes", "beach-day.jpg")

    gina = _signed_up(TestClient(app), "gina_084")
    follow_response = gina.post("/users/hank_084/follow")
    assert follow_response.status_code == 200, follow_response.text

    before_response = gina.get("/feed")
    assert before_response.status_code == 200, before_response.text
    before_items = before_response.json()["items"]
    assert before_items[0]["id"] == beach_day_id

    hiking_id = _upload_completed_photo(hank, "Up the mountain", "hiking-trip.jpg")

    after_response = gina.get("/feed")
    assert after_response.status_code == 200, after_response.text
    after_items = after_response.json()["items"]
    assert after_items[0]["id"] == hiking_id
    assert after_items[0]["caption"] == "Up the mountain"
    assert after_items[1]["id"] == beach_day_id
    assert after_items[1]["caption"] == "Sandy toes"
