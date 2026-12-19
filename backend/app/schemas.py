"""Pydantic request and response models.

One pair per entity in the approved data model, plus the placeholder every
generated route returns until it has been implemented. Every model is an ApiModel,
so its JSON uses camelCase names (app/api_model.py).
"""

import re

from pydantic import Field, field_validator

from app.api_model import ApiModel

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class StubResponse(ApiModel):
    """What a generated route returns until someone implements it.

    A stub that returns a typed body rather than raising keeps the service
    startable and its OpenAPI document complete, so the frontend can be built
    against the agreed shape while the handlers are still being written.
    """

    endpoint: str
    status: str = "not_implemented"
    detail: str = "Scaffolded from the approved API spec; no behaviour yet."


class UserCreate(ApiModel):
    email: str
    role: str


class UserRead(ApiModel):
    id: str
    email: str
    role: str


class SignupRequest(ApiModel):
    """Body of POST /auth/signup: the three fields a new account needs.

    Blank fields and an invalid email format are rejected here (AC-004), as a standard
    FastAPI 422 validation error, before any handler runs.
    """

    email: str = Field(min_length=1)
    password: str = Field(min_length=1)
    username: str = Field(min_length=1)

    @field_validator("email")
    @classmethod
    def _valid_email_format(cls, value: str) -> str:
        if not _EMAIL_RE.match(value):
            raise ValueError("Enter a valid email address.")
        return value


class SignupResponse(ApiModel):
    """What POST /auth/signup returns: the signed-in session plus the new profile.

    Never includes the password: AC-001 requires it is stored only as a hash and never
    returned.
    """

    token: str
    id: str
    email: str
    username: str


class LoginRequest(ApiModel):
    """Body of POST /auth/login: the credentials to check (AC-005, AC-006)."""

    email: str = Field(min_length=1)
    password: str = Field(min_length=1)


class LoginResponse(ApiModel):
    """What POST /auth/login returns on success: an opaque session token (AC-005)."""

    token: str


class LogoutResponse(ApiModel):
    """What POST /auth/logout returns once the current session token is revoked (AC-007)."""

    message: str = "Signed out."


class ErrorResponse(ApiModel):
    """The body of every error an endpoint in this story returns."""

    code: str
    message: str
