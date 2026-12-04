"""users and job owner

Revision ID: f594e6a86c97
Revises: 14c1594ceb95
Create Date: 2026-11-27 01:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f594e6a86c97"
down_revision: str | Sequence[str] | None = "14c1594ceb95"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "users",
        sa.Column("clerk_sub", sa.String(length=128), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=True),
        sa.Column("display_name", sa.String(length=200), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
        sa.UniqueConstraint("clerk_sub", name=op.f("uq_users_clerk_sub")),
    )
    op.create_index(op.f("ix_users_clerk_sub"), "users", ["clerk_sub"], unique=True)
    op.add_column("jobs", sa.Column("owner_id", sa.Uuid(), nullable=True))
    op.create_index(op.f("ix_jobs_owner_id"), "jobs", ["owner_id"], unique=False)
    op.create_foreign_key(
        op.f("fk_jobs_owner_id_users"),
        "jobs",
        "users",
        ["owner_id"],
        ["id"],
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(op.f("fk_jobs_owner_id_users"), "jobs", type_="foreignkey")
    op.drop_index(op.f("ix_jobs_owner_id"), table_name="jobs")
    op.drop_column("jobs", "owner_id")
    op.drop_index(op.f("ix_users_clerk_sub"), table_name="users")
    op.drop_table("users")
