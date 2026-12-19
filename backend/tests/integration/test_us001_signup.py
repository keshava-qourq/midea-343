"""Signup endpoint (POST /auth/signup), proved against its test cases.

US-001: sign up with email, password, and unique username.
"""

from fastapi.testclient import TestClient


def test_tc013_signup_with_valid_email_password_and_unique_username(client: TestClient) -> None:
    email = "nora.new@example.com"
    username = "nora_newuser"
    pw = "Nor4-Secure-Passw0rd!"

    response = client.post(
        "/auth/signup",
        json={"email": email, "password": pw, "username": username},
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["email"] == email
    assert body["username"] == username
    assert body["token"]
    # The password must never appear anywhere in the response (NFR-002).
    assert pw not in response.text

    tok = body["token"]
    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    assert me_response.status_code == 200, me_response.text
    me_body = me_response.json()
    assert me_body["email"] == email
    assert pw not in me_response.text


def test_tc015_reject_signup_when_username_already_taken(client: TestClient) -> None:
    existing_email = "mia@example.com"
    username = "mia_photos"
    first_pw = "Mia-Original-Passw0rd!"

    setup_response = client.post(
        "/auth/signup",
        json={"email": existing_email, "password": first_pw, "username": username},
    )
    assert setup_response.status_code == 201, setup_response.text

    new_email = "new.user1@example.com"
    second_pw = "Second-Attempt-Passw0rd!"

    response = client.post(
        "/auth/signup",
        json={"email": new_email, "password": second_pw, "username": username},
    )

    assert response.status_code == 409, response.text
    body = response.json()
    assert "username" in body["message"].lower()
    assert "taken" in body["message"].lower() or "use" in body["message"].lower()


def test_tc017_reject_signup_when_email_already_registered(client: TestClient) -> None:
    email = "taken@example.com"
    first_username = "taken_user"
    first_pw = "Taken-Original-Passw0rd!"

    setup_response = client.post(
        "/auth/signup",
        json={"email": email, "password": first_pw, "username": first_username},
    )
    assert setup_response.status_code == 201, setup_response.text

    new_username = "brand_new_user"
    second_pw = "Second-Attempt-Passw0rd!"

    response = client.post(
        "/auth/signup",
        json={"email": email, "password": second_pw, "username": new_username},
    )

    assert response.status_code == 409, response.text
    body = response.json()
    assert "email" in body["message"].lower()
    assert "use" in body["message"].lower()


def test_tc019_reject_signup_when_username_is_blank(client: TestClient) -> None:
    response = client.post(
        "/auth/signup",
        json={
            "email": "blank.test@example.com",
            "password": "Blank-Field-Passw0rd!",
            "username": "",
        },
    )

    assert response.status_code == 422, response.text
    body = response.json()
    locations = [".".join(str(part) for part in error["loc"]) for error in body["detail"]]
    assert any("username" in loc for loc in locations)


def test_tc020_reject_signup_when_email_format_is_invalid(client: TestClient) -> None:
    response = client.post(
        "/auth/signup",
        json={
            "email": "not-an-email",
            "password": "Invalid-Email-Passw0rd!",
            "username": "invalid_email_user",
        },
    )

    assert response.status_code == 422, response.text
    body = response.json()
    locations = [".".join(str(part) for part in error["loc"]) for error in body["detail"]]
    assert any("email" in loc for loc in locations)
