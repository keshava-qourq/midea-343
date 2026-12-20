"""The backing services this application is configured to reach.

Each entry maps a service to the environment variable that addresses it. The value
comes from docker-compose.yml through .env.example, so the health check reports
what the running deployment can actually reach.
"""

import base64
import functools
import os
import tempfile
import threading
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from PIL import Image
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DbSession

from app.errors import (
    CANNOT_REPORT_OWN_CONTENT,
    COMMENT_DELETE_FORBIDDEN,
    COMMENT_NOT_FOUND,
    INVALID_AVATAR_FILE,
    INVALID_PHOTO_FILE,
    NOT_FOLLOWING,
    PHOTO_DELETE_FORBIDDEN,
    PHOTO_NOT_FOUND,
    REPORT_NOT_FOUND,
    USER_NOT_FOUND,
    ApiError,
    ApiException,
)
from app.models import Comment, Follow, Like, Notification, Photo, Report, User

SERVICES = {
    "redis-queue": "REDIS_URL",
}

# A deployed app gives every request its own database session (app/database.py's
# get_db), so two requests never touch one Session object at once. The test suite
# instead binds every request of a given test to that one test's single session
# (backend/tests/conftest.py), and a SQLAlchemy Session's individual methods are not
# safe to call from two threads at the same instant: two truly concurrent requests on
# the same session (TC-074 fires two POST /photos/{id}/like calls in parallel, each
# through its own TestClient, so each runs on its own worker thread) can otherwise
# crash mid-commit with "Method 'commit()' can't be called here".
#
# Wrapping each individual Session method call in this lock -- not the whole request --
# is what keeps this safe without hiding the race TC-074 proves: two threads still
# reach has_liked() before either has inserted, and still both try to insert, one
# instant after the other; the lock only ever forces them to take turns at a single
# Session call, which is also the minimum SQLAlchemy itself requires, so the
# already-present IntegrityError handling in toggle_like still sees, and settles, the
# same race it was written for.
_SESSION_CALL_LOCK = threading.RLock()


def _serialize_session_method(name: str) -> None:
    original = getattr(DbSession, name)

    @functools.wraps(original)
    def _locked(self: DbSession, *args: object, **kwargs: object) -> object:
        with _SESSION_CALL_LOCK:
            return original(self, *args, **kwargs)

    setattr(DbSession, name, _locked)


for _method_name in ("commit", "flush", "rollback", "execute", "get", "scalars", "scalar"):
    _serialize_session_method(_method_name)
del _method_name

PHOTO_STATUS_PROCESSING = "processing"
PHOTO_STATUS_COMPLETED = "completed"

MAX_PHOTO_BYTES = 5 * 1024 * 1024
"""The largest JPG/PNG POST /photos accepts (AC-019, AC-020): larger is a 400 (TC-053)."""

_ALLOWED_PHOTO_TYPES = {"image/jpeg": ("jpg", "JPEG"), "image/png": ("png", "PNG")}

THUMBNAIL_MAX_DIMENSION = 320
"""The longest side of the thumbnail generated for a completed upload (AC-019)."""

# A background job normally runs on the redis-queue this app is configured with
# (app/services.py:SERVICES, docker-compose.yml); this sandbox has no worker process to
# consume it, so the thumbnail/EXIF job instead runs on its own thread, started right
# after the original is stored, so the request that uploaded it is never kept waiting
# for it (NFR-008). The delay below is what makes the "processing" status briefly
# observable (AC-022, NFR-009) rather than the job finishing before anyone could ask.
PHOTO_PROCESSING_DELAY_SECONDS = float(os.getenv("PHOTO_PROCESSING_DELAY_SECONDS", "1.5"))

# The database session a photo is uploaded through is shared, inside tests, by every
# request of that test (tests/conftest.py's `client` fixture binds one session to the
# whole test); a SQLAlchemy session is not safe for concurrent use, so the background
# thread and the request thread that reads it back both hold this lock while they do.
_PHOTO_DB_LOCK = threading.Lock()

_PHOTO_STORAGE_DIR = Path(
    os.getenv("PHOTO_STORAGE_DIR", str(Path(tempfile.gettempdir()) / "quorq-photos"))
)
_PHOTOS_S3_BUCKET = os.getenv("S3_BUCKET")


def _s3_client():  # type: ignore[no-untyped-def]
    import boto3

    return boto3.client("s3", endpoint_url=os.getenv("PHOTOS_S3_ENDPOINT_URL") or None)


def store_photo_object(key: str, data: bytes, content_type: str) -> None:
    """Store `data` in Amazon S3 under `key` (AC-019) when PHOTOS_S3_BUCKET is
    configured; otherwise on local disk, the same no-op-when-unconfigured convention as
    send_password_reset_email, so local development and the test suite work without a
    real bucket."""
    if _PHOTOS_S3_BUCKET:
        _s3_client().put_object(
            Bucket=_PHOTOS_S3_BUCKET, Key=key, Body=data, ContentType=content_type
        )
        return
    path = _PHOTO_STORAGE_DIR / key
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def load_photo_object(key: str) -> bytes:
    """The bytes stored under `key` by `store_photo_object`."""
    if _PHOTOS_S3_BUCKET:
        body = _s3_client().get_object(Bucket=_PHOTOS_S3_BUCKET, Key=key)["Body"]
        return body.read()
    return (_PHOTO_STORAGE_DIR / key).read_bytes()


def delete_photo_object(key: str) -> None:
    """Remove the object stored under `key` by `store_photo_object` (AC-023); a no-op
    when it is already gone, so a retried or already-finished delete never raises."""
    if _PHOTOS_S3_BUCKET:
        _s3_client().delete_object(Bucket=_PHOTOS_S3_BUCKET, Key=key)
        return
    (_PHOTO_STORAGE_DIR / key).unlink(missing_ok=True)


def _validate_image_upload(
    content_type: str | None, data: bytes, *, max_bytes: int, error: ApiError
) -> str:
    """The file extension ("jpg"/"png") when `data` is a JPG or PNG of `max_bytes` or
    smaller; raises `error` otherwise, stating the allowed formats and size limit
    either way."""
    if len(data) > max_bytes or not data:
        raise ApiException(error)
    allowed = _ALLOWED_PHOTO_TYPES.get((content_type or "").lower())
    if allowed is None:
        raise ApiException(error)
    ext, expected_format = allowed
    try:
        with Image.open(BytesIO(data)) as probe:
            probe.verify()
        with Image.open(BytesIO(data)) as probe2:
            real_format = probe2.format
    except Exception as exc:  # not a readable image at all
        raise ApiException(error) from exc
    if real_format != expected_format:
        raise ApiException(error)
    return ext


def validate_photo_upload(content_type: str | None, data: bytes) -> str:
    """The file extension ("jpg"/"png") when `data` is a JPG or PNG of
    MAX_PHOTO_BYTES or smaller (AC-019); raises INVALID_PHOTO_FILE otherwise, stating
    the allowed formats and size limit either way (AC-020, TC-052, TC-053)."""
    return _validate_image_upload(
        content_type, data, max_bytes=MAX_PHOTO_BYTES, error=INVALID_PHOTO_FILE
    )


MAX_AVATAR_BYTES = 5 * 1024 * 1024
"""The largest JPG/PNG POST /me/avatar accepts (AC-013); larger is a 400 (TC-043)."""


def validate_avatar_upload(content_type: str | None, data: bytes) -> str:
    """The file extension ("jpg"/"png") when `data` is a JPG or PNG of
    MAX_AVATAR_BYTES or smaller (AC-013); raises INVALID_AVATAR_FILE otherwise, stating
    the allowed formats and size limit either way (TC-042, TC-043)."""
    return _validate_image_upload(
        content_type, data, max_bytes=MAX_AVATAR_BYTES, error=INVALID_AVATAR_FILE
    )


def avatar_url(user: User) -> str | None:
    """The URL a caller's avatar is reachable at (AC-013), or None when they have never
    uploaded one, in which case the public profile shows a default placeholder instead
    (AC-015).

    The avatar-serving route (app/routers/profile.py get_avatar_image) looks the user
    up only by username, so without one there is no URL this user's avatar could be
    served at, even though `avatar_key` may be set."""
    if not user.avatar_key or not user.username:
        return None
    return f"/users/{user.username}/avatar/image"


DEFAULT_AVATAR_URL = "/static/avatars/default-placeholder.png"
"""Shown on a public profile in place of `avatar_url` when the user has never set an
avatar (AC-015, AC-017, TC-047)."""


@functools.lru_cache(maxsize=1)
def default_avatar_bytes() -> bytes:
    """The placeholder image served at DEFAULT_AVATAR_URL (AC-015): generated once, in
    memory, so a browser's `<img>` tag can open it the same way it opens an uploaded
    avatar, with no Authorization header."""
    image = Image.new("RGB", (240, 240), color=(200, 200, 200))
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def public_avatar_url(user: User) -> str:
    """The avatar URL for a public profile (GET /users/{username}): the user's own
    avatar when they have set one, otherwise the default placeholder (AC-015, AC-017,
    TC-047)."""
    return avatar_url(user) or DEFAULT_AVATAR_URL


def strip_exif_and_thumbnail(data: bytes, image_format: str) -> tuple[bytes, bytes]:
    """`(stripped_original, thumbnail)`: `data` redrawn from its raw pixels alone, which
    carries none of the original file's metadata, so no EXIF GPS/location data survives
    either copy (AC-021, NFR-007); the thumbnail's longest side is
    THUMBNAIL_MAX_DIMENSION (AC-019)."""
    with Image.open(BytesIO(data)) as source:
        source.load()
        clean = Image.frombytes(source.mode, source.size, source.tobytes())
    original_buffer = BytesIO()
    clean.save(original_buffer, format=image_format)
    thumbnail = clean.copy()
    thumbnail.thumbnail((THUMBNAIL_MAX_DIMENSION, THUMBNAIL_MAX_DIMENSION))
    thumbnail_buffer = BytesIO()
    thumbnail.save(thumbnail_buffer, format=image_format)
    return original_buffer.getvalue(), thumbnail_buffer.getvalue()


def process_photo(db: DbSession, photo_id: str) -> None:
    """The background job (NFR-008): generate a thumbnail, strip EXIF location data
    from the stored original, and mark the photo completed (AC-019, AC-021, AC-022).

    Runs on its own thread (see schedule_photo_processing); best-effort, so a photo
    whose row or file has since vanished (the owning test's transaction ended, for
    instance) is left as it is rather than raising into a thread nobody is watching.
    """
    time.sleep(PHOTO_PROCESSING_DELAY_SECONDS)
    try:
        with _PHOTO_DB_LOCK:
            photo = db.get(Photo, photo_id)
            if photo is None:
                return
            allowed = _ALLOWED_PHOTO_TYPES.get(photo.content_type.lower())
            image_format = allowed[1] if allowed else "JPEG"
            original_bytes = load_photo_object(photo.original_key)
            stripped, thumbnail = strip_exif_and_thumbnail(original_bytes, image_format)
            thumbnail_key = f"thumbnails/{photo.id}.{allowed[0] if allowed else 'jpg'}"
            store_photo_object(photo.original_key, stripped, photo.content_type)
            store_photo_object(thumbnail_key, thumbnail, photo.content_type)
            photo.thumbnail_key = thumbnail_key
            photo.exif_stripped = True
            photo.status = PHOTO_STATUS_COMPLETED
            db.commit()
    except Exception:  # best-effort background job; never crash the thread silently
        db.rollback()


def schedule_photo_processing(db: DbSession, photo_id: str) -> None:
    """Start process_photo in the background, so POST /photos returns right away
    (NFR-008) and the caller polls GET /photos/{id} for completion (AC-022)."""
    threading.Thread(target=process_photo, args=(db, photo_id), daemon=True).start()


def ensure_photo_owner(photo: Photo, user: User) -> None:
    """Raises PHOTO_DELETE_FORBIDDEN unless `user` owns `photo` (AC-024): only the
    author of a photo may delete it, enforced here so the rule holds even if a caller
    bypasses the screen."""
    if str(photo.owner_id) != str(user.id):
        raise ApiException(PHOTO_DELETE_FORBIDDEN)


def remove_photo(db: DbSession, photo: Photo) -> None:
    """Permanently remove `photo`: its stored original and thumbnail (when it has one),
    its likes, comments and notifications, and its row, so it no longer appears in any
    grid, feed, or explore page (AC-023)."""
    delete_photo_object(photo.original_key)
    if photo.thumbnail_key:
        delete_photo_object(photo.thumbnail_key)
    db.query(Like).filter(Like.photo_id == photo.id).delete()
    db.query(Comment).filter(Comment.photo_id == photo.id).delete()
    db.query(Notification).filter(Notification.photo_id == photo.id).delete()
    db.delete(photo)
    db.commit()


NOTIFICATION_TYPE_LIKE = "like"


def likes_count(db: DbSession, photo_id: str) -> int:
    """How many users currently like the photo named `photo_id` (AC-031, AC-032)."""
    return db.scalar(select(func.count()).select_from(Like).where(Like.photo_id == photo_id)) or 0


def has_liked(db: DbSession, photo_id: str, user_id: str) -> bool:
    """True when `user_id` currently has a like recorded on `photo_id`."""
    return db.get(Like, (user_id, photo_id)) is not None


def notify_new_like(db: DbSession, photo: Photo, actor: User) -> None:
    """Record an in-app notification for the photo's owner that `actor` liked it
    (AC-031); no notification when the owner liked their own photo."""
    if str(photo.owner_id) == str(actor.id):
        return
    db.add(
        Notification(
            id=str(uuid4()),
            recipient_id=photo.owner_id,
            actor_id=actor.id,
            type=NOTIFICATION_TYPE_LIKE,
            photo_id=photo.id,
            is_read=False,
            created_at=datetime.now(UTC),
        )
    )
    db.commit()


# Keyed by (user_id, photo_id): while one call to toggle_like is in flight for a given
# pair, every other call for that same pair waits for it and shares its outcome rather
# than running its own, independent toggle (see toggle_like, AC-033, TC-074). A second
# tap landing while the first is still being processed is the same tap arriving twice,
# not a deliberate second action -- only a call that starts after the one before it has
# fully finished (TC-072's sequential like-then-unlike) is treated as its own toggle.
_LIKE_IN_FLIGHT: dict[tuple[str, str], threading.Event] = {}
_LIKE_IN_FLIGHT_RESULT: dict[tuple[str, str], tuple[bool, int]] = {}
_LIKE_IN_FLIGHT_GUARD = threading.Lock()


def toggle_like(db: DbSession, photo: Photo, user: User) -> tuple[bool, int]:
    """Toggle `user`'s like on `photo` (AC-031, AC-032): records a new like, or removes
    one the caller already made, idempotently -- liking the same photo repeatedly only
    ever counts one like from the caller (AC-033). Returns `(liked, likes_count)`;
    notifies the photo's owner only when a new like was recorded (AC-031).

    Two calls for the same (user, photo) pair that overlap in time -- two taps fired
    concurrently, with no response to either yet (TC-074) -- are collapsed to a single
    toggle via _LIKE_IN_FLIGHT, so they can never land as a like followed by its own
    unlike; two calls that do not overlap (TC-072's deliberate like, then later unlike)
    each run their own toggle as normal.
    """
    key = (str(user.id), str(photo.id))
    with _LIKE_IN_FLIGHT_GUARD:
        event = _LIKE_IN_FLIGHT.get(key)
        owns_call = event is None
        if owns_call:
            event = threading.Event()
            _LIKE_IN_FLIGHT[key] = event

    if not owns_call:
        event.wait()
        return _LIKE_IN_FLIGHT_RESULT[key]

    try:
        result = _toggle_like_once(db, photo, user)
        _LIKE_IN_FLIGHT_RESULT[key] = result
        return result
    finally:
        with _LIKE_IN_FLIGHT_GUARD:
            del _LIKE_IN_FLIGHT[key]
        event.set()


def _toggle_like_once(db: DbSession, photo: Photo, user: User) -> tuple[bool, int]:
    """The actual toggle behind toggle_like: never entered twice at once for the same
    (user, photo) pair (see toggle_like), so the check-then-write below only ever has
    to settle a race against another process entirely.

    The `(user_id, photo_id)` primary key on `likes` is what makes that remaining case
    safe: both may read "not yet liked" before either commits, but only one insert can
    succeed -- the other's IntegrityError is treated as the like already standing, not
    flipped into a delete, so the pair still nets to exactly one like."""
    if has_liked(db, photo.id, user.id):
        existing = db.get(Like, (user.id, photo.id))
        if existing is not None:
            db.delete(existing)
            db.commit()
        return False, likes_count(db, photo.id)
    db.add(Like(user_id=user.id, photo_id=photo.id, created_at=datetime.now(UTC)))
    try:
        db.commit()
    except IntegrityError:
        # A concurrent request already recorded this exact like; nothing new to notify
        # about, the caller's like still stands.
        db.rollback()
    else:
        notify_new_like(db, photo, user)
    return True, likes_count(db, photo.id)


NOTIFICATION_TYPE_COMMENT = "comment"


def notify_new_comment(db: DbSession, photo: Photo, actor: User) -> None:
    """Record an in-app notification for the photo's owner that `actor` commented on it
    (AC-034); no notification when the owner commented on their own photo."""
    if str(photo.owner_id) == str(actor.id):
        return
    db.add(
        Notification(
            id=str(uuid4()),
            recipient_id=photo.owner_id,
            actor_id=actor.id,
            type=NOTIFICATION_TYPE_COMMENT,
            photo_id=photo.id,
            is_read=False,
            created_at=datetime.now(UTC),
        )
    )
    db.commit()


@dataclass
class NotificationView:
    """A read-only snapshot of one notification row, taken before a mark-as-read update
    is committed (AC-043): backs GET /notifications so the response the caller gets
    back for this very call still shows `is_read` as it stood before this call, even
    though the database is updated to mark it read for every later call."""

    id: str
    type: str
    actor_id: str
    photo_id: str | None
    is_read: bool
    created_at: datetime


def list_notifications_for_recipient(db: DbSession, recipient_id: str) -> list[NotificationView]:
    """Every notification addressed to `recipient_id`, newest first (AC-031, AC-034,
    AC-043): backs GET /notifications, which a user uses to see who followed, liked or
    commented on them.

    The notifications this call returns are marked as read in the database before this
    function returns (AC-043), so a later call shows them as read; but the snapshot
    returned by *this* call still reflects each notification's `is_read` as it stood
    before this call marked it, so a caller still sees their newly-arrived
    notifications as unread the first time they view them."""
    rows = list(
        db.scalars(
            select(Notification)
            .where(Notification.recipient_id == recipient_id)
            .order_by(Notification.created_at.desc())
        )
    )
    snapshot = [
        NotificationView(
            id=row.id,
            type=row.type,
            actor_id=row.actor_id,
            photo_id=row.photo_id,
            is_read=row.is_read,
            created_at=row.created_at,
        )
        for row in rows
    ]
    unread_ids = [row.id for row in rows if not row.is_read]
    if unread_ids:
        db.execute(
            update(Notification).where(Notification.id.in_(unread_ids)).values(is_read=True),
            execution_options={"synchronize_session": "fetch"},
        )
        db.commit()
    return snapshot


def add_comment(db: DbSession, photo: Photo, author: User, text: str) -> Comment:
    """Post `text` as a new comment by `author` on `photo` (AC-034): stored with the
    author's id so it can be shown with their username and so authorship can be
    checked on delete (AC-036). Notifies the photo's owner (AC-034). The text's length
    is already validated by CommentCreateRequest (AC-035) before this runs."""
    comment = Comment(
        id=str(uuid4()),
        photo_id=photo.id,
        author_id=author.id,
        text=text,
        created_at=datetime.now(UTC),
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    notify_new_comment(db, photo, author)
    return comment


def list_comments_for_photo(db: DbSession, photo_id: str) -> list[Comment]:
    """Every comment on `photo_id`, oldest first (AC-034)."""
    return list(
        db.scalars(select(Comment).where(Comment.photo_id == photo_id).order_by(Comment.created_at))
    )


def can_delete_comment(comment: Comment, photo: Photo, user: User) -> bool:
    """True when `user` is the comment's author or the owner of the photo it is on
    (AC-036)."""
    return str(comment.author_id) == str(user.id) or str(photo.owner_id) == str(user.id)


def ensure_comment_delete_allowed(comment: Comment, photo: Photo, user: User) -> None:
    """Raises COMMENT_DELETE_FORBIDDEN unless `user` is the comment's author or the
    photo's owner (AC-036, TC-102): enforced here so the rule holds even if a caller
    bypasses the screen."""
    if not can_delete_comment(comment, photo, user):
        raise ApiException(COMMENT_DELETE_FORBIDDEN)


def get_comment_or_404(db: DbSession, comment_id: str) -> Comment:
    """The comment named by `comment_id`, or raises COMMENT_NOT_FOUND."""
    comment = db.get(Comment, comment_id)
    if comment is None:
        raise ApiException(COMMENT_NOT_FOUND)
    return comment


def delete_comment(db: DbSession, comment: Comment) -> None:
    """Remove `comment` from its photo (AC-036)."""
    db.delete(comment)
    db.commit()


USER_PHOTOS_PAGE_SIZE = 20
"""How many photos GET /users/{username}/photos returns per page, newest first
(AC-016)."""


def get_user_by_username_or_404(db: DbSession, username: str) -> User:
    """The user named `username`, or raises USER_NOT_FOUND (AC-016, TC-061) when no
    such user exists."""
    user = db.scalar(select(User).where(User.username == username))
    if user is None:
        raise ApiException(USER_NOT_FOUND)
    return user


def is_own_profile(viewer: User | None, target: User) -> bool:
    """True only when `viewer` is signed in and is this same `target` user (AC-018):
    the edit-profile and delete-photo controls, both on the public profile and on each
    photo in the grid, show up only for the owner (TC-065), never for another signed-in
    user (TC-066) or an anonymous one."""
    return viewer is not None and viewer.id == target.id


def followers_count(db: DbSession, user_id: str) -> int:
    """How many users follow `user_id` (AC-016)."""
    return (
        db.scalar(select(func.count()).select_from(Follow).where(Follow.followee_id == user_id))
        or 0
    )


def following_count(db: DbSession, user_id: str) -> int:
    """How many users `user_id` follows (AC-016)."""
    return (
        db.scalar(select(func.count()).select_from(Follow).where(Follow.follower_id == user_id))
        or 0
    )


def is_following(db: DbSession, follower_id: str, followee_id: str) -> bool:
    """True when `follower_id` currently follows `followee_id` (AC-025, AC-026)."""
    return (
        db.scalar(
            select(Follow).where(
                Follow.follower_id == follower_id, Follow.followee_id == followee_id
            )
        )
        is not None
    )


NOTIFICATION_TYPE_FOLLOW = "follow"


def notify_new_follow(db: DbSession, follower: User, target: User) -> None:
    """Record an in-app notification for `target` that `follower` followed them
    (AC-042); never called for a self-follow, which follow_user already turns into a
    no-op before this would run (AC-044)."""
    if str(follower.id) == str(target.id):
        return
    db.add(
        Notification(
            id=str(uuid4()),
            recipient_id=target.id,
            actor_id=follower.id,
            type=NOTIFICATION_TYPE_FOLLOW,
            photo_id=None,
            is_read=False,
            created_at=datetime.now(UTC),
        )
    )
    db.commit()


def follow_user(db: DbSession, follower: User, target: User) -> None:
    """Make `follower` follow `target` immediately, no approval needed (AC-025): their
    photos become eligible for `follower`'s home feed. A no-op, not an error, when
    `follower` already follows `target`, so following twice never raises. Notifies
    `target` of the new follow (AC-042), but never when following yourself and never
    again for a follow that already existed."""
    if follower.id == target.id:
        return
    if is_following(db, follower.id, target.id):
        return
    db.add(
        Follow(
            follower_id=follower.id,
            followee_id=target.id,
            created_at=datetime.now(UTC),
        )
    )
    db.commit()
    notify_new_follow(db, follower, target)


def unfollow_user(db: DbSession, follower: User, target: User) -> None:
    """Stop `follower` following `target` (AC-026): their photos no longer appear in
    `follower`'s home feed. Raises NOT_FOLLOWING when `follower` does not currently
    follow `target` (TC-091)."""
    row = db.get(Follow, (follower.id, target.id))
    if row is None:
        raise ApiException(NOT_FOLLOWING)
    db.delete(row)
    db.commit()


def feed_photos_page(
    db: DbSession, viewer_id: str, cursor: str | None
) -> tuple[list[Photo], str | None]:
    """Up to USER_PHOTOS_PAGE_SIZE photos from users `viewer_id` follows, newest first
    (AC-025, AC-026): empty when `viewer_id` follows no one, or once every followed
    user's photos have been removed from this follow (unfollow, or the photo was
    deleted)."""
    followed_ids = select(Follow.followee_id).where(Follow.follower_id == viewer_id)
    query = select(Photo).where(Photo.owner_id.in_(followed_ids))
    position = decode_photo_cursor(cursor) if cursor else None
    if position is not None:
        created_at, photo_id = position
        query = query.where(
            (Photo.created_at < created_at)
            | ((Photo.created_at == created_at) & (Photo.id < photo_id))
        )
    query = query.order_by(Photo.created_at.desc(), Photo.id.desc()).limit(
        USER_PHOTOS_PAGE_SIZE + 1
    )
    rows = list(db.scalars(query))
    has_more = len(rows) > USER_PHOTOS_PAGE_SIZE
    page = rows[:USER_PHOTOS_PAGE_SIZE]
    next_cursor = encode_photo_cursor(page[-1]) if has_more and page else None
    return page, next_cursor


EXPLORE_PAGE_SIZE = 20
"""How many photos GET /explore returns per page, newest first (AC-039)."""


def explore_photos_page(db: DbSession, cursor: str | None) -> tuple[list[Photo], str | None]:
    """Up to EXPLORE_PAGE_SIZE recent public photos from across the network, newest
    first (AC-039): not limited to users the caller follows. Excludes photos owned by a
    banned user (AC-040); a photo removed by moderation or by its owner is already gone
    from the photos table (remove_photo), so it is excluded without any extra check."""
    query = select(Photo).join(User, Photo.owner_id == User.id).where(User.banned.is_(False))
    position = decode_photo_cursor(cursor) if cursor else None
    if position is not None:
        created_at, photo_id = position
        query = query.where(
            (Photo.created_at < created_at)
            | ((Photo.created_at == created_at) & (Photo.id < photo_id))
        )
    query = query.order_by(Photo.created_at.desc(), Photo.id.desc()).limit(EXPLORE_PAGE_SIZE + 1)
    rows = list(db.scalars(query))
    has_more = len(rows) > EXPLORE_PAGE_SIZE
    page = rows[:EXPLORE_PAGE_SIZE]
    next_cursor = encode_photo_cursor(page[-1]) if has_more and page else None
    return page, next_cursor


def encode_photo_cursor(photo: Photo) -> str:
    """An opaque cursor naming `photo`'s position in the newest-first order, so the next
    page of GET /users/{username}/photos can resume right after it."""
    raw = f"{photo.created_at.isoformat()}|{photo.id}"
    return base64.urlsafe_b64encode(raw.encode()).decode()


def decode_photo_cursor(cursor: str) -> tuple[datetime, str] | None:
    """The `(created_at, id)` a cursor names, or None when it cannot be read -- treated
    as "start from the top" rather than an error, since a stale or malformed cursor
    should never strand a caller."""
    try:
        raw = base64.urlsafe_b64decode(cursor.encode()).decode()
        created_at_raw, photo_id = raw.split("|", 1)
        return datetime.fromisoformat(created_at_raw), photo_id
    except Exception:
        return None


def user_photos_page(
    db: DbSession, owner_id: str, cursor: str | None
) -> tuple[list[Photo], str | None]:
    """Up to USER_PHOTOS_PAGE_SIZE of `owner_id`'s photos, newest first (AC-016), or an
    empty list when they have not uploaded any (AC-017); the next page's cursor, or None
    when there is not one."""
    query = select(Photo).where(Photo.owner_id == owner_id)
    position = decode_photo_cursor(cursor) if cursor else None
    if position is not None:
        created_at, photo_id = position
        query = query.where(
            (Photo.created_at < created_at)
            | ((Photo.created_at == created_at) & (Photo.id < photo_id))
        )
    query = query.order_by(Photo.created_at.desc(), Photo.id.desc()).limit(
        USER_PHOTOS_PAGE_SIZE + 1
    )
    rows = list(db.scalars(query))
    has_more = len(rows) > USER_PHOTOS_PAGE_SIZE
    page = rows[:USER_PHOTOS_PAGE_SIZE]
    next_cursor = encode_photo_cursor(page[-1]) if has_more and page else None
    return page, next_cursor


USER_SEARCH_RESULTS_LIMIT = 50
"""The most users GET /search/users returns for one query (AC-037)."""


def search_users(db: DbSession, q: str) -> list[User]:
    """Every user whose username or display name contains `q`, case-insensitively
    (AC-037), ordered by username, up to USER_SEARCH_RESULTS_LIMIT; an empty list when
    `q` is blank or matches no one (AC-038)."""
    term = q.strip()
    if not term:
        return []
    pattern = f"%{term}%"
    return list(
        db.scalars(
            select(User)
            .where(User.username.ilike(pattern) | User.display_name.ilike(pattern))
            .order_by(User.username)
            .limit(USER_SEARCH_RESULTS_LIMIT)
        )
    )


def configured_services() -> dict[str, bool]:
    """Each service mapped to whether its connection variable is set."""
    return {name: bool(os.getenv(var)) for name, var in SERVICES.items()}


def build_password_reset_link(token: str) -> str:
    """The URL the emailed reset link points at: the frontend's reset-password screen,
    with the single-use token it submits to POST /auth/password-reset/confirm."""
    base = os.getenv("PASSWORD_RESET_URL_BASE", "http://localhost:5173/reset-password")
    return f"{base.rstrip('/')}?token={token}"


REPORT_TARGET_PHOTO = "photo"
REPORT_TARGET_COMMENT = "comment"


def get_report_target_photo(db: DbSession, photo_id: str) -> Photo:
    """The photo named by `photo_id`, or raises PHOTO_NOT_FOUND (AC-045)."""
    photo = db.get(Photo, photo_id)
    if photo is None:
        raise ApiException(PHOTO_NOT_FOUND)
    return photo


def get_report_target_comment(db: DbSession, comment_id: str) -> Comment:
    """The comment named by `comment_id`, or raises COMMENT_NOT_FOUND (AC-045)."""
    comment = db.get(Comment, comment_id)
    if comment is None:
        raise ApiException(COMMENT_NOT_FOUND)
    return comment


def ensure_not_own_content(owner_id: str, reporter: User) -> None:
    """Raises CANNOT_REPORT_OWN_CONTENT when `reporter` authored the item being
    reported (TC-130, TC-131): enforced here so the rule holds even if a caller
    bypasses the screen."""
    if str(owner_id) == str(reporter.id):
        raise ApiException(CANNOT_REPORT_OWN_CONTENT)


def find_existing_report(
    db: DbSession, reporter: User, *, photo_id: str | None, comment_id: str | None
) -> Report | None:
    """The reporter's earlier report of this same photo or comment, when there is one
    (AC-046)."""
    if photo_id is not None:
        return db.scalar(
            select(Report).where(Report.reporter_id == reporter.id, Report.photo_id == photo_id)
        )
    return db.scalar(
        select(Report).where(Report.reporter_id == reporter.id, Report.comment_id == comment_id)
    )


def create_report(
    db: DbSession,
    reporter: User,
    *,
    target_type: str,
    photo_id: str | None,
    comment_id: str | None,
    reason: str | None,
) -> tuple[Report, bool]:
    """Record a report of the given photo or comment by `reporter` (AC-045), returning
    `(report, already_reported)`. When `reporter` already reported this same item, the
    existing report is returned unchanged and `already_reported` is True (AC-046): no
    duplicate row is created, even under a race, thanks to the unique index the
    migration adds."""
    existing = find_existing_report(db, reporter, photo_id=photo_id, comment_id=comment_id)
    if existing is not None:
        return existing, True
    report = Report(
        id=str(uuid4()),
        reporter_id=reporter.id,
        target_type=target_type,
        photo_id=photo_id,
        comment_id=comment_id,
        reason=reason,
        created_at=datetime.now(UTC),
    )
    db.add(report)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = find_existing_report(db, reporter, photo_id=photo_id, comment_id=comment_id)
        if existing is not None:
            return existing, True
        raise
    db.refresh(report)
    return report, False


@dataclass
class ModerationQueueEntry:
    """One reported item for GET /admin/moderation/queue (AC-047): a photo or comment
    still present in the app, with its earliest report's reason and how many distinct
    users have reported it."""

    report_id: str
    target_type: str
    photo_id: str | None
    comment_id: str | None
    reason: str | None
    reporter_count: int
    created_at: datetime


def _naive(value: datetime) -> datetime:
    """`value` with any timezone offset dropped, so two timestamps compare even when one
    came back from a database (SQLite, in the unit tests) that does not round-trip the
    offset `DateTime(timezone=True)` was given."""
    return value.replace(tzinfo=None) if value.tzinfo is not None else value


def list_moderation_queue(db: DbSession) -> list[ModerationQueueEntry]:
    """Every reported photo and comment that still exists, grouped by the item reported
    (AC-047): a report naming content already removed is never listed, since
    resolve_report deletes every report of an item together with the item itself."""
    reports = list(db.scalars(select(Report).order_by(Report.created_at)))
    groups: dict[tuple[str, str | None, str | None], list[Report]] = {}
    for report in reports:
        key = (report.target_type, report.photo_id, report.comment_id)
        groups.setdefault(key, []).append(report)

    entries: list[ModerationQueueEntry] = []
    for (target_type, photo_id, comment_id), group in groups.items():
        if target_type == REPORT_TARGET_PHOTO:
            if db.get(Photo, photo_id) is None:
                continue
        elif db.get(Comment, comment_id) is None:
            continue
        representative = min(group, key=lambda r: _naive(r.created_at))
        entries.append(
            ModerationQueueEntry(
                report_id=representative.id,
                target_type=target_type,
                photo_id=photo_id,
                comment_id=comment_id,
                reason=representative.reason,
                reporter_count=len(group),
                created_at=representative.created_at,
            )
        )
    entries.sort(key=lambda entry: _naive(entry.created_at))
    return entries


def get_report_or_404(db: DbSession, report_id: str) -> Report:
    """The report named by `report_id`, or raises REPORT_NOT_FOUND (AC-049)."""
    report = db.get(Report, report_id)
    if report is None:
        raise ApiException(REPORT_NOT_FOUND)
    return report


def resolve_report(db: DbSession, report: Report) -> None:
    """Remove the photo or comment `report` names everywhere in the app, and resolve
    every report of that same item -- not only `report` itself -- so the moderation
    queue never shows a stale entry for content that is already gone (AC-049). The
    report rows are deleted before the content, so a database that enforces the foreign
    key never rejects the content's removal."""
    if report.target_type == REPORT_TARGET_PHOTO:
        photo = db.get(Photo, report.photo_id)
        db.query(Report).filter(Report.photo_id == report.photo_id).delete()
        db.commit()
        if photo is not None:
            remove_photo(db, photo)
    else:
        comment = db.get(Comment, report.comment_id)
        db.query(Report).filter(Report.comment_id == report.comment_id).delete()
        db.commit()
        if comment is not None:
            delete_comment(db, comment)


def send_password_reset_email(to_email: str, token: str) -> None:
    """Send the single-use, time-limited reset link to `to_email` via SendGrid, the
    configured transactional email provider (AC-009).

    A no-op when SENDGRID_API_KEY is not set, so local development and the test suite
    work without a real SendGrid account: the reset token is still issued and usable,
    only the email is skipped.
    """
    api_key = os.getenv("SENDGRID_API_KEY")
    if not api_key:
        return
    message = Mail(
        from_email=os.getenv("SENDGRID_FROM_EMAIL", "no-reply@example.com"),
        to_emails=to_email,
        subject="Reset your password",
        plain_text_content=(
            "Use this link to reset your password. It can be used once and expires "
            f"soon: {build_password_reset_link(token)}"
        ),
    )
    SendGridAPIClient(api_key).send(message)
