"""Profile endpoints (GET /users/{username}, GET /users/{username}/photos), proved
against their test cases.

US-005: view any user's public profile (avatar, bio, follower/following counts) and
their photo grid, newest first, with an empty-state when they have no uploads; the
profile additionally reports edit-profile/delete-photo permissions when the viewer is
the profile's own owner.

NOTE (TC-059): the API spec has no endpoint to make one user follow another (no
`/follow` route of any kind exists for this story or earlier ones), so this suite
cannot create the 10 followers / 5 following the test case's precondition calls for.
The test below is written exactly as the case says -- it sets up alice_wonder's avatar,
bio and photos the same way, then asserts `followersCount == 10` and
`followingCount == 5` -- but it can only pass once a way to seed follow relationships
exists; see risk in the report.

NOTE (TC-066): the case's precondition names the non-owner viewer `maria_viewer`, but
the test kit's fixtures only offer `auth_client`, signed in as a new, randomly named
normal user. `auth_client` stands in for that different, non-owner viewer here: the
case's assertion only depends on the viewer not being alice_wonder, never on the
viewer's own username.
"""

from __future__ import annotations

import io
import secrets

from fastapi.testclient import TestClient
from PIL import Image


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


def _upload_photo(client: TestClient, filename: str, caption: str) -> str:
    response = client.post(
        "/photos",
        files={"file": (filename, _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )
    assert response.status_code == 202, response.text
    return response.json()["id"]


def test_tc059_get_public_profile_data_for_a_user_with_photos(client: TestClient) -> None:
    alice = _signed_up(client, "alice_wonder")
    bio = "Nature photographer based in Lisbon"

    avatar_response = alice.post(
        "/me/avatar",
        files={"file": ("avatar-alice.jpg", _jpeg_bytes(), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text

    profile_response = alice.patch("/me/profile", json={"bio": bio})
    assert profile_response.status_code == 200, profile_response.text

    for index in range(3):
        _upload_photo(alice, f"photo-{index}.jpg", f"photo {index}")

    response = alice.get("/users/alice_wonder")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["avatarUrl"]
    assert body["bio"] == bio
    assert body["followersCount"] == 10
    assert body["followingCount"] == 5


def test_tc060_photo_grid_is_returned_newest_first(client: TestClient) -> None:
    alice = _signed_up(client, "alice_wonder")

    _upload_photo(alice, "photo-101.jpg", "photo-101")
    _upload_photo(alice, "photo-102.jpg", "photo-102")
    _upload_photo(alice, "photo-103.jpg", "photo-103")

    response = alice.get("/users/alice_wonder/photos")

    assert response.status_code == 200, response.text
    body = response.json()
    captions = [item["caption"] for item in body["items"]]
    assert captions[:3] == ["photo-103", "photo-102", "photo-101"]


def test_tc061_profile_lookup_fails_for_a_username_that_does_not_exist(
    client: TestClient,
) -> None:
    response = client.get("/users/ghost_user404")

    assert response.status_code == 404, response.text


def test_tc063_photo_list_is_empty_for_a_user_with_no_uploads(client: TestClient) -> None:
    _signed_up(client, "bob_empty")

    response = client.get("/users/bob_empty/photos")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["items"] == []


def test_tc065_owner_viewing_own_profile_receives_edit_and_delete_permission_flags(
    client: TestClient,
) -> None:
    alice = _signed_up(client, "alice_wonder")
    for index in range(3):
        _upload_photo(alice, f"photo-{index}.jpg", f"photo {index}")

    response = alice.get("/users/alice_wonder")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["canEditProfile"] is True
    assert body["canDeletePhotos"] is True


def test_tc066_non_owner_viewing_a_profile_does_not_receive_edit_or_delete_permission_flags(
    client: TestClient, auth_client: TestClient
) -> None:
    alice = _signed_up(client, "alice_wonder")
    for index in range(3):
        _upload_photo(alice, f"photo-{index}.jpg", f"photo {index}")

    response = auth_client.get("/users/alice_wonder")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["canEditProfile"] is False
    assert body["canDeletePhotos"] is False
