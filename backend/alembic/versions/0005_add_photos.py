"""Add the photos table.

Needed for US-006 (upload a photo with a caption): `original_key` and `thumbnail_key`
hold storage keys (Amazon S3 in a deployed app), never a URL or a filesystem path
(app/services.py builds the URL a caller gets back). `status` starts at
`"processing"` and becomes `"completed"` once the background job has generated the
thumbnail and stripped EXIF location data (AC-019, AC-021, AC-022, NFR-007, NFR-008).

Revision ID: 0005
Revises: 0004
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "photos",
        sa.Column("id", sa.String(36), primary_key=True, nullable=False),
        sa.Column("owner_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("caption", sa.String(2200), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("content_type", sa.String(50), nullable=False),
        sa.Column("original_key", sa.String(255), nullable=False),
        sa.Column("thumbnail_key", sa.String(255), nullable=True),
        sa.Column("exif_stripped", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_photos_owner_id", "photos", ["owner_id"])


def downgrade() -> None:
    op.drop_index("ix_photos_owner_id", table_name="photos")
    op.drop_table("photos")
