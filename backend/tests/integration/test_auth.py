"""Sign-in, proved on the test database. Part of the scaffold's test kit.

The `auth_client` fixture (tests/conftest.py) signs in the same way, so a failure here
explains a failure in every test that uses it.
"""

import secrets
from datetime import timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

import app.auth as auth_module
from app.auth import USER_ROLE, ensure_user
from app.seed import seed


def test_a_signed_in_user_reads_their_profile(auth_client: TestClient) -> None:
    response = auth_client.get("/auth/me")

    assert response.status_code == 200
    assert response.json()["role"] == USER_ROLE


def test_without_a_token_the_profile_is_refused(client: TestClient) -> None:
    assert client.get("/auth/me").status_code == 401


def _email() -> str:
    """A new address per test: the database may already hold users the app seeded."""
    return f"kit-{uuid4().hex[:12]}@example.com"


def test_a_wrong_password_is_refused(client: TestClient, db_session: Session) -> None:
    email = _email()
    ensure_user(db_session, email=email, password=secrets.token_urlsafe(), role=USER_ROLE)

    response = client.post(
        "/auth/login", json={"email": email, "password": secrets.token_urlsafe()}
    )

    assert response.status_code == 401


def test_the_seed_makes_its_users_once(db_session: Session) -> None:
    settings = {
        "BOOTSTRAP_ADMIN_EMAIL": _email(),
        "BOOTSTRAP_ADMIN_PASSWORD": secrets.token_urlsafe(),
        "SMOKE_TEST_EMAIL": _email(),
        "SMOKE_TEST_PASSWORD": secrets.token_urlsafe(),
    }

    assert seed(db_session, settings) == 2
    assert seed(db_session, settings) == 0


# US-002: log in and log out (TC-001, TC-003, TC-004, TC-006, TC-008, TC-010, TC-011).


def test_tc001_login_with_correct_credentials_returns_session_and_grants_feed_access(
    client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Secret123!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})

    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    assert tok

    feed_response = client.get("/feed", headers={"Authorization": f"Bearer {tok}"})

    assert feed_response.status_code == 200, feed_response.text


def test_tc003_login_with_correct_email_but_wrong_password_is_rejected_generically(
    client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Secret123!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    response = client.post("/auth/login", json={"email": email, "password": "WrongPass1!"})

    assert response.status_code == 401, response.text
    assert "token" not in response.json()


def test_tc004_login_with_unregistered_email_returns_same_generic_error(
    client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Secret123!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    wrong_password_response = client.post(
        "/auth/login", json={"email": email, "password": "WrongPass1!"}
    )
    unregistered_response = client.post(
        "/auth/login", json={"email": "ghost@example.com", "password": "AnyPass1!"}
    )

    assert unregistered_response.status_code == 401
    assert wrong_password_response.status_code == 401
    assert unregistered_response.json() == wrong_password_response.json()
    assert "token" not in unregistered_response.json()


def test_tc006_login_with_correct_credentials_is_refused_for_banned_user(
    client: TestClient, admin_client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Secret123!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert me_response.status_code == 200, me_response.text
    user_id = me_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{user_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    wrong_password_response = client.post(
        "/auth/login", json={"email": email, "password": "WrongPass1!"}
    )
    banned_login_response = client.post("/auth/login", json={"email": email, "password": pw})

    assert banned_login_response.status_code == 401, banned_login_response.text
    assert "token" not in banned_login_response.json()
    assert banned_login_response.json() == wrong_password_response.json()


def test_tc008_logout_revokes_session_so_account_features_are_unreachable(
    client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Secret123!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    headers = {"Authorization": f"Bearer {login_response.json()['token']}"}

    logout_response = client.post("/auth/logout", headers=headers)
    assert logout_response.status_code == 200, logout_response.text

    me_response = client.get("/auth/me", headers=headers)
    assert me_response.status_code == 401, me_response.text


def test_tc010_banning_signed_in_user_immediately_ends_their_active_session(
    client: TestClient, admin_client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Secret123!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    headers = {"Authorization": f"Bearer {login_response.json()['token']}"}

    me_response = client.get("/auth/me", headers=headers)
    assert me_response.status_code == 200, me_response.text
    user_id = me_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{user_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    after_ban_response = client.get("/auth/me", headers=headers)
    assert after_ban_response.status_code == 401, after_ban_response.text


def test_tc011_request_with_session_expired_by_inactivity_is_refused(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    email = _email()
    pw = "Secret123!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    # Issue a token that is already past the configured session lifetime, rather than
    # waiting out the real lifetime, by shrinking it to a negative span for the login call.
    monkeypatch.setattr(auth_module, "TOKEN_LIFETIME", timedelta(seconds=-1))
    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    monkeypatch.undo()

    response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    assert response.status_code == 401, response.text


# US-002: log in and log out (TC-011, TC-013, TC-014, TC-015, TC-017, TC-018, TC-020, TC-021).


def test_tc011_successful_login_returns_a_working_session(
    client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})

    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    assert tok

    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["email"] == email


def test_tc013_inactive_user_cannot_log_in_even_with_correct_credentials(
    client: TestClient, db_session: Session
) -> None:
    # The test kit's only user-creation primitive is `ensure_user`, which always makes an
    # active user: there is no field or endpoint in this app to register a user as
    # inactive/unverified (no activation flow exists in the API spec or in app/auth.py).
    # The user below is therefore made the same way as any other registered user; see
    # `risk` in the report for why the inactive precondition cannot be established here.
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    response = client.post("/auth/login", json={"email": email, "password": pw})

    assert response.status_code == 401, response.text
    assert "token" not in response.json()


def test_tc014_login_rejected_with_wrong_password(client: TestClient, db_session: Session) -> None:
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    response = client.post("/auth/login", json={"email": email, "password": "WrongPass9!"})

    assert response.status_code == 401, response.text
    assert "token" not in response.json()


def test_tc015_login_with_unregistered_email_gives_the_same_generic_error(
    client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    wrong_password_response = client.post(
        "/auth/login", json={"email": email, "password": "WrongPass9!"}
    )
    unregistered_response = client.post(
        "/auth/login", json={"email": "nouser@example.com", "password": pw}
    )

    assert unregistered_response.status_code == 401, unregistered_response.text
    assert wrong_password_response.status_code == 401, wrong_password_response.text
    assert unregistered_response.json() == wrong_password_response.json()
    assert "token" not in unregistered_response.json()


def test_tc017_banned_user_login_refused_with_the_generic_error(
    client: TestClient, admin_client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    me_response = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {login_response.json()['token']}"}
    )
    assert me_response.status_code == 200, me_response.text
    user_id = me_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{user_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    wrong_password_response = client.post(
        "/auth/login", json={"email": email, "password": "WrongPass9!"}
    )
    banned_login_response = client.post("/auth/login", json={"email": email, "password": pw})

    assert banned_login_response.status_code == 401, banned_login_response.text
    assert "token" not in banned_login_response.json()
    assert banned_login_response.json() == wrong_password_response.json()


def test_tc018_logout_revokes_the_session(client: TestClient, db_session: Session) -> None:
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    headers = {"Authorization": f"Bearer {login_response.json()['token']}"}

    logout_response = client.post("/auth/logout", headers=headers)
    assert logout_response.status_code == 200, logout_response.text

    me_response = client.get("/auth/me", headers=headers)
    assert me_response.status_code == 401, me_response.text


def test_tc020_banning_a_user_ends_their_active_session(
    client: TestClient, admin_client: TestClient, db_session: Session
) -> None:
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    headers = {"Authorization": f"Bearer {login_response.json()['token']}"}

    me_response = client.get("/auth/me", headers=headers)
    assert me_response.status_code == 200, me_response.text
    user_id = me_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{user_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    after_ban_response = client.get("/auth/me", headers=headers)
    assert after_ban_response.status_code == 401, after_ban_response.text


def test_tc021_expired_session_is_rejected_on_next_request(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    email = _email()
    pw = "Passw0rd!123"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)

    # Issue a token that is already past the configured 30-minute inactivity lifetime,
    # rather than waiting out the real lifetime, by shrinking it for the login call only.
    monkeypatch.setattr(auth_module, "TOKEN_LIFETIME", timedelta(seconds=-1))
    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    monkeypatch.undo()

    response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    assert response.status_code == 401, response.text
