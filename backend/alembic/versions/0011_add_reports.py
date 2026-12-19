"""Add the reports table.

`reports` backs one row per report of a photo or comment (US-015, AC-045): exactly one
of `photo_id`/`comment_id` is set per row, matching ReportCreateRequest. `reason` is
optional (AC-045). A unique index on `(reporter_id, photo_id)` and another on
`(reporter_id, comment_id)` make a second report of the same item by the same reporter
fail at the database as well as in the service, so AC-046 holds even under a race.

Revision ID: 0011
Revises: 0010
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0011"
down_revision: str | None = "0010"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "reports",
        sa.Column("id", sa.String(36), primary_key=True, nullable=False),
        sa.Column("reporter_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("target_type", sa.String(16), nullable=False),
        sa.Column("photo_id", sa.String(36), sa.ForeignKey("photos.id"), nullable=True),
        sa.Column("comment_id", sa.String(36), sa.ForeignKey("comments.id"), nullable=True),
        sa.Column("reason", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_reports_reporter_id", "reports", ["reporter_id"])
    op.create_index("ix_reports_photo_id", "reports", ["photo_id"])
    op.create_index("ix_reports_comment_id", "reports", ["comment_id"])
    op.create_index(
        "ux_reports_reporter_photo",
        "reports",
        ["reporter_id", "photo_id"],
        unique=True,
        sqlite_where=sa.text("photo_id IS NOT NULL"),
        postgresql_where=sa.text("photo_id IS NOT NULL"),
    )
    op.create_index(
        "ux_reports_reporter_comment",
        "reports",
        ["reporter_id", "comment_id"],
        unique=True,
        sqlite_where=sa.text("comment_id IS NOT NULL"),
        postgresql_where=sa.text("comment_id IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index("ux_reports_reporter_comment", table_name="reports")
    op.drop_index("ux_reports_reporter_photo", table_name="reports")
    op.drop_index("ix_reports_comment_id", table_name="reports")
    op.drop_index("ix_reports_photo_id", table_name="reports")
    op.drop_index("ix_reports_reporter_id", table_name="reports")
    op.drop_table("reports")
