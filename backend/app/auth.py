"""Sign-in: an email and a password in, an opaque session token out.

Part of the scaffold's test kit (password hashing, user lookup, the `current_user`
dependency) and, as of US-002, the session lifecycle itself: a session is a row in the
`sessions` table, keyed by a sha256 hash of the token the caller holds, never the token
itself -- the same way a password is never stored, only its hash. A session is revoked
by deleting its row (logout, AC-007; a ban, NFR-003) and expires by inactivity when it
has not been used for longer than SESSION_LIFETIME (AC-008): either way, the next request
that carries that token finds no usable row and is refused as unauthenticated.

SESSION_LIFETIME_MINUTES configures the inactivity lifetime. Without it, a sensible
default applies: fine anywhere except a deployed app, where the platform may set its own.
"""

import hashlib
import os
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any
from uuid import uuid4

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from app.api_model import ApiModel
from app.database import get_db
from app.models import Session as SessionModel
from app.models import User

ADMIN_ROLE = "admin"
USER_ROLE = "user"
SESSION_LIFETIME = timedelta(minutes=int(os.getenv("SESSION_LIFETIME_MINUTES", "30")))

_bearer = HTTPBearer(auto_error=False)
# The users table may come from the approved data model, so its key is read, not assumed:
# an integer key is made by the database, a text key here.
_KEY_COLUMN = User.__mapper__.primary_key[0]
_KEY = User.__mapper__.get_property_by_column(_KEY_COLUMN).key

router = APIRouter(prefix="/auth", tags=["Auth"])


class CurrentUser(ApiModel):
    id: str
    email: str
    role: str


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except ValueError:  # not a bcrypt hash
        return False


def find_user(session: DbSession, email: str) -> User | None:
    return session.scalars(select(User).where(User.email == email)).first()


def find_user_by_username(session: DbSession, username: str) -> User | None:
    return session.scalars(select(User).where(User.username == username)).first()


def create_user(session: DbSession, *, email: str, username: str, password: str, role: str) -> User:
    """Create and persist a new user. Caller must have already checked that the email
    and username are free (AC-002, AC-003): this never checks, it only inserts."""
    values: dict[str, Any] = {
        "email": email,
        "username": username,
        "password_hash": hash_password(password),
        "role": role,
    }
    if _KEY_COLUMN.type.python_type is str:
        values[_KEY] = str(uuid4())
    user = User(**values)
    session.add(user)
    session.flush()
    return user


def ensure_user(session: DbSession, *, email: str, password: str, role: str) -> bool:
    """Create the user unless one with this email exists. True when it was created."""
    if find_user(session, email) is not None:
        return False
    values: dict[str, Any] = {
        "email": email,
        "password_hash": hash_password(password),
        "role": role,
    }
    if _KEY_COLUMN.type.python_type is str:
        values[_KEY] = str(uuid4())
    session.add(User(**values))
    session.flush()
    return True


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def issue_session(db: DbSession, user: User) -> str:
    """Start a new session for `user` and return its opaque token (AC-005)."""
    token = secrets.token_urlsafe(32)
    now = datetime.now(UTC)
    row = SessionModel(
        id=str(uuid4()),
        user_id=str(getattr(user, _KEY)),
        token_hash=_hash_token(token),
        created_at=now,
        last_seen_at=now,
    )
    db.add(row)
    db.flush()
    return token


def find_session_by_token(db: DbSession, token: str) -> SessionModel | None:
    return db.scalars(
        select(SessionModel).where(SessionModel.token_hash == _hash_token(token))
    ).first()


def revoke_session(db: DbSession, token: str) -> bool:
    """End the session this token names. True when a session was found and ended."""
    row = find_session_by_token(db, token)
    if row is None:
        return False
    db.delete(row)
    db.flush()
    return True


def revoke_all_sessions(db: DbSession, user: User) -> int:
    """End every active session of `user` (NFR-003: banning ends active sessions)."""
    rows = db.scalars(
        select(SessionModel).where(SessionModel.user_id == str(getattr(user, _KEY)))
    ).all()
    for row in rows:
        db.delete(row)
    db.flush()
    return len(rows)


def _refused() -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Sign in first.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def current_session(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    db: Annotated[DbSession, Depends(get_db)],
) -> SessionModel:
    """The session row the caller's bearer token names.

    Refuses a missing or unknown token, a revoked one (it no longer has a row), one that
    has been inactive for longer than SESSION_LIFETIME (AC-008, deleted here so it cannot
    be reused), and one whose user has since been banned (NFR-003). A valid session has
    its `last_seen_at` bumped, which is what inactivity expiry is judged against.
    """
    if credentials is None:
        raise _refused()
    row = find_session_by_token(db, credentials.credentials)
    if row is None:
        raise _refused()
    now = datetime.now(UTC)
    last_seen = row.last_seen_at
    if last_seen.tzinfo is None:
        last_seen = last_seen.replace(tzinfo=UTC)
    if now - last_seen > SESSION_LIFETIME:
        db.delete(row)
        db.commit()
        raise _refused()
    user = db.get(User, row.user_id)
    if user is None or user.banned:
        db.delete(row)
        db.commit()
        raise _refused()
    row.last_seen_at = now
    db.commit()
    return row


def current_user(
    row: Annotated[SessionModel, Depends(current_session)],
    db: Annotated[DbSession, Depends(get_db)],
) -> User:
    """The signed-in user. Add `Depends(current_user)` to any route that needs one."""
    user = db.get(User, row.user_id)
    if user is None:
        raise _refused()
    return user


@router.get("/me")
def me(user: Annotated[User, Depends(current_user)]) -> CurrentUser:
    return CurrentUser(id=str(getattr(user, _KEY)), email=user.email, role=user.role)
