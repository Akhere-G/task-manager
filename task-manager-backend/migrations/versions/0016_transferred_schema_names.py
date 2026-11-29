import sqlalchemy as sa
from alembic import op

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None

IS_TRANSFERRED = sa.text("SELECT to_regtype('tasks_repeat_by') IS NOT NULL")

ENUM_NAMES = {
    "tasks_repeat_by": "repeat_by_enum",
    "project_columns_on_drop": "on_drop",
}

INDEX_NAMES = {
    "idx_16597_primary": "alembic_version_pkc",
    "idx_16602_primary": "daily_briefs_pkey",
    "idx_16614_primary": "labels_pkey",
    "idx_16624_primary": "notification_subscriptions_pkey",
    "idx_16637_primary": "notifications_pkey",
    "idx_16650_primary": "password_resets_pkey",
    "idx_16658_primary": "project_columns_pkey",
    "idx_16673_primary": "projects_pkey",
    "idx_16685_primary": "refresh_tokens_pkey",
    "idx_16692_primary": "task_labels_pkey",
    "idx_16698_primary": "task_reminders_pkey",
    "idx_16706_primary": "tasks_pkey",
    "idx_16730_primary": "users_pkey",
    "idx_16650_idx_password_resets_expires": "idx_password_resets_expires",
    "idx_16650_idx_password_resets_token_hash": "idx_password_resets_token_hash",
    "idx_16685_idx_refresh_tokens_expires": "idx_refresh_tokens_expires",
    "idx_16685_uq_refresh_tokens_token_hash": "uq_refresh_tokens_token_hash",
    "idx_16692_idx_task_labels_label": "idx_task_labels_label",
    "idx_16698_idx_task_reminders_fire_at": "idx_task_reminders_fire_at",
    "idx_16698_idx_task_reminders_task": "idx_task_reminders_task",
    "idx_16706_idx_tasks_parent": "idx_tasks_parent",
    "idx_16706_idx_tasks_user_column_order": "idx_tasks_user_column_order",
    "idx_16706_idx_tasks_user_completed": "idx_tasks_user_completed",
    "idx_16706_idx_tasks_user_deleted": "idx_tasks_user_deleted",
    "idx_16706_idx_tasks_user_end_at": "idx_tasks_user_end_at",
    "idx_16706_idx_tasks_user_order": "idx_tasks_user_order",
    "idx_16706_idx_tasks_user_priority_order": "idx_tasks_user_priority_order",
    "idx_16706_idx_tasks_user_project": "idx_tasks_user_project",
}

UNIQUE_CONSTRAINTS = (
    ("daily_briefs", "idx_16602_unique_user_day", "unique_user_day"),
    ("labels", "idx_16614_uq_labels_name", "uq_labels_name"),
    (
        "notification_subscriptions",
        "idx_16624_endpoint",
        "notification_subscriptions_endpoint_key",
    ),
    (
        "project_columns",
        "idx_16658_uq_project_columns_name",
        "uq_project_columns_name",
    ),
    ("projects", "idx_16673_uq_projects_name", "uq_projects_name"),
)

FOREIGN_KEY_NAMES = (
    ("labels", "labels_ibfk_1", "labels_user_id_fkey"),
    ("password_resets", "password_resets_ibfk_1", "password_resets_user_id_fkey"),
    ("project_columns", "project_columns_ibfk_1", "project_columns_project_id_fkey"),
    ("projects", "projects_ibfk_1", "projects_user_id_fkey"),
    ("projects", "projects_ibfk_2", "projects_parent_id_fkey"),
    ("refresh_tokens", "refresh_tokens_ibfk_1", "refresh_tokens_user_id_fkey"),
    ("task_labels", "task_labels_ibfk_1", "task_labels_task_id_fkey"),
    ("task_labels", "task_labels_ibfk_2", "task_labels_label_id_fkey"),
    ("task_reminders", "task_reminders_ibfk_1", "task_reminders_task_id_fkey"),
)

EXTRA_INDEXES = (
    ("notification_subscriptions", "idx_16624_fk_sub_user"),
    ("notifications", "idx_16637_fk_notif_user"),
    ("password_resets", "idx_16650_user_id"),
    ("projects", "idx_16673_parent_id"),
    ("refresh_tokens", "idx_16685_user_id"),
    ("tasks", "idx_16706_fk_tasks_column_id"),
    ("tasks", "idx_16706_fk_tasks_project_id"),
)


def upgrade() -> None:
    if not op.get_bind().scalar(IS_TRANSFERRED):
        return
    for old, new in ENUM_NAMES.items():
        op.execute(f"ALTER TYPE {old} RENAME TO {new}")
    for old, new in INDEX_NAMES.items():
        op.execute(f"ALTER INDEX {old} RENAME TO {new}")
    for table, index, name in UNIQUE_CONSTRAINTS:
        op.execute(
            f"ALTER TABLE {table} ADD CONSTRAINT {name} UNIQUE USING INDEX {index}"
        )
    for table, old, new in FOREIGN_KEY_NAMES:
        op.execute(f"ALTER TABLE {table} RENAME CONSTRAINT {old} TO {new}")
    for table, index in EXTRA_INDEXES:
        op.drop_index(index, table_name=table)
    _index_emails_ignoring_case()
    _index_task_search()
    op.create_check_constraint("ck_tasks_priority", "tasks", "priority BETWEEN 1 AND 4")


def _index_emails_ignoring_case() -> None:
    op.drop_index("idx_16730_email", table_name="users")
    op.create_index("uq_users_email", "users", [sa.text("lower(email)")], unique=True)


def _index_task_search() -> None:
    op.drop_index("idx_16706_idx_tasks_search", table_name="tasks")
    op.create_index(
        "idx_tasks_search",
        "tasks",
        [
            sa.text(
                "to_tsvector('simple', coalesce(title, '') || ' ' || "
                "coalesce(description, ''))"
            )
        ],
        postgresql_using="gin",
    )


def downgrade() -> None:
    pass
