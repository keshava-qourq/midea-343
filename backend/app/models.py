"""SQLAlchemy models: one class per entity in the approved data model."""

from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

PHOTO_CAPTION_COLUMN_LENGTH = 2200
"""Matches schemas.CAPTION_MAX_LENGTH (AC-019): the column never has to hold more than
the API ever accepts."""

BIO_COLUMN_LENGTH = 1000
"""Matches schemas.BIO_MAX_LENGTH (AC-014): the column never has to hold more than the
API ever accepts."""

DISPLAY_NAME_COLUMN_LENGTH = 150
"""Matches schemas.DISPLAY_NAME_MAX_LENGTH: the column never has to hold more than the
API ever accepts. NULL until the user sets one (PATCH /me/profile); GET /search/users
matches a search term against it as well as against `username` (AC-037)."""


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    username: Mapped[str | None] = mapped_column(String(50), unique=True, nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(50), nullable=False)
    banned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    bio: Mapped[str] = mapped_column(String(BIO_COLUMN_LENGTH), nullable=False, default="")
    avatar_key: Mapped[str | None] = mapped_column(String(255), nullable=True)
    avatar_content_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    display_name: Mapped[str | None] = mapped_column(
        String(DISPLAY_NAME_COLUMN_LENGTH), nullable=True
    )


class Session(Base):
    """An opaque, revocable session token (US-002): one row per signed-in session.

    `token_hash` holds a sha256 digest of the token, never the token itself, the same
    way `password_hash` never holds a password. `last_seen_at` is bumped on every
    request that uses the token, and is how inactivity expiry (AC-008) is judged.
    """

    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class PasswordResetToken(Base):
    """A single-use, time-limited password-reset link (US-003): one row per issued
    reset request.

    `token_hash` holds a sha256 digest of the token embedded in the emailed link, never
    the token itself, the same way `password_hash` never holds a password. `used_at` is
    set once the token has reset a password, so it cannot be replayed (AC-011, AC-012,
    NFR-005); `expires_at` is what makes the link time-limited (AC-009, AC-012).
    """

    __tablename__ = "password_reset_tokens"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Follow(Base):
    """One user following another (US-008): one row per follower/followee pair.

    Composite primary key on `(follower_id, followee_id)`, so a pair can exist at most
    once -- following twice is a no-op, not two rows. GET /users/{username} counts rows
    here for the public profile's follower/following counts (AC-016).
    """

    __tablename__ = "follows"

    follower_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), primary_key=True, nullable=False
    )
    followee_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), primary_key=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Photo(Base):
    """An uploaded photo (US-006): one row per upload.

    `original_key` and `thumbnail_key` are storage keys (Amazon S3 in a deployed app,
    see app/services.py), never a URL: the API builds the URL a caller gets back from
    the photo's `id`, so a storage move never breaks a link already handed out.
    `status` starts at `"processing"` (AC-022, NFR-009) and becomes `"completed"` once
    the background job has generated `thumbnail_key` and stripped EXIF location data
    (AC-019, AC-021, NFR-007, NFR-008), at which point `exif_stripped` is True.
    """

    __tablename__ = "photos"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    caption: Mapped[str] = mapped_column(String(PHOTO_CAPTION_COLUMN_LENGTH), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    content_type: Mapped[str] = mapped_column(String(50), nullable=False)
    original_key: Mapped[str] = mapped_column(String(255), nullable=False)
    thumbnail_key: Mapped[str | None] = mapped_column(String(255), nullable=True)
    exif_stripped: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    owner: Mapped[User] = relationship(User, lazy="joined")


class Like(Base):
    """One user's like on one photo (US-010): one row per user/photo pair.

    Composite primary key on `(user_id, photo_id)`, so a pair can exist at most once --
    liking the same photo repeatedly only ever counts one like from that user (AC-033).
    The like count GET /photos/{id} and GET /feed show is the count of rows here for a
    photo.
    """

    __tablename__ = "likes"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), primary_key=True, nullable=False
    )
    photo_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("photos.id"), primary_key=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Notification(Base):
    """An in-app notification (US-010, US-014): one row per event a user is told about.

    `type` names the kind of event ("like" for US-010; later stories add more).
    `photo_id` names the photo the notification is about, when it is about one.
    `is_read` starts False and is set True once the recipient has viewed it (US-014).
    """

    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    recipient_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    actor_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    type: Mapped[str] = mapped_column(String(16), nullable=False)
    photo_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("photos.id"), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


COMMENT_TEXT_COLUMN_LENGTH = 500
"""Matches schemas.COMMENT_MAX_LENGTH (AC-035): the column never has to hold more than
the API ever accepts."""


class Comment(Base):
    """One comment on a photo (US-011): one row per posted comment.

    `text` holds the comment body, already validated against COMMENT_TEXT_COLUMN_LENGTH
    by the request schema (AC-034, AC-035). Deleting a comment is allowed for its
    author or for the owner of the photo it is on (AC-036), enforced in the service,
    never only in the screen.
    """

    __tablename__ = "comments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    photo_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("photos.id"), nullable=False, index=True
    )
    author_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    text: Mapped[str] = mapped_column(String(COMMENT_TEXT_COLUMN_LENGTH), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    author: Mapped[User] = relationship(User, lazy="joined")


REPORT_REASON_COLUMN_LENGTH = 500
"""Matches schemas.REPORT_REASON_MAX_LENGTH (AC-045): the column never has to hold more
than the API ever accepts."""


class Report(Base):
    """One user's report of a photo or comment they did not create (US-015): one row per
    report, added to the admin moderation queue (AC-045).

    Exactly one of `photo_id`/`comment_id` is set, matching ReportCreateRequest.
    `reason` is optional (AC-045). A given reporter can report a given photo or comment
    only once: reporting it again returns `already_reported` instead of inserting a
    second row (AC-046), so the moderation queue's reporter count never double-counts
    one person.
    """

    __tablename__ = "reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    reporter_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    target_type: Mapped[str] = mapped_column(String(16), nullable=False)
    photo_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("photos.id"), nullable=True, index=True
    )
    comment_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("comments.id"), nullable=True, index=True
    )
    reason: Mapped[str | None] = mapped_column(String(REPORT_REASON_COLUMN_LENGTH), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
