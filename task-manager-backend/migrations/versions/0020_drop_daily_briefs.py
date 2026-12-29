import sqlalchemy as sa
from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_table("daily_briefs")


def downgrade() -> None:
    op.create_table(
        "daily_briefs",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer, nullable=False),
        sa.Column("brief_text", sa.Text, nullable=False),
        sa.Column("generated_date", sa.Date, nullable=False),
        sa.Column(
            "created_at", sa.TIMESTAMP, server_default=sa.text("CURRENT_TIMESTAMP")
        ),
        sa.UniqueConstraint("user_id", "generated_date", name="unique_user_day"),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_brief_user", ondelete="CASCADE"
        ),
    )
