from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any
from unittest import mock

import pytest
from flask import Flask
from flask.testing import FlaskClient

import app.services.review_service as review_service
from app.database import db
from app.models import User
from tests.builders import add_task

NOW = datetime(2026, 7, 14, 10, 0)
SECTIONS = ("completed", "slipped", "upcoming", "stale")


@pytest.fixture
def owner_id(app: Flask, session: FlaskClient) -> int:
    with app.app_context():
        return db.session.scalar(db.select(User.id))


def get_review(
    session: FlaskClient, path: str, zone: str = "Europe/London", **params: Any
) -> Any:
    query = {"zone": zone, **params}
    with mock.patch.object(review_service, "utc_now", return_value=NOW):
        return session.get(f"/api/review/weekly/{path}", query_string=query).get_json()


def create(app: Flask, user_id: int, **overrides: Any) -> int:
    with app.app_context():
        return add_task(user_id, **overrides).id


def due(app: Flask, user_id: int, end_at: str, **overrides: Any) -> int:
    start_at = datetime.fromisoformat(end_at) - timedelta(hours=1)
    return create(app, user_id, startAt=str(start_at), endAt=end_at, **overrides)


def done(app: Flask, user_id: int, completed_at: str) -> int:
    return due(
        app, user_id, "2026-07-01 09:00:00", status="Done", completedAt=completed_at
    )


def undated(app: Flask, user_id: int, age_days: int, **overrides: Any) -> int:
    created_at = str(NOW - timedelta(days=age_days))
    return create(
        app,
        user_id,
        startAt=None,
        endAt=None,
        createdAt=created_at,
        **overrides,
    )


def listed_ids(session: FlaskClient) -> dict[str, list[int]]:
    listed: dict[str, list[int]] = {}
    for name in SECTIONS:
        listed[name] = []
        for task in get_review(session, name)["tasks"]:
            listed[name].append(task["id"])
    return listed


def test_each_section_lists_only_its_own_tasks(
    app: Flask, session: FlaskClient, owner_id: int
) -> None:
    this_week = done(app, owner_id, "2026-07-08 09:00:00")
    done(app, owner_id, "2026-07-06 09:00:00")
    slipped = due(app, owner_id, "2026-07-13 09:00:00")
    earlier_today = due(app, owner_id, "2026-07-14 08:00:00")
    last_day = due(app, owner_id, "2026-07-20 20:00:00")
    due(app, owner_id, "2026-07-21 09:00:00")
    stale = undated(app, owner_id, 15)
    undated(app, owner_id, 13)
    project = session.post("/api/projects", json={"name": "Home"}).get_json()
    undated(app, owner_id, 15, projectId=project["id"])

    assert listed_ids(session) == {
        "completed": [this_week],
        "slipped": [slipped],
        "upcoming": [earlier_today, last_day],
        "stale": [stale],
    }


def test_trashed_and_other_users_tasks_are_never_listed(
    app: Flask,
    session: FlaskClient,
    owner_id: int,
    make_user: Callable[..., int],
) -> None:
    other_id = make_user(email="other@example.com")
    trashed = [
        done(app, owner_id, "2026-07-13 09:00:00"),
        due(app, owner_id, "2026-07-13 09:00:00"),
        due(app, owner_id, "2026-07-15 09:00:00"),
        undated(app, owner_id, 15),
    ]
    for task_id in trashed:
        session.delete(f"/api/tasks/{task_id}")
    done(app, other_id, "2026-07-13 09:00:00")
    due(app, other_id, "2026-07-13 09:00:00")
    due(app, other_id, "2026-07-15 09:00:00")
    undated(app, other_id, 15)

    assert listed_ids(session) == dict.fromkeys(SECTIONS, [])


def test_a_section_is_listed_a_page_at_a_time(
    app: Flask, session: FlaskClient, owner_id: int
) -> None:
    older = due(app, owner_id, "2026-07-12 09:00:00")
    newer = due(app, owner_id, "2026-07-13 09:00:00")

    first = get_review(session, "slipped", page=1, limit=1)
    second = get_review(session, "slipped", page=2, limit=1)

    assert (first["tasks"][0]["id"], second["tasks"][0]["id"]) == (older, newer)
    assert (first["totalTasks"], first["totalMinutes"], first["totalPages"]) == (
        2,
        120,
        2,
    )


def test_upcoming_days_count_each_of_the_next_seven_days(
    app: Flask, session: FlaskClient, owner_id: int
) -> None:
    due(app, owner_id, "2026-07-14 13:00:00")
    due(app, owner_id, "2026-07-14 14:00:00")

    days = get_review(session, "upcoming-days", "Pacific/Auckland")

    assert (days[0]["date"], days[-1]["date"], len(days)) == (
        "2026-07-14",
        "2026-07-20",
        7,
    )
    assert days[0] == {"date": "2026-07-14", "count": 0, "totalMinutes": 0}
    assert days[1] == {"date": "2026-07-15", "count": 2, "totalMinutes": 120}


def test_an_unknown_section_is_not_found(session: FlaskClient) -> None:
    assert session.get("/api/review/weekly/someday").status_code == 404
