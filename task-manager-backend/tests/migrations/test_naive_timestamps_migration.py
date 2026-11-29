from collections.abc import Iterator
from datetime import datetime

import pytest
from alembic import command

import migrate
from tests.db import connect


@pytest.fixture
def at_head(clean_tables: None) -> Iterator[None]:
    yield
    command.upgrade(migrate._config(), "head")


def test_zoned_columns_become_naive_utc(at_head: None) -> None:
    command.downgrade(migrate._config(), "0014")
    with connect() as connection, connection.cursor() as cursor:
        cursor.execute(
            "ALTER TABLE tasks ALTER COLUMN start_at TYPE timestamptz "
            "USING start_at AT TIME ZONE 'UTC'"
        )
        cursor.execute(
            "INSERT INTO users (first_name, last_name, email, password_hash) "
            "VALUES ('T', 'U', 'z@example.com', 'x') RETURNING id"
        )
        user_id = cursor.fetchone()[0]
        cursor.execute(
            "INSERT INTO tasks (user_id, title, start_at) "
            "VALUES (%s, 'zoned', '2026-07-02 11:00:00+01')",
            (user_id,),
        )

        command.upgrade(migrate._config(), "head")

        cursor.execute("SELECT start_at FROM tasks WHERE title = 'zoned'")
        assert cursor.fetchone()[0] == datetime(2026, 7, 2, 10, 0)
