"""Add the likes and notifications tables.

`likes` backs one like per user per photo (US-010, AC-031, AC-032, AC-033): the
composite primary key on `(user_id, photo_id)` means a pair can exist at most once, so
liking the same photo repeatedly only ever counts once. `notifications` backs the
in-app notification the photo owner receives on a new like (AC-031); later stories
(US-011 comments, US-014 the notifications list) read and add to the same table.

Revision ID: 0008
Revises: 0007
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "likes",
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("photo_id", sa.String(36), sa.ForeignKey("photos.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("user_id", "photo_id"),
    )
    op.create_index("ix_likes_photo_id", "likes", ["photo_id"])
    op.create_index("ix_likes_user_id", "likes", ["user_id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.String(36), primary_key=True, nullable=False),
        sa.Column("recipient_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("actor_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("type", sa.String(16), nullable=False),
        sa.Column("photo_id", sa.String(36), sa.ForeignKey("photos.id"), nullable=True),
        sa.Column("is_read", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_notifications_recipient_id", "notifications", ["recipient_id"])


def downgrade() -> None:
    op.drop_index("ix_notifications_recipient_id", table_name="notifications")
    op.drop_table("notifications")
    op.drop_index("ix_likes_user_id", table_name="likes")
    op.drop_index("ix_likes_photo_id", table_name="likes")
    op.drop_table("likes")
