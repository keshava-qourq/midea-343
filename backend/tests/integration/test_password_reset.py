"""Password-reset endpoints (POST /auth/password-reset/request,
POST /auth/password-reset/confirm), proved against their test cases.

US-003: reset password via email. No endpoint hands a reset token back directly (it only
ever reaches the user inside the email), so each test that needs one here intercepts the
outgoing mail at the SendGrid SDK boundary -- `SendGridAPIClient.send`, the library call
`sendgrid>=6.11` (backend/requirements.txt) wraps, not any code of ours -- and recovers the
single-use link's token from it, the way the user's browser would.
"""

import re
from dataclasses import dataclass, field
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sendgrid import SendGridAPIClient
from sqlalchemy.orm import Session

import app.auth as auth_module
from app.auth import USER_ROLE, ensure_user, find_user

_TOKEN_RE = re.compile(r"token=([A-Za-z0-9\-_.]+)")


@dataclass
class _Outbox:
    """Every email `SendGridAPIClient.send` would have dispatched, captured instead."""

    messages: list = field(default_factory=list)


class _FakeSendGridResponse:
    status_code = 202
    body = b""
    headers: dict = {}


def _intercept_sendgrid(monkeypatch: pytest.MonkeyPatch) -> _Outbox:
    """Replaces the SendGrid SDK's network call with one that only records the mail, so
    no test here talks to the real transactional email provider."""
    outbox = _Outbox()

    def _fake_send(self: SendGridAPIClient, message: object) -> _FakeSendGridResponse:
        outbox.messages.append(message)
        return _FakeSendGridResponse()

    monkeypatch.setattr(SendGridAPIClient, "send", _fake_send)
    return outbox


def _recipient(message: object) -> str:
    payload = message.get()  # type: ignore[attr-defined]
    return payload["personalizations"][0]["to"][0]["email"]


def _token_from(message: object) -> str:
    payload = message.get()  # type: ignore[attr-defined]
    text = str(payload)
    found = _TOKEN_RE.search(text)
    assert found, f"no reset token found in the sent email: {text}"
    return found.group(1)


# US-003: reset password via email (TC-023, TC-025, TC-027, TC-029, TC-031, TC-032).


def test_tc023_reset_request_for_registered_email_sends_reset_email(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    email = "alice@example.com"
    pw = "OldAlicePass1!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)
    outbox = _intercept_sendgrid(monkeypatch)

    response = client.post("/auth/password-reset/request", json={"email": email})

    assert response.status_code == 200, response.text
    assert response.json()["message"]

    assert len(outbox.messages) == 1
    sent = outbox.messages[0]
    assert _recipient(sent) == email
    token = _token_from(sent)
    assert token


def test_tc025_reset_request_for_unregistered_email_gives_same_confirmation_and_sends_no_email(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    registered_email = "iris@example.com"
    pw = "IrisPass123!"
    ensure_user(db_session, email=registered_email, password=pw, role=USER_ROLE)
    outbox = _intercept_sendgrid(monkeypatch)

    registered_response = client.post(
        "/auth/password-reset/request", json={"email": registered_email}
    )
    unregistered_response = client.post(
        "/auth/password-reset/request", json={"email": "unknown@example.com"}
    )

    assert registered_response.status_code == 200, registered_response.text
    assert unregistered_response.status_code == 200, unregistered_response.text
    assert registered_response.json() == unregistered_response.json()

    # Only the registered email's request produced any mail (AC-010, NFR-004).
    assert len(outbox.messages) == 1
    assert _recipient(outbox.messages[0]) == registered_email


def test_tc027_valid_reset_token_sets_new_password_stored_as_hash_and_allows_login(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    email = "mia@example.com"
    old_pw = "OldPass123!"
    new_pw = "NewPass456!"
    ensure_user(db_session, email=email, password=old_pw, role=USER_ROLE)
    outbox = _intercept_sendgrid(monkeypatch)

    request_response = client.post("/auth/password-reset/request", json={"email": email})
    assert request_response.status_code == 200, request_response.text
    token = _token_from(outbox.messages[0])

    confirm_response = client.post(
        "/auth/password-reset/confirm",
        json={"token": token, "newPassword": new_pw},
    )

    assert confirm_response.status_code == 200, confirm_response.text
    # The new password must never appear anywhere in the response (NFR-002).
    assert new_pw not in confirm_response.text

    db_session.expire_all()
    user = find_user(db_session, email)
    assert user is not None
    assert user.password_hash != new_pw
    assert new_pw not in user.password_hash

    login_response = client.post("/auth/login", json={"email": email, "password": new_pw})
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]

    old_login_response = client.post("/auth/login", json={"email": email, "password": old_pw})
    assert old_login_response.status_code == 401, old_login_response.text

    # The token can no longer be used once it has reset the password.
    reuse_response = client.post(
        "/auth/password-reset/confirm",
        json={"token": token, "newPassword": "AnotherPass789!"},
    )
    assert reuse_response.status_code == 400, reuse_response.text


def test_tc029_reset_confirm_rejects_invalid_new_password_and_leaves_account_unchanged(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    email = "ethan@example.com"
    old_pw = "OldPass777!"
    ensure_user(db_session, email=email, password=old_pw, role=USER_ROLE)
    outbox = _intercept_sendgrid(monkeypatch)

    request_response = client.post("/auth/password-reset/request", json={"email": email})
    assert request_response.status_code == 200, request_response.text
    token = _token_from(outbox.messages[0])

    confirm_response = client.post(
        "/auth/password-reset/confirm",
        json={"token": token, "newPassword": "ab"},
    )

    assert confirm_response.status_code == 422, confirm_response.text

    login_response = client.post("/auth/login", json={"email": email, "password": old_pw})
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc031_expired_reset_token_is_rejected(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    email = "noah@example.com"
    pw = "NoahPass321!"
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)
    outbox = _intercept_sendgrid(monkeypatch)

    # Issue a token that is already past the reset link's lifetime, rather than waiting
    # out the real lifetime, the way the kit's own session-expiry test does (TC-011).
    monkeypatch.setattr(auth_module, "RESET_TOKEN_LIFETIME", timedelta(seconds=-1), raising=False)
    request_response = client.post("/auth/password-reset/request", json={"email": email})
    assert request_response.status_code == 200, request_response.text
    token = _token_from(outbox.messages[0])
    monkeypatch.undo()

    confirm_response = client.post(
        "/auth/password-reset/confirm",
        json={"token": token, "newPassword": "NewPass999!"},
    )

    assert confirm_response.status_code == 400, confirm_response.text

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text


def test_tc032_already_used_reset_token_is_rejected_on_reuse(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    email = "mia@example.com"
    old_pw = "OldPass123!"
    new_pw = "NewPass456!"
    ensure_user(db_session, email=email, password=old_pw, role=USER_ROLE)
    outbox = _intercept_sendgrid(monkeypatch)

    request_response = client.post("/auth/password-reset/request", json={"email": email})
    assert request_response.status_code == 200, request_response.text
    token = _token_from(outbox.messages[0])

    first_confirm_response = client.post(
        "/auth/password-reset/confirm",
        json={"token": token, "newPassword": new_pw},
    )
    assert first_confirm_response.status_code == 200, first_confirm_response.text

    reuse_response = client.post(
        "/auth/password-reset/confirm",
        json={"token": token, "newPassword": "AnotherPass789!"},
    )

    assert reuse_response.status_code == 400, reuse_response.text

    login_response = client.post("/auth/login", json={"email": email, "password": new_pw})
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]
