"""Moderation queue and content removal (GET /admin/moderation/queue,
POST /admin/moderation/{report_id}/remove), proved against its test cases.

US-016: an admin reviews reported photos and comments with their reason and reporter
count (AC-047), a non-admin is denied access to the queue and to removal (AC-048,
NFR-006), and removing a reported item deletes it everywhere and resolves the report
(AC-049).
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


def test_tc136_admin_retrieves_moderation_queue_with_reason_and_reporter_count(
    client: TestClient,
) -> None:
    bob = _signed_up(client, "bob136")
    photo_id = _upload_completed_photo(bob, "Bob's photo", "photo-136.jpg")

    comment_response = bob.post(f"/photos/{photo_id}/comments", json={"text": "Hello there"})
    assert comment_response.status_code == 201, comment_response.text
    comment_id = comment_response.json()["id"]

    alice = _signed_up(TestClient(app), "alice136")
    carol = _signed_up(TestClient(app), "carol136")
    maria = _signed_up(TestClient(app), "maria136_admin")

    first_report = alice.post("/reports", json={"photoId": photo_id, "reason": "Nudity"})
    assert first_report.status_code == 201, first_report.text
    second_report = carol.post("/reports", json={"photoId": photo_id, "reason": "Nudity"})
    assert second_report.status_code == 201, second_report.text

    comment_report = alice.post("/reports", json={"commentId": comment_id, "reason": "Spam"})
    assert comment_report.status_code == 201, comment_report.text

    queue_response = maria.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    items = queue_response.json()["items"]

    assert any(
        item.get("photoId") == photo_id
        and item.get("reason") == "Nudity"
        and item.get("reporterCount") == 2
        for item in items
    ), f"expected an entry for {photo_id} with reason 'Nudity' and reporterCount 2, got {items}"

    assert any(
        item.get("commentId") == comment_id
        and item.get("reason") == "Spam"
        and item.get("reporterCount") == 1
        for item in items
    ), f"expected an entry for {comment_id} with reason 'Spam' and reporterCount 1, got {items}"


def test_tc138_non_admin_is_denied_access_to_moderation_queue(auth_client: TestClient) -> None:
    queue_response = auth_client.get("/admin/moderation/queue")
    assert queue_response.status_code == 403, queue_response.text
    assert "items" not in queue_response.json()


def test_tc140_admin_removes_a_reported_photo_and_it_is_gone_everywhere_report_resolved(
    client: TestClient,
) -> None:
    bob = _signed_up(client, "bob140")
    photo_id = _upload_completed_photo(bob, "Bob's photo", "photo-140.jpg")

    carol = _signed_up(TestClient(app), "carol140")
    maria = _signed_up(TestClient(app), "maria140_admin")

    report_response = carol.post("/reports", json={"photoId": photo_id, "reason": "Harassment"})
    assert report_response.status_code == 201, report_response.text

    queue_before = maria.get("/admin/moderation/queue")
    assert queue_before.status_code == 200, queue_before.text
    matching = [item for item in queue_before.json()["items"] if item.get("photoId") == photo_id]
    assert matching, f"expected a queued report for {photo_id}, got {queue_before.json()['items']}"
    report_id = matching[0]["reportId"]

    remove_response = maria.post(f"/admin/moderation/{report_id}/remove")
    assert remove_response.status_code == 200, remove_response.text
    assert remove_response.json()["reportId"] == report_id

    get_photo_response = maria.get(f"/photos/{photo_id}")
    assert get_photo_response.status_code == 404, get_photo_response.text

    queue_after = maria.get("/admin/moderation/queue")
    assert queue_after.status_code == 200, queue_after.text
    assert not any(item.get("reportId") == report_id for item in queue_after.json()["items"]), (
        f"expected report {report_id} to no longer appear, got {queue_after.json()['items']}"
    )


def test_tc141_non_admin_cannot_remove_reported_content(client: TestClient) -> None:
    bob = _signed_up(client, "bob141")
    photo_id = _upload_completed_photo(bob, "Bob's photo", "photo-141.jpg")

    carol = _signed_up(TestClient(app), "carol141")
    maria = _signed_up(TestClient(app), "maria141_admin")
    dave = _signed_up(TestClient(app), "dave141")

    report_response = carol.post("/reports", json={"photoId": photo_id, "reason": "Harassment"})
    assert report_response.status_code == 201, report_response.text

    queue_response = maria.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    matching = [item for item in queue_response.json()["items"] if item.get("photoId") == photo_id]
    assert matching, (
        f"expected a queued report for {photo_id}, got {queue_response.json()['items']}"
    )
    report_id = matching[0]["reportId"]

    remove_response = dave.post(f"/admin/moderation/{report_id}/remove")
    assert remove_response.status_code == 403, remove_response.text

    get_photo_response = dave.get(f"/photos/{photo_id}")
    assert get_photo_response.status_code == 200, get_photo_response.text


def test_tc142_admin_removes_a_reported_comment_and_it_is_gone_everywhere(
    client: TestClient,
) -> None:
    eve = _signed_up(client, "eve142")
    photo_id = _upload_completed_photo(eve, "Eve's photo", "photo-142.jpg")

    frank = _signed_up(TestClient(app), "frank142")
    maria = _signed_up(TestClient(app), "maria142_admin")

    comment_response = frank.post(f"/photos/{photo_id}/comments", json={"text": "Spammy comment"})
    assert comment_response.status_code == 201, comment_response.text
    comment_id = comment_response.json()["id"]

    report_response = frank.post("/reports", json={"commentId": comment_id, "reason": "Spam"})
    assert report_response.status_code == 201, report_response.text

    queue_before = maria.get("/admin/moderation/queue")
    assert queue_before.status_code == 200, queue_before.text
    matching = [
        item for item in queue_before.json()["items"] if item.get("commentId") == comment_id
    ]
    assert matching, (
        f"expected a queued report for {comment_id}, got {queue_before.json()['items']}"
    )
    report_id = matching[0]["reportId"]

    remove_response = maria.post(f"/admin/moderation/{report_id}/remove")
    assert remove_response.status_code == 200, remove_response.text
    assert remove_response.json()["reportId"] == report_id

    comments_response = maria.get(f"/photos/{photo_id}/comments")
    assert comments_response.status_code == 200, comments_response.text
    assert not any(item.get("id") == comment_id for item in comments_response.json()["items"]), (
        f"expected comment {comment_id} to no longer appear, got {comments_response.json()['items']}"
    )

    queue_after = maria.get("/admin/moderation/queue")
    assert queue_after.status_code == 200, queue_after.text
    assert not any(item.get("reportId") == report_id for item in queue_after.json()["items"]), (
        f"expected report {report_id} to no longer appear, got {queue_after.json()['items']}"
    )
