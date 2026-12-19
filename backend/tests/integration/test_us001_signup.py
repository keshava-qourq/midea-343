"""Signup endpoint (POST /auth/signup), proved against its test cases.

US-001: sign up with email, password, and unique username.
"""

import secrets

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth import find_user, find_user_by_username


def test_tc001_signup_with_valid_email_password_and_unique_username(
    client: TestClient, db_session: Session
) -> None:
    email = "new.signup2026@example.com"
    username = "newsignup2026"
    pw = "Str0ngP@ss1!"

    signup_response = client.post(
        "/auth/signup",
        json={"email": email, "password": pw, "username": username},
    )

    assert signup_response.status_code == 201, signup_response.text
    body = signup_response.json()
    assert body["token"]
    tok = body["token"]

    me_response = client.get("/me", headers={"Authorization": f"Bearer {tok}"})

    assert me_response.status_code == 200, me_response.text
    me_body = me_response.json()
    assert me_body["username"] == username

    stored = find_user(db_session, email)
    assert stored is not None
    assert stored.password_hash != pw
    assert pw not in stored.password_hash


def test_tc003_signup_rejected_when_username_already_taken(
    client: TestClient, db_session: Session
) -> None:
    taken_username = "taken_user99"
    setup_response = client.post(
        "/auth/signup",
        json={
            "email": "original.owner2026@example.com",
            "password": secrets.token_urlsafe(16),
            "username": taken_username,
        },
    )
    assert setup_response.status_code == 201, setup_response.text

    new_email = "brandnew2026@example.com"

    response = client.post(
        "/auth/signup",
        json={
            "email": new_email,
            "password": secrets.token_urlsafe(16),
            "username": taken_username,
        },
    )

    assert response.status_code == 409, response.text
    body = response.json()
    assert "username" in body["message"].lower()
    assert "taken" in body["message"].lower() or "use" in body["message"].lower()
    assert find_user(db_session, new_email) is None


def test_tc005_signup_rejected_when_email_already_registered(
    client: TestClient, db_session: Session
) -> None:
    existing_email = "already.registered@example.com"
    setup_response = client.post(
        "/auth/signup",
        json={
            "email": existing_email,
            "password": secrets.token_urlsafe(16),
            "username": "original_email_owner2026",
        },
    )
    assert setup_response.status_code == 201, setup_response.text

    new_username = "freshuser2026"

    response = client.post(
        "/auth/signup",
        json={
            "email": existing_email,
            "password": secrets.token_urlsafe(16),
            "username": new_username,
        },
    )

    assert response.status_code == 409, response.text
    body = response.json()
    assert "email" in body["message"].lower()
    assert "use" in body["message"].lower()
    assert find_user_by_username(db_session, new_username) is None


def test_tc007_signup_rejected_when_username_is_blank(
    client: TestClient, db_session: Session
) -> None:
    email = "blankfield2026@example.com"

    response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": secrets.token_urlsafe(16),
            "username": "",
        },
    )

    assert response.status_code == 422, response.text
    body = response.json()
    locations = [".".join(str(part) for part in error["loc"]) for error in body["detail"]]
    assert any("username" in loc for loc in locations)
    assert find_user(db_session, email) is None


def test_tc008_signup_rejected_when_email_format_is_invalid(
    client: TestClient, db_session: Session
) -> None:
    username = "invalidemailuser2026"

    response = client.post(
        "/auth/signup",
        json={
            "email": "not-an-email",
            "password": secrets.token_urlsafe(16),
            "username": username,
        },
    )

    assert response.status_code == 422, response.text
    body = response.json()
    locations = [".".join(str(part) for part in error["loc"]) for error in body["detail"]]
    assert any("email" in loc for loc in locations)
    assert find_user_by_username(db_session, username) is None
