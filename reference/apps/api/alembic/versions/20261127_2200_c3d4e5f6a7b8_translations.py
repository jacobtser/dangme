"""translations

Revision ID: c3d4e5f6a7b8
Revises: b7e2c1a9d4f6
Create Date: 2026-11-27 22:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c3d4e5f6a7b8"
down_revision: str | Sequence[str] | None = "b7e2c1a9d4f6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create per-user translation history."""
    op.create_table(
        "translations",
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("direction", sa.String(length=16), nullable=False),
        sa.Column("source_text", sa.Text(), nullable=False),
        sa.Column("translated_text", sa.Text(), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=False),
        sa.Column("model_id", sa.String(length=256), nullable=True),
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
        sa.ForeignKeyConstraint(
            ["owner_id"], ["users.id"], name=op.f("fk_translations_owner_id_users")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_translations")),
    )
    op.create_index(op.f("ix_translations_owner_id"), "translations", ["owner_id"], unique=False)
    op.create_index(op.f("ix_translations_direction"), "translations", ["direction"], unique=False)


def downgrade() -> None:
    """Drop translation history."""
    op.drop_index(op.f("ix_translations_direction"), table_name="translations")
    op.drop_index(op.f("ix_translations_owner_id"), table_name="translations")
    op.drop_table("translations")
