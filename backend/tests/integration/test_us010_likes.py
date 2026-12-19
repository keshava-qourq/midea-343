"""Like toggle endpoint (POST /photos/{id}/like), proved against its test cases.

US-010: like and unlike a photo (AC-031, AC-032), with only a single like counted no
matter how many times, or how concurrently, the same user taps Like (AC-033).
"""

from __future__ import annotations

import io
import secrets
import threading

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
    import time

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


def test_tc069_like_a_photo_not_yet_liked(client: TestClient) -> None:
    bob = _signed_up(client, "bob_photos")
    photo_id = _upload_completed_photo(bob, "First post", "photo-069.jpg")

    alice = _signed_up(TestClient(app), "alice99")

    before_response = alice.get(f"/photos/{photo_id}")
    assert before_response.status_code == 200, before_response.text
    before_body = before_response.json()
    assert before_body["likesCount"] == 0
    assert before_body["likedByMe"] is False

    like_response = alice.post(f"/photos/{photo_id}/like")
    assert like_response.status_code == 200, like_response.text
    like_body = like_response.json()
    assert like_body["liked"] is True
    assert like_body["likesCount"] == 1

    after_response = alice.get(f"/photos/{photo_id}")
    assert after_response.status_code == 200, after_response.text
    assert after_response.json()["likesCount"] == 1

    notifications_response = bob.get("/notifications")
    assert notifications_response.status_code == 200, notifications_response.text
    notifications = notifications_response.json()["items"]
    assert any(
        "alice99" in str(notification) and photo_id in str(notification)
        for notification in notifications
    ), f"expected a notification about alice99 liking {photo_id}, got {notifications}"
    # RISK: the API spec (frontend/src/api/openapi.json) defines no /notifications
    # endpoint at all, so this last step cannot be proved against the real contract.
    # The test is written exactly as the case says; see risk.


def test_tc070_like_a_photo_without_being_signed_in_is_rejected(client: TestClient) -> None:
    bob = _signed_up(client, "bob_photos2")
    photo_id = _upload_completed_photo(bob, "Second post", "photo-070.jpg")

    unauthenticated = TestClient(app)

    response = unauthenticated.post(f"/photos/{photo_id}/like")

    assert response.status_code == 401, response.text

    check_response = bob.get(f"/photos/{photo_id}")
    assert check_response.status_code == 200, check_response.text
    assert check_response.json()["likesCount"] == 0


def test_tc072_unlike_a_previously_liked_photo(client: TestClient) -> None:
    bob = _signed_up(client, "bob_photos3")
    photo_id = _upload_completed_photo(bob, "Third post", "photo-072.jpg")

    alice = _signed_up(TestClient(app), "alice99_072")

    first_like = alice.post(f"/photos/{photo_id}/like")
    assert first_like.status_code == 200, first_like.text
    assert first_like.json()["liked"] is True
    assert first_like.json()["likesCount"] == 1

    before_response = alice.get(f"/photos/{photo_id}")
    assert before_response.status_code == 200, before_response.text
    before_body = before_response.json()
    assert before_body["likesCount"] == 1
    assert before_body["likedByMe"] is True

    unlike_response = alice.post(f"/photos/{photo_id}/like")
    assert unlike_response.status_code == 200, unlike_response.text
    unlike_body = unlike_response.json()
    assert unlike_body["liked"] is False
    assert unlike_body["likesCount"] == 0

    after_response = alice.get(f"/photos/{photo_id}")
    assert after_response.status_code == 200, after_response.text
    after_body = after_response.json()
    assert after_body["likesCount"] == 0
    assert after_body["likedByMe"] is False


def test_tc074_concurrent_duplicate_like_requests_only_count_once(client: TestClient) -> None:
    bob = _signed_up(client, "bob_photos4")
    photo_id = _upload_completed_photo(bob, "Fourth post", "photo-074.jpg")

    alice = _signed_up(TestClient(app), "alice99_074")

    before_response = alice.get(f"/photos/{photo_id}")
    assert before_response.status_code == 200, before_response.text
    assert before_response.json()["likesCount"] == 0

    results: list = [None, None]

    def _call_like(index: int) -> None:
        results[index] = alice.post(f"/photos/{photo_id}/like")

    thread_a = threading.Thread(target=_call_like, args=(0,))
    thread_b = threading.Thread(target=_call_like, args=(1,))
    thread_a.start()
    thread_b.start()
    thread_a.join()
    thread_b.join()

    for result in results:
        assert result is not None
        assert result.status_code == 200, result.text

    final_response = alice.get(f"/photos/{photo_id}")
    assert final_response.status_code == 200, final_response.text
    final_body = final_response.json()
    assert final_body["likesCount"] == 1
    assert final_body["likedByMe"] is True
