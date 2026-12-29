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
SECTIONS = ("completed", "slipped", "upcoming", "staleInbox")


@pytest.fixture
def owner_id(app: Flask, session: FlaskClient) -> int:
    with app.app_context():
        return db.session.scalar(db.select(User.id))


def get_review(session: FlaskClient, zone: str = "Europe/London") -> dict[str, Any]:
    with mock.patch.object(review_service, "utc_now", return_value=NOW):
        return session.get(f"/api/review/weekly?zone={zone}").get_json()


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


def listed_ids(review: dict[str, Any]) -> dict[str, list[int]]:
    return {name: [task["id"] for task in review[name]] for name in SECTIONS}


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

    review = get_review(session)

    assert listed_ids(review) == {
        "completed": [this_week],
        "slipped": [slipped],
        "upcoming": [earlier_today, last_day],
        "staleInbox": [stale],
    }
    assert [review[f"{name}Total"] for name in SECTIONS] == [1, 1, 2, 1]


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

    assert listed_ids(get_review(session)) == {name: [] for name in SECTIONS}


def test_upcoming_days_and_slipped_tasks_count_past_the_cap(
    app: Flask, session: FlaskClient, owner_id: int
) -> None:
    due(app, owner_id, "2026-07-14 13:00:00")
    due(app, owner_id, "2026-07-14 14:00:00")
    older = due(app, owner_id, "2026-07-12 09:00:00")
    newer = due(app, owner_id, "2026-07-13 09:00:00")

    with mock.patch.object(review_service, "MAX_REVIEW_TASKS", 1):
        review = get_review(session, "Pacific/Auckland")

    days = review["upcomingByDay"]
    assert [day["date"] for day in days] == [f"2026-07-{n}" for n in range(14, 21)]
    assert days[0] == {"date": "2026-07-14", "count": 0, "totalMinutes": 0}
    assert days[1] == {"date": "2026-07-15", "count": 2, "totalMinutes": 120}
    assert (len(review["upcoming"]), review["upcomingTotal"]) == (1, 2)
    assert [task["id"] for task in review["slipped"]] == [older]
    assert [task["id"] for task in review["slippedAll"]] == [older, newer]
    assert review["slippedAll"][0] == {
        "id": older,
        "startAt": "2026-07-12T08:00:00Z",
        "endAt": "2026-07-12T09:00:00Z",
        "repeatDays": None,
    }
