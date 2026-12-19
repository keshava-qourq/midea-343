"""Follow/unfollow endpoints (POST/DELETE /users/{username}/follow), proved against
their test cases.

US-008: follow another user instantly, no approval needed (AC-025); unfollow them and
their photos leave the feed (AC-026); no follow control is shown on one's own profile,
which the app decides from the own-profile flags the profile endpoint returns (AC-027).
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


def _make_followers(bob_username: str, count: int, prefix: str) -> None:
    """Sign up `count` new users, each following `bob_username`."""
    for i in range(count):
        follower = _signed_up(TestClient(app), f"{prefix}_{i}")
        follow_response = follower.post(f"/users/{bob_username}/follow")
        assert follow_response.status_code == 200, follow_response.text


def test_tc086_follow_a_user_not_yet_followed(client: TestClient) -> None:
    bob = _signed_up(client, "bob_086")
    photo_id = _upload_completed_photo(bob, "Sunset", "photo-5001.jpg")

    _make_followers("bob_086", 5, "early086")

    alice = _signed_up(TestClient(app), "alice_086")

    before_response = alice.get("/users/bob_086")
    assert before_response.status_code == 200, before_response.text
    assert before_response.json()["followersCount"] == 5

    follow_response = alice.post("/users/bob_086/follow")
    assert follow_response.status_code == 200, follow_response.text
    follow_body = follow_response.json()
    assert follow_body["username"] == "bob_086"
    assert follow_body["isFollowing"] is True

    after_response = alice.get("/users/bob_086")
    assert after_response.status_code == 200, after_response.text
    assert after_response.json()["followersCount"] == 6

    feed_response = alice.get("/feed")
    assert feed_response.status_code == 200, feed_response.text
    feed_items = feed_response.json()["items"]
    assert any(
        item["id"] == photo_id
        and item["ownerUsername"] == "bob_086"
        and item["caption"] == "Sunset"
        for item in feed_items
    ), feed_items


def test_tc088_follow_a_username_that_does_not_exist(client: TestClient) -> None:
    alice = _signed_up(client, "alice_088")

    response = alice.post("/users/ghost123/follow")

    assert response.status_code == 404, response.text


def test_tc089_unfollow_a_currently_followed_user(client: TestClient) -> None:
    bob = _signed_up(client, "bob_089")
    photo_id = _upload_completed_photo(bob, "Sunset", "photo-5001b.jpg")

    _make_followers("bob_089", 5, "early089")

    alice = _signed_up(TestClient(app), "alice_089")
    follow_response = alice.post("/users/bob_089/follow")
    assert follow_response.status_code == 200, follow_response.text

    before_followers = alice.get("/users/bob_089")
    assert before_followers.status_code == 200, before_followers.text
    assert before_followers.json()["followersCount"] == 6

    feed_before = alice.get("/feed")
    assert feed_before.status_code == 200, feed_before.text
    assert any(item["id"] == photo_id for item in feed_before.json()["items"])

    unfollow_response = alice.delete("/users/bob_089/follow")
    assert unfollow_response.status_code == 200, unfollow_response.text
    unfollow_body = unfollow_response.json()
    assert unfollow_body["username"] == "bob_089"
    assert unfollow_body["isFollowing"] is False

    after_followers = alice.get("/users/bob_089")
    assert after_followers.status_code == 200, after_followers.text
    assert after_followers.json()["followersCount"] == 5

    feed_after = alice.get("/feed")
    assert feed_after.status_code == 200, feed_after.text
    feed_after_ids = [item["id"] for item in feed_after.json()["items"]]
    assert photo_id not in feed_after_ids
    assert all(item["ownerUsername"] != "bob_089" for item in feed_after.json()["items"])


def test_tc091_unfollow_a_user_not_currently_followed(client: TestClient) -> None:
    alice = _signed_up(client, "alice_091")
    _signed_up(TestClient(app), "carol_091")

    response = alice.delete("/users/carol_091/follow")

    assert response.status_code == 400, response.text

    unchanged = alice.get("/users/carol_091")
    assert unchanged.status_code == 200, unchanged.text
    assert unchanged.json()["followersCount"] == 0


def test_tc092_own_profile_response_includes_own_profile_flags(client: TestClient) -> None:
    alice = _signed_up(client, "alice_092")

    response = alice.get("/users/alice_092")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["username"] == "alice_092"
    assert body["canEditProfile"] is True
    assert body["canDeletePhotos"] is True
