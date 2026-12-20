from collections.abc import Iterator

import pytest
from alembic import command

import migrate
from tests.db import connect


@pytest.fixture
def at_head(clean_tables: None) -> Iterator[None]:
    yield
    command.upgrade(migrate._config(), "head")


def test_tasks_get_a_status_and_every_project_gets_its_protected_columns(
    at_head: None,
) -> None:
    command.downgrade(migrate._config(), "0016")
    connection = connect()
    cursor = connection.cursor()

    def insert(statement: str, *values: object) -> int:
        cursor.execute(f"{statement} RETURNING id", values)
        return cursor.fetchone()[0]

    user_id = insert(
        "INSERT INTO users (first_name, last_name, email, password_hash) "
        "VALUES ('T', 'U', 'a@example.com', 'x')"
    )

    def project(name: str, *column_names: str) -> tuple[int, dict[str, int]]:
        project_id = insert(
            "INSERT INTO projects (user_id, name) VALUES (%s, %s)", user_id, name
        )
        columns = {
            column: insert(
                "INSERT INTO project_columns (project_id, name, status, position) "
                "VALUES (%s, %s, 'x', %s)",
                project_id,
                column,
                position,
            )
            for position, column in enumerate(column_names)
        }
        return project_id, columns

    work_id, work = project("Work", "QA Review", "In Progress", "done")
    home_id, _ = project("Home", "Todo", "Shipped")
    for title, column, is_completed in (
        ("finished in review", "QA Review", True),
        ("open in done", "done", False),
        ("open in review", "QA Review", False),
        ("no column", None, False),
    ):
        insert(
            "INSERT INTO tasks (user_id, project_id, column_id, title, is_completed) "
            "VALUES (%s, %s, %s, %s, %s)",
            user_id,
            work_id,
            work.get(column),
            title,
            is_completed,
        )
    insert(
        "INSERT INTO tasks (user_id, title, is_completed) VALUES (%s, 'inbox', true)",
        user_id,
    )

    command.upgrade(migrate._config(), "0017")

    cursor.execute("SELECT title, status FROM tasks")
    assert dict(cursor.fetchall()) == {
        "finished in review": "Done",
        "open in done": "To Do",
        "open in review": "QA Review",
        "no column": "To Do",
        "inbox": "Done",
    }
    cursor.execute("SELECT project_id, name FROM project_columns ORDER BY position, id")
    names: dict[int, list[str]] = {}
    for project_id, name in cursor.fetchall():
        names.setdefault(project_id, []).append(name)
    assert names == {
        work_id: ["To Do", "QA Review", "In Progress", "Done"],
        home_id: ["To Do", "Todo", "Shipped", "Done"],
    }
    connection.close()
