"""Reporting endpoint (POST /reports), proved against its test cases.

US-015: a signed-in user can report a photo or comment they did not create, with an
optional reason, adding it to the admin moderation queue (AC-045). Reporting the same
item again is told it is already reported, with no duplicate action required (AC-046).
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


def test_tc128_report_a_photo_adds_it_to_the_moderation_queue(
    client: TestClient, admin_client: TestClient
) -> None:
    maria = _signed_up(client, "maria128")
    photo_id = _upload_completed_photo(maria, "Maria's photo", "photo-128.jpg")

    alice = _signed_up(TestClient(app), "alice128")
    sam = admin_client

    report_response = alice.post(
        "/reports", json={"photoId": photo_id, "reason": "Inappropriate content"}
    )
    assert report_response.status_code == 201, report_response.text
    report_body = report_response.json()
    assert report_body["alreadyReported"] is False
    assert report_body["message"]

    queue_response = sam.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    items = queue_response.json()["items"]
    assert any(
        item.get("photoId") == photo_id
        and item.get("reason") == "Inappropriate content"
        and item.get("reporterCount") == 1
        for item in items
    ), (
        f"expected an entry for {photo_id} with reason 'Inappropriate content' and reporterCount 1, got {items}"
    )
    # RISK: the API spec (frontend/src/api/openapi.json) defines no
    # /admin/moderation/queue endpoint and no schema for its response shape; this step
    # is written exactly as the case says, see risk.


def test_tc129_report_a_comment_without_a_reason(
    client: TestClient, admin_client: TestClient
) -> None:
    chris = _signed_up(client, "chris129")
    photo_id = _upload_completed_photo(chris, "Chris's photo", "photo-129.jpg")

    comment_response = chris.post(f"/photos/{photo_id}/comments", json={"text": "Nice day"})
    assert comment_response.status_code == 201, comment_response.text
    comment_id = comment_response.json()["id"]

    bob = _signed_up(TestClient(app), "bob129")
    sam = admin_client

    report_response = bob.post("/reports", json={"commentId": comment_id})
    assert report_response.status_code == 201, report_response.text
    report_body = report_response.json()
    assert report_body["alreadyReported"] is False
    assert report_body["message"]

    queue_response = sam.get("/admin/moderation/queue")
    assert queue_response.status_code == 200, queue_response.text
    items = queue_response.json()["items"]
    assert any(
        item.get("commentId") == comment_id
        and not item.get("reason")
        and item.get("reporterCount") == 1
        for item in items
    ), f"expected an entry for {comment_id} with no reason and reporterCount 1, got {items}"
    # RISK: the API spec (frontend/src/api/openapi.json) defines no
    # /admin/moderation/queue endpoint and no schema for its response shape; this step
    # is written exactly as the case says, see risk.


def test_tc130_cannot_report_own_photo(client: TestClient) -> None:
    dana = _signed_up(client, "dana130")
    photo_id = _upload_completed_photo(dana, "Dana's own photo", "photo-130.jpg")

    report_response = dana.post("/reports", json={"photoId": photo_id, "reason": "Testing"})
    assert report_response.status_code == 403, report_response.text


def test_tc131_cannot_report_own_comment(client: TestClient) -> None:
    dana = _signed_up(client, "dana131")
    photo_id = _upload_completed_photo(dana, "Dana's own photo", "photo-131.jpg")

    comment_response = dana.post(f"/photos/{photo_id}/comments", json={"text": "My own comment"})
    assert comment_response.status_code == 201, comment_response.text
    comment_id = comment_response.json()["id"]

    report_response = dana.post("/reports", json={"commentId": comment_id, "reason": "Testing"})
    assert report_response.status_code == 403, report_response.text


def test_tc134_reporting_the_same_photo_twice_returns_already_reported(
    client: TestClient,
) -> None:
    ivy = _signed_up(client, "ivy134")
    photo_id = _upload_completed_photo(ivy, "Ivy's photo", "photo-134.jpg")

    henry = _signed_up(TestClient(app), "henry134")

    first_response = henry.post("/reports", json={"photoId": photo_id, "reason": "Inappropriate"})
    assert first_response.status_code == 201, first_response.text
    first_body = first_response.json()
    assert first_body["alreadyReported"] is False

    second_response = henry.post("/reports", json={"photoId": photo_id, "reason": "Inappropriate"})
    assert second_response.status_code == 201, second_response.text
    second_body = second_response.json()
    assert second_body["alreadyReported"] is True
    assert second_body["message"]
