"""Add tasks.status and give every project its To Do and Done columns.

Revision ID: 0017
Revises: 0016
"""

import sqlalchemy as sa
from alembic import op

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None

RENAME_PROTECTED_COLUMNS = sa.text(
    "UPDATE project_columns SET name = :name "
    "WHERE lower(name) = lower(:name) AND name <> :name"
)
ADD_TO_DO_COLUMNS = (
    sa.text(
        "CREATE TEMPORARY TABLE without_to_do ON COMMIT DROP AS "
        "SELECT id FROM projects WHERE id NOT IN "
        "(SELECT project_id FROM project_columns WHERE name = 'To Do')"
    ),
    sa.text(
        "UPDATE project_columns SET position = position + 1 "
        "WHERE project_id IN (SELECT id FROM without_to_do)"
    ),
    sa.text(
        "INSERT INTO project_columns (project_id, name, colour, on_drop, position) "
        "SELECT id, 'To Do', '#64748b', 'uncomplete', 0 FROM without_to_do"
    ),
)
ADD_DONE_COLUMNS = sa.text(
    "INSERT INTO project_columns (project_id, name, colour, on_drop, position) "
    "SELECT p.id, 'Done', '#10b981', 'complete', "
    "coalesce((SELECT max(position) + 1 FROM project_columns "
    "WHERE project_id = p.id), 0) "
    "FROM projects p WHERE p.id NOT IN "
    "(SELECT project_id FROM project_columns WHERE name = 'Done')"
)


def upgrade() -> None:
    op.add_column(
        "tasks",
        sa.Column("status", sa.String(50), server_default="To Do", nullable=False),
    )
    op.alter_column("project_columns", "status", nullable=True)
    for name in ("To Do", "Done"):
        op.execute(RENAME_PROTECTED_COLUMNS.bindparams(name=name))
    for statement in ADD_TO_DO_COLUMNS:
        op.execute(statement)
    op.execute(ADD_DONE_COLUMNS)
    op.execute("UPDATE tasks SET status = 'Done' WHERE is_completed")
    op.execute(
        "UPDATE tasks SET status = c.name FROM project_columns c "
        "WHERE tasks.column_id = c.id AND tasks.project_id = c.project_id "
        "AND tasks.is_completed IS NOT TRUE AND c.name <> 'Done'"
    )
    op.create_index(
        "idx_tasks_user_status", "tasks", ["user_id", "status", "completed_at"]
    )
    op.create_index(
        "idx_tasks_user_status_order",
        "tasks",
        ["user_id", "project_id", "status", "sort_order"],
    )


def downgrade() -> None:
    op.execute("UPDATE tasks SET is_completed = (status = 'Done')")
    op.execute(
        "UPDATE tasks SET column_id = (SELECT c.id FROM project_columns c "
        "WHERE c.project_id = tasks.project_id AND c.name = tasks.status) "
        "WHERE parent_id IS NULL"
    )
    op.execute("UPDATE project_columns SET status = name WHERE status IS NULL")
    op.alter_column("project_columns", "status", nullable=False)
    op.drop_index("idx_tasks_user_status_order", table_name="tasks")
    op.drop_index("idx_tasks_user_status", table_name="tasks")
    op.drop_column("tasks", "status")
