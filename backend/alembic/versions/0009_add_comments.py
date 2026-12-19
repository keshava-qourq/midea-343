"""Add the comments table.

`comments` backs one row per comment posted on a photo (US-011, AC-034, AC-035): `text`
is bounded to the same length the API ever accepts (COMMENT_TEXT_COLUMN_LENGTH), and
`author_id`/`photo_id` are who posted it and what it is on, so deletion rights
(AC-036) and the photo-owner notification (AC-034) can be checked without another
query.

Revision ID: 0009
Revises: 0008
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "comments",
        sa.Column("id", sa.String(36), primary_key=True, nullable=False),
        sa.Column("photo_id", sa.String(36), sa.ForeignKey("photos.id"), nullable=False),
        sa.Column("author_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("text", sa.String(500), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_comments_photo_id", "comments", ["photo_id"])
    op.create_index("ix_comments_author_id", "comments", ["author_id"])


def downgrade() -> None:
    op.drop_index("ix_comments_author_id", table_name="comments")
    op.drop_index("ix_comments_photo_id", table_name="comments")
    op.drop_table("comments")
