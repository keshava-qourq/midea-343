"""Unit tests for the public profile and photo grid logic (US-005.1, US-005.2): no
HTTP, no Postgres.

Each test uses its own in-memory SQLite database built straight from the ORM models
(not the Alembic migrations: that is what the integration tests exercise).
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.errors import ApiException
from app.models import Follow, Photo, User
from app.services import (
    USER_PHOTOS_PAGE_SIZE,
    followers_count,
    following_count,
    get_user_by_username_or_404,
    is_own_profile,
    user_photos_page,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def _make_user(db: Session, username: str) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{username}@example.com",
        username=username,
        password_hash="x",
        role="user",
        banned=False,
        bio="",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _make_photo(db: Session, owner: User, created_at: datetime) -> Photo:
    photo = Photo(
        id=str(uuid4()),
        owner_id=owner.id,
        caption="",
        status="completed",
        content_type="image/jpeg",
        original_key=f"originals/{uuid4()}.jpg",
        thumbnail_key=None,
        exif_stripped=False,
        created_at=created_at,
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return photo


def test_ac016_profile_lookup_finds_an_existing_user_by_username(session: Session) -> None:
    user = _make_user(session, "alice_wonder")
    assert get_user_by_username_or_404(session, "alice_wonder").id == user.id


def test_ac018_owner_viewing_their_own_profile_gets_the_edit_delete_flags(
    session: Session,
) -> None:
    """TC-065: carla, signed in, viewing her own profile sees the own-profile flags."""
    carla = _make_user(session, "carla")
    assert is_own_profile(carla, carla) is True


def test_ac018_another_signed_in_user_does_not_get_the_edit_delete_flags(
    session: Session,
) -> None:
    """TC-066: dave, signed in, viewing carla's profile gets no own-profile flags."""
    carla = _make_user(session, "carla")
    dave = _make_user(session, "dave")
    assert is_own_profile(dave, carla) is False


def test_ac018_an_anonymous_viewer_never_gets_the_edit_delete_flags(session: Session) -> None:
    """A caller with no session at all is never mistaken for the owner."""
    carla = _make_user(session, "carla")
    assert is_own_profile(None, carla) is False


def test_ac016_profile_lookup_raises_not_found_for_an_unknown_username(session: Session) -> None:
    """TC-061: an unknown username is a 404, never a crash or a silent default."""
    with pytest.raises(ApiException) as excinfo:
        get_user_by_username_or_404(session, "ghost_user404")
    assert excinfo.value.status_code == 404


def test_ac016_followers_and_following_counts_are_computed_from_follows_rows(
    session: Session,
) -> None:
    """TC-059: 10 followers and 5 following are counted correctly and independently."""
    alice = _make_user(session, "alice_wonder")
    followers = [_make_user(session, f"follower{i}") for i in range(10)]
    followees = [_make_user(session, f"followee{i}") for i in range(5)]
    now = datetime.now(UTC)
    for other in followers:
        session.add(Follow(follower_id=other.id, followee_id=alice.id, created_at=now))
    for other in followees:
        session.add(Follow(follower_id=alice.id, followee_id=other.id, created_at=now))
    session.commit()

    assert followers_count(session, alice.id) == 10
    assert following_count(session, alice.id) == 5


def test_ac017_photo_page_is_empty_for_a_user_with_no_uploads(session: Session) -> None:
    """TC-063: an empty-state, never an error, when a user has uploaded nothing."""
    bob = _make_user(session, "bob_empty")
    items, next_cursor = user_photos_page(session, bob.id, cursor=None)
    assert items == []
    assert next_cursor is None


def test_ac016_photo_page_is_ordered_newest_first(session: Session) -> None:
    """TC-060: photo-101, then photo-102, then photo-103 (most recent) come back as
    photo-103, photo-102, photo-101."""
    alice = _make_user(session, "alice_wonder")
    base = datetime.now(UTC)
    photo_101 = _make_photo(session, alice, base)
    photo_102 = _make_photo(session, alice, base + timedelta(minutes=1))
    photo_103 = _make_photo(session, alice, base + timedelta(minutes=2))

    items, _next_cursor = user_photos_page(session, alice.id, cursor=None)

    assert [p.id for p in items] == [photo_103.id, photo_102.id, photo_101.id]


def test_ac016_photo_page_paginates_past_the_page_size_with_a_cursor(session: Session) -> None:
    """A second page, resumed from the first page's cursor, picks up right after it
    with no overlap and no gap."""
    alice = _make_user(session, "alice_wonder")
    base = datetime.now(UTC)
    photos = [
        _make_photo(session, alice, base + timedelta(minutes=i))
        for i in range(USER_PHOTOS_PAGE_SIZE + 3)
    ]
    expected_order = [p.id for p in reversed(photos)]

    first_items, first_cursor = user_photos_page(session, alice.id, cursor=None)
    assert [p.id for p in first_items] == expected_order[:USER_PHOTOS_PAGE_SIZE]
    assert first_cursor is not None

    second_items, second_cursor = user_photos_page(session, alice.id, cursor=first_cursor)
    assert [p.id for p in second_items] == expected_order[USER_PHOTOS_PAGE_SIZE:]
    assert second_cursor is None
