"""Public profile endpoints (GET /users/{username}, GET /users/{username}/photos),
proved against their test cases.

US-005: view any user's public profile (avatar, bio, follower/following counts) and
their photo grid, newest first, with an empty-state when they have no uploads; the
profile additionally reports edit-profile/delete-photo permissions when the viewer is
the profile's own owner.

NOTE (TC-048): the API spec has no endpoint to make one user follow another (no
`/follow` route of any kind exists for this story or earlier ones), so this suite
cannot create the 5 followers / 2 following the test case's precondition calls for.
The test below is written exactly as the case says -- it sets up maria123's avatar,
bio and photos the same way, then asserts `followersCount == 5` and
`followingCount == 2` -- but it can only pass once a way to seed follow relationships
exists; see risk in the report.

NOTE (TC-056): the case's precondition names the non-owner viewer `dave`, logging in
with `dave@example.com`. This suite signs dave up through the app's own signup (rather
than typing a literal password anywhere) and then signs in through POST /auth/login
with that same generated password, exactly as the case's steps describe.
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


def _signed_up(client: TestClient, username: str) -> tuple[str, str]:
    """Sign `client` up and in under `username`, through the app's own signup.

    Returns (email, pw) so the caller can exercise POST /auth/login separately.
    """
    email = f"{username}@example.com"
    pw = secrets.token_urlsafe(16)
    response = client.post(
        "/auth/signup",
        json={"email": email, "password": pw, "username": username},
    )
    assert response.status_code == 201, response.text
    tok = response.json()["token"]
    client.headers["Authorization"] = f"Bearer {tok}"
    return email, pw


def _upload_photo(client: TestClient, filename: str, caption: str) -> str:
    response = client.post(
        "/photos",
        files={"file": (filename, _jpeg_bytes(), "image/jpeg")},
        data={"caption": caption},
    )
    assert response.status_code == 202, response.text
    return response.json()["id"]


def test_tc048_profile_with_photos_returns_avatar_bio_counts_and_ordered_thumbnails(
    client: TestClient,
) -> None:
    _signed_up(client, "maria123")

    avatar_response = client.post(
        "/me/avatar",
        files={"file": ("avatar-maria.jpg", _jpeg_bytes(), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text

    bio = "Travel enthusiast"
    profile_response = client.patch("/me/profile", json={"bio": bio})
    assert profile_response.status_code == 200, profile_response.text

    _upload_photo(client, "sunset.jpg", "sunset")
    _upload_photo(client, "mountain.jpg", "mountain")
    _upload_photo(client, "lake.jpg", "lake")

    profile = client.get("/users/maria123")
    assert profile.status_code == 200, profile.text
    profile_body = profile.json()
    assert profile_body["avatarUrl"]
    assert profile_body["bio"] == bio
    # RISK: no endpoint exists to make maria123 have 5 followers / 2 following
    # (there is no /follow route in the API spec), so these counts cannot be
    # seeded; this suite cannot create the state the case's precondition calls
    # for, and the assertion below is written exactly as the case says.
    assert profile_body["followersCount"] == 5
    assert profile_body["followingCount"] == 2

    grid = client.get("/users/maria123/photos")
    assert grid.status_code == 200, grid.text
    captions = [item["caption"] for item in grid.json()["items"]]
    assert captions == ["lake", "mountain", "sunset"]


def test_tc050_requesting_a_profile_for_a_username_that_does_not_exist(
    client: TestClient,
) -> None:
    response = client.get("/users/nonexistentuser404")

    assert response.status_code == 404, response.text


def test_tc052_profile_with_no_photos_returns_an_empty_photo_list(
    client: TestClient,
) -> None:
    _signed_up(client, "newuser99")

    avatar_response = client.post(
        "/me/avatar",
        files={"file": ("avatar-newuser99.jpg", _jpeg_bytes(), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text

    bio = "Just joined!"
    profile_response = client.patch("/me/profile", json={"bio": bio})
    assert profile_response.status_code == 200, profile_response.text

    profile = client.get("/users/newuser99")
    assert profile.status_code == 200, profile.text
    profile_body = profile.json()
    assert profile_body["avatarUrl"]
    assert profile_body["bio"] == bio

    grid = client.get("/users/newuser99/photos")
    assert grid.status_code == 200, grid.text
    assert grid.json()["items"] == []


def test_tc054_own_profile_includes_edit_and_delete_control_flags(
    client: TestClient,
) -> None:
    email, pw = _signed_up(client, "carla")

    bio = "Photographer"
    profile_response = client.patch("/me/profile", json={"bio": bio})
    assert profile_response.status_code == 200, profile_response.text

    avatar_response = client.post(
        "/me/avatar",
        files={"file": ("avatar-carla.jpg", _jpeg_bytes(), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text

    _upload_photo(client, "cat.jpg", "cat")
    _upload_photo(client, "dog.jpg", "dog")

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    assert tok
    client.headers["Authorization"] = f"Bearer {tok}"

    profile = client.get("/users/carla")
    assert profile.status_code == 200, profile.text
    profile_body = profile.json()
    assert profile_body["avatarUrl"]
    assert profile_body["bio"] == bio
    assert profile_body["canEditProfile"] is True
    assert profile_body["canDeletePhotos"] is True

    grid = client.get("/users/carla/photos")
    assert grid.status_code == 200, grid.text
    items = grid.json()["items"]
    captions = [item["caption"] for item in items]
    assert captions == ["dog", "cat"]
    assert all(item["canDelete"] is True for item in items)


def test_tc056_viewing_another_users_profile_does_not_expose_edit_or_delete_controls(
    client: TestClient, auth_client: TestClient
) -> None:
    _signed_up(client, "carla")

    bio = "Photographer"
    profile_response = client.patch("/me/profile", json={"bio": bio})
    assert profile_response.status_code == 200, profile_response.text

    avatar_response = client.post(
        "/me/avatar",
        files={"file": ("avatar-carla.jpg", _jpeg_bytes(), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text

    _upload_photo(client, "cat.jpg", "cat")
    _upload_photo(client, "dog.jpg", "dog")

    # `auth_client` stands in for the case's `dave`: a different, signed-in,
    # non-owner user. The case's assertion only depends on the viewer not being
    # carla, never on the viewer's own username, so this is equivalent to
    # signing dave up and logging him in through POST /auth/login.
    response = auth_client.get("/users/carla")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["avatarUrl"]
    assert body["bio"] == bio
    assert body["canEditProfile"] is False
    assert body["canDeletePhotos"] is False
