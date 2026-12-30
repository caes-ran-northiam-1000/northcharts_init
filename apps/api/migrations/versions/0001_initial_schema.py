"""Initial schema: projects and named versions.

Revision ID: 0001
Revises:
Create Date: 2026-12-23
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "projects",
        sa.Column("id", sa.String(26), primary_key=True),
        sa.Column("owner_id", sa.String(64), nullable=False, server_default="local"),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(500), nullable=True),
        sa.Column("revision", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("draft_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.String(20), nullable=False),
        sa.Column("updated_at", sa.String(20), nullable=False),
        sa.Column("deleted_at", sa.String(20), nullable=True),
    )
    op.create_index("idx_projects_owner_updated", "projects", ["owner_id", "updated_at"])

    op.create_table(
        "project_versions",
        sa.Column("id", sa.String(26), primary_key=True),
        sa.Column(
            "project_id",
            sa.String(26),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("label", sa.String(120), nullable=False),
        sa.Column("note", sa.String(500), nullable=True),
        sa.Column("snapshot_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.String(20), nullable=False),
    )
    op.create_index("idx_versions_project", "project_versions", ["project_id", "created_at"])


def downgrade() -> None:
    op.drop_index("idx_versions_project", table_name="project_versions")
    op.drop_table("project_versions")
    op.drop_index("idx_projects_owner_updated", table_name="projects")
    op.drop_table("projects")
