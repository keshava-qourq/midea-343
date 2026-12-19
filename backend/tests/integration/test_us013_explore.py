"""Explore page endpoints (GET /explore, GET /photos/{id}), proved against their test
cases.

US-013: browse recent public photos from all users, not limited to those the caller
follows (AC-039); a photo removed by moderation or its owner, or whose owner has been
banned, does not appear (AC-040); opening a photo shows it full-size with its caption,
likes and comments (AC-041).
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


def _explore_ids(caller: TestClient) -> list[str]:
    response = caller.get("/explore")
    assert response.status_code == 200, response.text
    return [item["id"] for item in response.json()["items"]]


def test_tc111_explore_returns_recent_public_photos_from_all_users_not_just_followed_ones(
    client: TestClient,
) -> None:
    eli = _signed_up(client, "eli_111")
    p9001_id = _upload_completed_photo(eli, "Sunset in Bali", "photo-111-eli.jpg")

    dana = _signed_up(TestClient(app), "dana_111")
    p9002_id = _upload_completed_photo(dana, "My breakfast", "photo-111-dana.jpg")
    # Dana does not follow Eli: no follow call is made.

    ids = _explore_ids(dana)

    assert p9001_id in ids, f"expected Eli's photo {p9001_id} (unfollowed) on explore, got {ids}"
    assert p9002_id in ids, f"expected Dana's own photo {p9002_id} on explore, got {ids}"


def test_tc113_explore_excludes_a_photo_removed_by_moderation(client: TestClient) -> None:
    farah = _signed_up(client, "farah_113")
    p9101_id = _upload_completed_photo(farah, "City lights", "photo-113-farah.jpg")

    # NOTE: the API spec (frontend/src/api/openapi.json) exposes no moderation-removal
    # endpoint distinct from the owner's own DELETE /photos/{id} (DELETE /photos/{id}
    # is documented as forbidden for anyone other than the photo's owner, so an admin
    # cannot call it either) or from POST /admin/users/{id}/ban (which bans the owner,
    # the separate scenario this story's test case TC-114 already covers). The report
    # R-501 and an admin "moderation removal" action distinct from these cannot be
    # produced through the documented contract; see risk. The closest reproducible
    # proxy for "this photo was removed" is the owner's own deletion, used here only to
    # put the photo into the removed state the case's single real step then checks.
    delete_response = farah.delete(f"/photos/{p9101_id}")
    assert delete_response.status_code == 200, delete_response.text

    quinn = _signed_up(TestClient(app), "quinn_113")

    ids = _explore_ids(quinn)

    assert p9101_id not in ids, f"expected removed photo {p9101_id} to be absent, got {ids}"


def test_tc114_explore_excludes_photos_from_a_banned_user(
    client: TestClient, admin_client: TestClient
) -> None:
    greg = _signed_up(client, "greg_114")
    p9102_id = _upload_completed_photo(greg, "Mountain hike", "photo-114-greg.jpg")

    quinn = _signed_up(TestClient(app), "quinn_114")

    profile_response = quinn.get("/users/greg_114")
    assert profile_response.status_code == 200, profile_response.text
    greg_id = profile_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{greg_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    ids = _explore_ids(quinn)

    assert p9102_id not in ids, f"expected banned owner's photo {p9102_id} to be absent, got {ids}"


def test_tc115_explore_excludes_a_photo_the_owner_deleted(client: TestClient) -> None:
    jorge = _signed_up(client, "jorge_115")
    p9104_id = _upload_completed_photo(jorge, "Street art", "photo-115-jorge.jpg")

    quinn = _signed_up(TestClient(app), "quinn_115")

    before_ids = _explore_ids(quinn)
    assert p9104_id in before_ids, (
        f"expected {p9104_id} to be visible before deletion, got {before_ids}"
    )

    delete_response = jorge.delete(f"/photos/{p9104_id}")
    assert delete_response.status_code == 200, delete_response.text
    assert delete_response.json()["id"] == p9104_id

    after_ids = _explore_ids(quinn)
    assert p9104_id not in after_ids, (
        f"expected deleted photo {p9104_id} to be absent, got {after_ids}"
    )


def test_tc117_opening_a_photo_returns_its_full_size_image_with_caption_likes_and_comments(
    client: TestClient,
) -> None:
    kara = _signed_up(client, "kara_117")
    p9201_id = _upload_completed_photo(kara, "Autumn colours", "photo-117-kara.jpg")

    leo = _signed_up(TestClient(app), "leo_117")
    mia = _signed_up(TestClient(app), "mia_117")
    nico = _signed_up(TestClient(app), "nico_117")

    for liker in (leo, mia, nico):
        like_response = liker.post(f"/photos/{p9201_id}/like")
        assert like_response.status_code == 200, like_response.text
        assert like_response.json()["liked"] is True

    leo_comment = leo.post(f"/photos/{p9201_id}/comments", json={"text": "Beautiful shot"})
    assert leo_comment.status_code == 201, leo_comment.text

    mia_comment = mia.post(f"/photos/{p9201_id}/comments", json={"text": "Love the colours"})
    assert mia_comment.status_code == 201, mia_comment.text

    response = kara.get(f"/photos/{p9201_id}")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == p9201_id
    assert body["photoUrl"]
    assert body["caption"] == "Autumn colours"
    assert body["likesCount"] == 3
    assert body["commentsCount"] == 2
    comment_texts = [(c["authorUsername"], c["text"]) for c in body["comments"]]
    assert ("leo_117", "Beautiful shot") in comment_texts, body["comments"]
    assert len(body["comments"]) == 2
