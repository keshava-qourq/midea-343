"""Add the follows table.

Needed for US-005 (public profile follower/following counts, AC-016) and later US-008
(follow/unfollow). `follower_id` follows `followee_id`; the composite primary key means
a pair can exist at most once.

Revision ID: 0007
Revises: 0006
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "follows",
        sa.Column("follower_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("followee_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("follower_id", "followee_id"),
    )
    op.create_index("ix_follows_followee_id", "follows", ["followee_id"])
    op.create_index("ix_follows_follower_id", "follows", ["follower_id"])


def downgrade() -> None:
    op.drop_index("ix_follows_follower_id", table_name="follows")
    op.drop_index("ix_follows_followee_id", table_name="follows")
    op.drop_table("follows")
