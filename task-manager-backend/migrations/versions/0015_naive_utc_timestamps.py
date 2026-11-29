import sqlalchemy as sa
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None

ZONED_COLUMNS = sa.text(
    "SELECT table_name, column_name FROM information_schema.columns "
    "WHERE table_schema = current_schema() "
    "AND data_type = 'timestamp with time zone'"
)


def upgrade() -> None:
    for table, column in op.get_bind().execute(ZONED_COLUMNS).all():
        op.alter_column(
            table,
            column,
            type_=sa.TIMESTAMP(),
            postgresql_using=f"{column} AT TIME ZONE 'UTC'",
        )


def downgrade() -> None:
    pass
