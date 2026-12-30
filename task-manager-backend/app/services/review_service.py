from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta, tzinfo
from typing import Any

from app.models import Task
from app.services.task_listing import get_all_tasks, task_minutes
from app.services.task_query import TaskQuery
from app.utils.dates import (
    as_aware_utc,
    as_naive_utc,
    get_zone,
    local_day_bounds,
    utc_now,
)

REVIEW_DAYS = 7
STALE_INBOX_DAYS = 14
MAX_REVIEW_TASKS = 50


@dataclass(slots=True, frozen=True)
class ReviewWindow:
    zone_name: str | None
    zone: tzinfo
    now: datetime
    today: date
    today_start: datetime
    completed_start: datetime
    upcoming_end: datetime


def review_window(
    timezone_name: str | None, now: datetime | None = None
) -> ReviewWindow:
    now = as_naive_utc(now) if now else utc_now()
    zone = get_zone(timezone_name)
    local_now = as_aware_utc(now).astimezone(zone)
    other_days = timedelta(days=REVIEW_DAYS - 1)
    today_start, _ = local_day_bounds(timezone_name, now)
    completed_start, _ = local_day_bounds(timezone_name, local_now - other_days)
    _, upcoming_end = local_day_bounds(timezone_name, local_now + other_days)
    return ReviewWindow(
        zone_name=timezone_name,
        zone=zone,
        now=now,
        today=local_now.date(),
        today_start=today_start,
        completed_start=completed_start,
        upcoming_end=upcoming_end,
    )


def _completed_query(window: ReviewWindow) -> TaskQuery:
    return TaskQuery(
        is_completed=True,
        completed_start=window.completed_start,
        completed_end=window.now,
        sort_by="completed_at",
        order="desc",
    )


def _slipped_query(window: ReviewWindow) -> TaskQuery:
    return TaskQuery(
        group="overdue",
        zone=window.zone_name,
        now=window.today_start,
        sort_by="end_at",
    )


def _upcoming_query(window: ReviewWindow) -> TaskQuery:
    return TaskQuery(
        is_completed=False,
        start_date=window.today_start,
        end_date=window.upcoming_end - timedelta(microseconds=1),
        sort_by="end_at",
    )


def _stale_query(window: ReviewWindow) -> TaskQuery:
    return TaskQuery(
        view="inbox",
        group="undated",
        zone=window.zone_name,
        now=window.now,
        created_before=window.now - timedelta(days=STALE_INBOX_DAYS),
    )


SECTION_QUERIES: dict[str, Callable[[ReviewWindow], TaskQuery]] = {
    "completed": _completed_query,
    "slipped": _slipped_query,
    "upcoming": _upcoming_query,
    "stale": _stale_query,
}


def _upcoming_by_day(tasks: list[Task], window: ReviewWindow) -> list[dict[str, Any]]:
    minutes_by_day: dict[date, list[int]] = {}
    for offset in range(REVIEW_DAYS):
        minutes_by_day[window.today + timedelta(days=offset)] = []
    for task in tasks:
        day = as_aware_utc(task.end_at).astimezone(window.zone).date()
        minutes_by_day[day].append(task_minutes(task))
    review_days = []
    for day, minutes in minutes_by_day.items():
        review_days.append(
            {"date": day, "count": len(minutes), "totalMinutes": sum(minutes)}
        )
    return review_days


def review_section(
    user_id: int,
    section: str,
    timezone_name: str | None,
    page: int,
    limit: int,
) -> dict[str, Any]:
    query = SECTION_QUERIES[section](review_window(timezone_name))
    return get_all_tasks(user_id, replace(query, page=page, limit=limit))


def upcoming_days(user_id: int, timezone_name: str | None) -> list[dict[str, Any]]:
    window = review_window(timezone_name)
    upcoming = get_all_tasks(user_id, _upcoming_query(window))
    return _upcoming_by_day(upcoming["tasks"], window)


def _first_tasks(user_id: int, query: TaskQuery) -> dict[str, Any]:
    return get_all_tasks(user_id, replace(query, limit=MAX_REVIEW_TASKS))


def weekly_review(user_id: int, timezone_name: str | None) -> dict[str, Any]:
    window = review_window(timezone_name)
    completed = _first_tasks(user_id, _completed_query(window))
    slipped = _first_tasks(user_id, _slipped_query(window))
    upcoming = get_all_tasks(user_id, _upcoming_query(window))
    stale_inbox = _first_tasks(user_id, _stale_query(window))
    return {
        "completed": completed["tasks"],
        "completedTotal": completed["total_tasks"],
        "slipped": slipped["tasks"],
        "slippedTotal": slipped["total_tasks"],
        "upcoming": upcoming["tasks"][:MAX_REVIEW_TASKS],
        "upcomingTotal": upcoming["total_tasks"],
        "upcomingByDay": _upcoming_by_day(upcoming["tasks"], window),
        "staleInbox": stale_inbox["tasks"],
        "staleInboxTotal": stale_inbox["total_tasks"],
    }
