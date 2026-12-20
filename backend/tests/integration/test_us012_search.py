"""User search endpoint (GET /search/users), proved against its test cases.

US-012: search for users by username or display name (AC-037); a term matching no
user shows a no-results message (AC-038).
"""

from __future__ import annotations

import secrets

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.main import app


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


def _set_display_name(db_session: Session, username: str, name: str) -> None:
    """Give `username` a display name distinct from their username.

    The API spec offers no endpoint that sets a user's display name (signup takes
    only email/password/username, and PATCH /me/profile only takes a bio), so this
    writes it straight onto the users row for the test's precondition.
    """
    db_session.execute(
        text("UPDATE users SET display_name = :name WHERE username = :username"),
        {"name": name, "username": username},
    )
    db_session.flush()


def test_tc105_search_matches_users_by_username(
    client: TestClient, auth_client: TestClient, db_session: Session
) -> None:
    _signed_up(client, "alice")
    _signed_up(TestClient(app), "bob123")

    response = auth_client.get("/search/users", params={"q": "alice"})

    assert response.status_code == 200, response.text
    body = response.json()
    usernames = [item["username"] for item in body["items"]]
    assert "alice" in usernames
    assert "bob123" not in usernames
    alice_result = next(item for item in body["items"] if item["username"] == "alice")
    assert "avatarUrl" in alice_result


def test_tc107_search_matches_users_by_display_name(
    client: TestClient, auth_client: TestClient, db_session: Session
) -> None:
    _signed_up(client, "bob123")
    _set_display_name(db_session, "bob123", "Bob Smith")
    db_session.commit()

    response = auth_client.get("/search/users", params={"q": "Smith"})

    assert response.status_code == 200, response.text
    body = response.json()
    usernames = [item["username"] for item in body["items"]]
    assert "bob123" in usernames
    bob_result = next(item for item in body["items"] if item["username"] == "bob123")
    assert "avatarUrl" in bob_result


def test_tc108_unauthenticated_search_request_is_rejected(client: TestClient) -> None:
    _signed_up(TestClient(app), "alice")

    response = client.get("/search/users", params={"q": "alice"})

    assert response.status_code == 401, response.text


def test_tc109_search_with_no_matches_returns_empty_result(
    client: TestClient, auth_client: TestClient
) -> None:
    _signed_up(client, "alice")
    _signed_up(TestClient(app), "bob123")

    response = auth_client.get("/search/users", params={"q": "zzqqnomatch"})

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["items"] == []
