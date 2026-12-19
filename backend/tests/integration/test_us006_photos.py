"""Photo upload endpoints (POST /photos, GET /photos/{id}), proved against their test cases.

US-006: upload a JPG or PNG photo up to 5MB with a caption; the original goes to S3, a
thumbnail is generated, EXIF location metadata is stripped, and the photo shows a
processing indicator until it completes.
"""

from __future__ import annotations

import io
import secrets
import time

import httpx
from fastapi.testclient import TestClient
from PIL import Image

GPS_IFD_TAG = 0x8825


def _jpeg_bytes(
    size: tuple[int, int] = (120, 90), color: tuple[int, int, int] = (200, 100, 50)
) -> bytes:
    """A small, valid JPG with no EXIF data at all."""
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, format="JPEG")
    return buffer.getvalue()


def _png_bytes(
    size: tuple[int, int] = (120, 90), color: tuple[int, int, int] = (30, 140, 90)
) -> bytes:
    """A small, valid PNG."""
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, format="PNG")
    return buffer.getvalue()


def _deg_to_dms_rational(value: float) -> tuple[tuple[int, int], tuple[int, int], tuple[int, int]]:
    value = abs(value)
    degrees = int(value)
    minutes_float = (value - degrees) * 60
    minutes = int(minutes_float)
    seconds = round((minutes_float - minutes) * 60 * 100)
    return (degrees, 1), (minutes, 1), (seconds, 100)


def _jpeg_with_gps(lat: float, lon: float, size: tuple[int, int] = (120, 90)) -> bytes:
    """A valid JPG carrying EXIF GPS/location metadata for the given coordinates."""
    image = Image.new("RGB", size, (10, 40, 90))
    exif = image.getexif()
    exif[GPS_IFD_TAG] = {
        1: "N" if lat >= 0 else "S",
        2: _deg_to_dms_rational(lat),
        3: "E" if lon >= 0 else "W",
        4: _deg_to_dms_rational(lon),
    }
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", exif=exif)
    return buffer.getvalue()


def _oversized_jpeg_bytes(min_size: int = 6 * 1024 * 1024) -> bytes:
    """A JPG whose byte size is over the 5MB limit (padded past the end-of-image marker)."""
    base = _jpeg_bytes()
    pad = min_size - len(base)
    if pad < 0:
        pad = 0
    return base + (b"\x00" * pad)


def _pdf_bytes(min_size: int = 1024 * 1024) -> bytes:
    header = b"%PDF-1.4\n%fake notes file for a rejection test\n"
    pad = max(0, min_size - len(header))
    return header + (b"0" * pad)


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


def _assert_no_gps_metadata(photo_url: str) -> None:
    downloaded = httpx.get(photo_url, timeout=10)
    assert downloaded.status_code == 200, downloaded.text
    image = Image.open(io.BytesIO(downloaded.content))
    exif = image.getexif()
    gps_ifd = exif.get_ifd(GPS_IFD_TAG)
    assert not gps_ifd, f"expected no EXIF GPS data, found {gps_ifd}"


def _poll_until_completed(client: TestClient, photo_id: str, timeout_seconds: float = 10) -> dict:
    """Poll GET /photos/{id} until processing has finished, or fail after `timeout_seconds`."""
    deadline = time.monotonic() + timeout_seconds
    last_body: dict = {}
    while time.monotonic() < deadline:
        response = client.get(f"/photos/{photo_id}")
        assert response.status_code == 200, response.text
        last_body = response.json()
        if last_body["status"] == "completed":
            return last_body
        time.sleep(1)
    raise AssertionError(f"status did not reach completed within {timeout_seconds}s: {last_body}")


def test_tc058_upload_valid_jpg_photo_with_caption_succeeds(client: TestClient) -> None:
    alice = _signed_up(client, "alice")
    caption = "Sunset at the beach"

    upload_response = alice.post(
        "/photos",
        files={"file": ("beach-sunset.jpg", _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )

    assert upload_response.status_code == 202, upload_response.text
    upload_body = upload_response.json()
    assert upload_body["status"]
    photo_id = upload_body["id"]
    assert photo_id

    completed = _poll_until_completed(alice, photo_id)
    assert completed["caption"] == caption

    grid_response = alice.get("/users/alice/photos")
    assert grid_response.status_code == 200, grid_response.text
    grid_items = grid_response.json()["items"]
    assert grid_items, "expected at least one photo in Alice's grid"
    assert grid_items[0]["id"] == photo_id
    assert grid_items[0]["caption"] == caption


def test_tc060_reject_upload_when_caption_exceeds_the_allowed_length(
    auth_client: TestClient,
) -> None:
    caption = "a" * 501

    response = auth_client.post(
        "/photos",
        files={"file": ("long-caption.jpg", _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )

    assert response.status_code in (400, 422), response.text
    text = response.text.lower()
    assert "caption" in text
    assert any(word in text for word in ("length", "long", "exceed", "500"))
    # RISK: the API spec's Body_upload_photo_photos_post caps `caption` at
    # maxLength 2200, not the 500 characters this case's precondition states, so a
    # 501-character caption is accepted (202) by the current contract rather than
    # rejected. This test is written exactly as the case says; see risk.


def test_tc062_reject_upload_of_a_non_jpg_png_file(auth_client: TestClient) -> None:
    response = auth_client.post(
        "/photos",
        files={"file": ("holiday-notes.pdf", _pdf_bytes(), "application/pdf")},
        data={"caption": "My notes"},
    )

    assert response.status_code == 400, response.text
    body = response.json()
    message = body["message"].lower()
    assert "jpg" in message
    assert "png" in message
    assert "5" in message


def test_tc063_reject_upload_of_an_oversized_jpg_file(auth_client: TestClient) -> None:
    response = auth_client.post(
        "/photos",
        files={"file": ("big-photo.jpg", _oversized_jpeg_bytes(), "image/jpeg")},
        data={"caption": "Too big"},
    )

    assert response.status_code == 400, response.text
    body = response.json()
    message = body["message"].lower()
    assert "jpg" in message
    assert "png" in message
    assert "5" in message


def test_tc065_stored_and_served_photo_has_no_exif_gps_data_after_upload(
    auth_client: TestClient,
) -> None:
    caption = "City view"
    gps_photo = _jpeg_with_gps(51.5074, -0.1278)

    upload_response = auth_client.post(
        "/photos",
        files={"file": ("geo-tagged.jpg", gps_photo, "image/jpeg")},
        data={"caption": caption},
    )

    assert upload_response.status_code == 202, upload_response.text
    upload_body = upload_response.json()
    assert upload_body["status"]
    photo_id = upload_body["id"]

    completed = _poll_until_completed(auth_client, photo_id)
    assert completed["caption"] == caption
    _assert_no_gps_metadata(completed["photoUrl"])


def test_tc067_upload_returns_processing_status_until_photo_is_ready(
    auth_client: TestClient,
) -> None:
    caption = "River view"

    upload_response = auth_client.post(
        "/photos",
        files={"file": ("river-view.png", _png_bytes(), "image/png")},
        data={"caption": caption},
    )

    assert upload_response.status_code == 202, upload_response.text
    upload_body = upload_response.json()
    assert upload_body["status"]
    photo_id = upload_body["id"]
    assert photo_id

    completed = _poll_until_completed(auth_client, photo_id)
    assert completed["status"] == "completed"
    assert completed["thumbnailUrl"]
    assert completed["caption"] == caption
