"""Add the profile fields to users.

Needed for US-004 (edit avatar and bio): `bio` holds the caller's bio text, limited to
BIO_COLUMN_LENGTH, matching schemas.BIO_MAX_LENGTH (AC-014). `avatar_key` holds the
storage key of the uploaded avatar in Amazon S3 (app/services.py builds the URL a
caller gets back), never a URL or a filesystem path, the same convention as
`photos.original_key`; it is NULL until the user has uploaded one (AC-015).
`avatar_content_type` records how to serve those bytes back.

Revision ID: 0006
Revises: 0005
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("bio", sa.String(1000), nullable=False, server_default=""),
    )
    op.add_column("users", sa.Column("avatar_key", sa.String(255), nullable=True))
    op.add_column("users", sa.Column("avatar_content_type", sa.String(50), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "avatar_content_type")
    op.drop_column("users", "avatar_key")
    op.drop_column("users", "bio")
