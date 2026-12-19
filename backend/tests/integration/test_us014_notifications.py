"""Notifications endpoint (GET /notifications), proved against its test cases.

US-014: an in-app notification is created for a user when another user follows them,
likes their photo, or comments on their photo (AC-042), never for an action users take
on their own content (AC-044). Notifications list newest first and are marked read once
retrieved (AC-043).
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


def test_tc119_follow_creates_a_notification_for_the_followed_user(client: TestClient) -> None:
    alice = _signed_up(client, "alice119")
    bob = _signed_up(TestClient(app), "bob119")

    follow_response = alice.post("/users/bob119/follow")
    assert follow_response.status_code == 200, follow_response.text
    assert follow_response.json()["isFollowing"] is True

    notifications_response = bob.get("/notifications")
    assert notifications_response.status_code == 200, notifications_response.text
    items = notifications_response.json()["items"]
    assert any(
        item["type"] == "follow" and item["actorUsername"] == "alice119" and item["isRead"] is False
        for item in items
    ), f"expected an unread follow notification from alice119, got {items}"


def test_tc120_liking_a_photo_creates_a_notification_for_the_photo_owner(
    client: TestClient,
) -> None:
    bob = _signed_up(client, "bob120")
    photo_id = _upload_completed_photo(bob, "First post", "photo-B500.jpg")

    carol = _signed_up(TestClient(app), "carol120")

    like_response = carol.post(f"/photos/{photo_id}/like")
    assert like_response.status_code == 200, like_response.text
    assert like_response.json()["liked"] is True

    notifications_response = bob.get("/notifications")
    assert notifications_response.status_code == 200, notifications_response.text
    items = notifications_response.json()["items"]
    assert any(
        item["type"] == "like"
        and item["actorUsername"] == "carol120"
        and item["photoId"] == photo_id
        and item["isRead"] is False
        for item in items
    ), f"expected an unread like notification from carol120 on {photo_id}, got {items}"


def test_tc121_commenting_on_a_photo_creates_a_notification_for_the_photo_owner(
    client: TestClient,
) -> None:
    bob = _signed_up(client, "bob121")
    photo_id = _upload_completed_photo(bob, "First post", "photo-B500.jpg")

    dave = _signed_up(TestClient(app), "dave121")

    comment_response = dave.post(f"/photos/{photo_id}/comments", json={"text": "Great shot!"})
    assert comment_response.status_code == 201, comment_response.text

    notifications_response = bob.get("/notifications")
    assert notifications_response.status_code == 200, notifications_response.text
    items = notifications_response.json()["items"]
    assert any(
        item["type"] == "comment"
        and item["actorUsername"] == "dave121"
        and item["photoId"] == photo_id
        and item["isRead"] is False
        for item in items
    ), f"expected an unread comment notification from dave121 on {photo_id}, got {items}"


def test_tc123_notifications_list_is_ordered_newest_first_and_marked_read_after_viewing(
    client: TestClient,
) -> None:
    bob = _signed_up(client, "bob123")
    photo_id = _upload_completed_photo(bob, "First post", "photo-B500.jpg")

    alice = _signed_up(TestClient(app), "alice123")
    carol = _signed_up(TestClient(app), "carol123")
    dave = _signed_up(TestClient(app), "dave123")

    follow_response = alice.post("/users/bob123/follow")
    assert follow_response.status_code == 200, follow_response.text

    like_response = carol.post(f"/photos/{photo_id}/like")
    assert like_response.status_code == 200, like_response.text

    comment_response = dave.post(f"/photos/{photo_id}/comments", json={"text": "Great shot!"})
    assert comment_response.status_code == 201, comment_response.text

    first_response = bob.get("/notifications")
    assert first_response.status_code == 200, first_response.text
    first_items = first_response.json()["items"]

    actors_in_order = [item["actorUsername"] for item in first_items]
    assert (
        actors_in_order.index("dave123")
        < actors_in_order.index("carol123")
        < actors_in_order.index("alice123")
    ), f"expected newest first order comment, like, follow, got {first_items}"

    by_actor = {item["actorUsername"]: item for item in first_items}
    assert by_actor["dave123"]["type"] == "comment"
    assert by_actor["carol123"]["type"] == "like"
    assert by_actor["alice123"]["type"] == "follow"

    for actor in ("dave123", "carol123", "alice123"):
        assert by_actor[actor]["isRead"] is False, (
            f"expected {actor}'s notification to be unread on first retrieval, got {by_actor[actor]}"
        )

    second_response = bob.get("/notifications")
    assert second_response.status_code == 200, second_response.text
    second_items = second_response.json()["items"]

    second_actors_in_order = [item["actorUsername"] for item in second_items]
    assert (
        second_actors_in_order.index("dave123")
        < second_actors_in_order.index("carol123")
        < second_actors_in_order.index("alice123")
    ), f"expected the same newest first order on the second retrieval, got {second_items}"

    second_by_actor = {item["actorUsername"]: item for item in second_items}
    for actor in ("dave123", "carol123", "alice123"):
        assert second_by_actor[actor]["isRead"] is True, (
            f"expected {actor}'s notification to be read on second retrieval, got {second_by_actor[actor]}"
        )


def test_tc125_liking_own_photo_does_not_create_a_self_notification(client: TestClient) -> None:
    carol = _signed_up(client, "carol125")
    photo_id = _upload_completed_photo(carol, "My own post", "photo-C9001.jpg")

    before_response = carol.get("/notifications")
    assert before_response.status_code == 200, before_response.text
    assert before_response.json()["items"] == []

    like_response = carol.post(f"/photos/{photo_id}/like")
    assert like_response.status_code == 200, like_response.text
    assert like_response.json()["liked"] is True

    after_response = carol.get("/notifications")
    assert after_response.status_code == 200, after_response.text
    after_items = after_response.json()["items"]
    assert not any(
        item["actorUsername"] == "carol125"
        and item["type"] == "like"
        and item["photoId"] == photo_id
        for item in after_items
    ), f"expected no self-notification for carol125's own like, got {after_items}"


def test_tc126_commenting_on_own_photo_does_not_create_a_self_notification(
    client: TestClient,
) -> None:
    carol = _signed_up(client, "carol126")
    photo_id = _upload_completed_photo(carol, "My own post", "photo-C9001.jpg")

    before_response = carol.get("/notifications")
    assert before_response.status_code == 200, before_response.text
    assert before_response.json()["items"] == []

    comment_response = carol.post(f"/photos/{photo_id}/comments", json={"text": "Love this one!"})
    assert comment_response.status_code == 201, comment_response.text

    after_response = carol.get("/notifications")
    assert after_response.status_code == 200, after_response.text
    after_items = after_response.json()["items"]
    assert not any(
        item["actorUsername"] == "carol126"
        and item["type"] == "comment"
        and item["photoId"] == photo_id
        for item in after_items
    ), f"expected no self-notification for carol126's own comment, got {after_items}"
