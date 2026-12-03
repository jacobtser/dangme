"""translation corrections

Revision ID: b7e2c1a9d4f6
Revises: f594e6a86c97
Create Date: 2026-11-27 15:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b7e2c1a9d4f6"
down_revision: str | Sequence[str] | None = "f594e6a86c97"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create the moderated translation-correction queue."""
    op.create_table(
        "translation_corrections",
        sa.Column("direction", sa.String(length=16), nullable=False),
        sa.Column("source_text", sa.Text(), nullable=False),
        sa.Column("source_hash", sa.String(length=64), nullable=False),
        sa.Column("proposed_text", sa.Text(), nullable=False),
        sa.Column(
            "status",
            sa.Enum("pending", "approved", "rejected", name="correction_status"),
            nullable=False,
        ),
        sa.Column("submitter_note", sa.Text(), nullable=True),
        sa.Column("idempotency_key", sa.String(length=128), nullable=False),
        sa.Column("submitter_id", sa.Uuid(), nullable=False),
        sa.Column("reviewer_id", sa.Uuid(), nullable=True),
        sa.Column("review_note", sa.Text(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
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
        sa.PrimaryKeyConstraint("id", name=op.f("pk_translation_corrections")),
        sa.UniqueConstraint(
            "idempotency_key", name=op.f("uq_translation_corrections_idempotency_key")
        ),
    )
    op.create_index(
        op.f("ix_translation_corrections_direction"),
        "translation_corrections",
        ["direction"],
        unique=False,
    )
    op.create_index(
        op.f("ix_translation_corrections_source_hash"),
        "translation_corrections",
        ["source_hash"],
        unique=False,
    )
    op.create_index(
        op.f("ix_translation_corrections_status"),
        "translation_corrections",
        ["status"],
        unique=False,
    )
    op.create_index(
        op.f("ix_translation_corrections_submitter_id"),
        "translation_corrections",
        ["submitter_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_translation_corrections_reviewer_id"),
        "translation_corrections",
        ["reviewer_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_translation_corrections_status_direction"),
        "translation_corrections",
        ["status", "direction"],
        unique=False,
    )
    op.create_index(
        op.f("ix_translation_corrections_direction_source_hash"),
        "translation_corrections",
        ["direction", "source_hash"],
        unique=False,
    )
    op.create_foreign_key(
        op.f("fk_translation_corrections_submitter_id_users"),
        "translation_corrections",
        "users",
        ["submitter_id"],
        ["id"],
    )
    op.create_foreign_key(
        op.f("fk_translation_corrections_reviewer_id_users"),
        "translation_corrections",
        "users",
        ["reviewer_id"],
        ["id"],
    )


def downgrade() -> None:
    """Drop the correction queue."""
    op.drop_constraint(
        op.f("fk_translation_corrections_reviewer_id_users"),
        "translation_corrections",
        type_="foreignkey",
    )
    op.drop_constraint(
        op.f("fk_translation_corrections_submitter_id_users"),
        "translation_corrections",
        type_="foreignkey",
    )
    op.drop_index(
        op.f("ix_translation_corrections_direction_source_hash"),
        table_name="translation_corrections",
    )
    op.drop_index(
        op.f("ix_translation_corrections_status_direction"),
        table_name="translation_corrections",
    )
    op.drop_index(
        op.f("ix_translation_corrections_reviewer_id"),
        table_name="translation_corrections",
    )
    op.drop_index(
        op.f("ix_translation_corrections_submitter_id"),
        table_name="translation_corrections",
    )
    op.drop_index(op.f("ix_translation_corrections_status"), table_name="translation_corrections")
    op.drop_index(
        op.f("ix_translation_corrections_source_hash"),
        table_name="translation_corrections",
    )
    op.drop_index(
        op.f("ix_translation_corrections_direction"),
        table_name="translation_corrections",
    )
    op.drop_table("translation_corrections")
    sa.Enum(name="correction_status").drop(op.get_bind(), checkfirst=False)
