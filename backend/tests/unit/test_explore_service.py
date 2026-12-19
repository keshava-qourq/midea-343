"""Unit tests for the explore feed logic (US-013.2): no HTTP, no Postgres.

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
from app.models import Photo, User
from app.services import explore_photos_page


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as db:
        yield db
    engine.dispose()


def _make_user(db: Session, username: str, *, banned: bool = False) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{username}@example.com",
        username=username,
        password_hash="x",
        role="user",
        banned=banned,
        bio="",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _make_photo(db: Session, owner: User, created_at: datetime, caption: str = "") -> Photo:
    photo = Photo(
        id=str(uuid4()),
        owner_id=owner.id,
        caption=caption,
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


def test_ac039_explore_includes_photos_from_all_users_not_just_followed(
    session: Session,
) -> None:
    """TC-111: Dana does not follow Eli, yet Eli's photo appears alongside Dana's own."""
    dana = _make_user(session, "dana")
    eli = _make_user(session, "eli")
    base = datetime(2026, 12, 18, 9, 0, tzinfo=UTC)
    p_eli = _make_photo(session, eli, base, caption="Sunset in Bali")
    p_dana = _make_photo(session, dana, base + timedelta(hours=1), caption="My breakfast")

    items, _next_cursor = explore_photos_page(session, cursor=None)

    assert {p.id for p in items} == {p_eli.id, p_dana.id}


def test_ac040_explore_excludes_photos_owned_by_a_banned_user(session: Session) -> None:
    """TC-114: Greg has been banned, so his photo does not appear on explore."""
    greg = _make_user(session, "greg", banned=True)
    quinn = _make_user(session, "quinn")
    _make_photo(session, greg, datetime.now(UTC), caption="Mountain hike")
    visible = _make_photo(session, quinn, datetime.now(UTC), caption="Visible")

    items, _next_cursor = explore_photos_page(session, cursor=None)

    assert [p.id for p in items] == [visible.id]


def test_ac040_explore_excludes_a_photo_deleted_by_its_owner(session: Session) -> None:
    """TC-115: once a photo row is removed (owner deletion or moderation removal), it no
    longer appears on explore."""
    jorge = _make_user(session, "jorge")
    photo = _make_photo(session, jorge, datetime.now(UTC), caption="Street art")

    session.delete(photo)
    session.commit()

    items, _next_cursor = explore_photos_page(session, cursor=None)

    assert items == []


def test_explore_orders_photos_newest_first(session: Session) -> None:
    owner = _make_user(session, "owner")
    base = datetime(2026, 12, 18, 8, 0, tzinfo=UTC)
    older = _make_photo(session, owner, base, caption="Older")
    newer = _make_photo(session, owner, base + timedelta(hours=1), caption="Newer")

    items, _next_cursor = explore_photos_page(session, cursor=None)

    assert [p.id for p in items] == [newer.id, older.id]
