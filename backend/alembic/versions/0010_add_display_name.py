"""Add display_name to users.

Needed for US-012 (search users by username or name): `display_name` holds the
caller's chosen display name, set through PATCH /me/profile alongside their bio. NULL
until they set one. GET /search/users matches a search term against this column as
well as against `username` (AC-037).

Revision ID: 0010
Revises: 0009
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("display_name", sa.String(150), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "display_name")
