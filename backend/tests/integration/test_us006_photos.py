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


def _pdf_bytes(min_size: int = 750 * 1024) -> bytes:
    header = b"%PDF-1.4\n%fake resume file for a rejection test\n"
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


def test_tc049_valid_jpg_upload_is_stored_thumbnailed_exif_stripped_and_listed(
    client: TestClient,
) -> None:
    jordan = _signed_up(client, "jordan99")
    caption = "Sunset at the beach"

    upload_response = jordan.post(
        "/photos",
        files={"file": ("photo-standard.jpg", _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )

    assert upload_response.status_code == 202, upload_response.text
    upload_body = upload_response.json()
    assert upload_body["status"]
    photo_id = upload_body["id"]
    assert photo_id

    get_response = jordan.get(f"/photos/{photo_id}")

    assert get_response.status_code == 200, get_response.text
    photo = get_response.json()
    assert photo["status"] == "completed"
    assert photo["thumbnailUrl"]
    assert photo["caption"] == caption
    assert photo["ownerUsername"] == "jordan99"
    _assert_no_gps_metadata(photo["photoUrl"])

    # NOTE: the test case's third step, GET /users/{username}/photos (the profile grid,
    # newest-first), has no endpoint in the API spec (only POST /photos and
    # GET /photos/{id} exist for this story). It is not called here; see risk.


def test_tc051_upload_rejected_when_caption_exceeds_the_allowed_length(
    auth_client: TestClient,
) -> None:
    caption = "A" * 5000

    response = auth_client.post(
        "/photos",
        files={"file": ("photo-standard3.jpg", _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )

    assert response.status_code in (400, 422), response.text
    text = response.text.lower()
    assert "caption" in text
    assert any(word in text for word in ("length", "long", "exceed", "2200"))


def test_tc052_upload_rejected_for_a_non_jpg_png_file(auth_client: TestClient) -> None:
    response = auth_client.post(
        "/photos",
        files={"file": ("resume.pdf", _pdf_bytes(), "application/pdf")},
        data={"caption": "My resume"},
    )

    assert response.status_code == 400, response.text
    body = response.json()
    message = body["message"].lower()
    assert "jpg" in message
    assert "png" in message
    assert "5" in message


def test_tc053_upload_rejected_for_an_oversized_jpg_file(auth_client: TestClient) -> None:
    response = auth_client.post(
        "/photos",
        files={"file": ("photo-large.jpg", _oversized_jpeg_bytes(), "image/jpeg")},
        data={"caption": "Big photo"},
    )

    assert response.status_code == 400, response.text
    body = response.json()
    message = body["message"].lower()
    assert "jpg" in message
    assert "png" in message
    assert "5" in message


def test_tc055_exif_gps_metadata_is_stripped_from_an_uploaded_photo(
    auth_client: TestClient,
) -> None:
    caption = "City view"
    gps_photo = _jpeg_with_gps(37.7749, -122.4194)

    upload_response = auth_client.post(
        "/photos",
        files={"file": ("photo-gps.jpg", gps_photo, "image/jpeg")},
        data={"caption": caption},
    )

    assert upload_response.status_code == 202, upload_response.text
    upload_body = upload_response.json()
    assert upload_body["status"]
    photo_id = upload_body["id"]

    get_response = auth_client.get(f"/photos/{photo_id}")

    assert get_response.status_code == 200, get_response.text
    photo = get_response.json()
    assert photo["status"] == "completed"
    assert photo["caption"] == caption
    assert photo["thumbnailUrl"]
    _assert_no_gps_metadata(photo["photoUrl"])


def test_tc057_processing_status_transitions_from_in_progress_to_completed(
    auth_client: TestClient,
) -> None:
    caption = "Morning run"

    upload_response = auth_client.post(
        "/photos",
        files={"file": ("photo-standard2.jpg", _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )

    assert upload_response.status_code == 202, upload_response.text
    upload_body = upload_response.json()
    assert upload_body["status"] == "processing"
    photo_id = upload_body["id"]

    immediate_response = auth_client.get(f"/photos/{photo_id}")
    assert immediate_response.status_code == 200, immediate_response.text
    assert immediate_response.json()["status"] == "processing"

    final_photo = None
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        time.sleep(1)
        polled = auth_client.get(f"/photos/{photo_id}")
        assert polled.status_code == 200, polled.text
        polled_body = polled.json()
        if polled_body["status"] == "completed":
            final_photo = polled_body
            break

    assert final_photo is not None, "status did not reach completed within 10 seconds"
    assert final_photo["thumbnailUrl"]
    assert final_photo["caption"] == caption
