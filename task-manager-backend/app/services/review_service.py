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


def _upcoming_by_day(
    tasks: list[Task], first_day: date, zone: tzinfo
) -> list[dict[str, Any]]:
    days = [first_day + timedelta(days=offset) for offset in range(REVIEW_DAYS)]
    minutes_by_day: dict[date, list[int]] = {day: [] for day in days}
    for task in tasks:
        day = as_aware_utc(task.end_at).astimezone(zone).date()
        minutes_by_day[day].append(task_minutes(task))
    return [
        {"date": day, "count": len(minutes), "totalMinutes": sum(minutes)}
        for day, minutes in minutes_by_day.items()
    ]


def weekly_review(
    user_id: int, timezone_name: str | None, now: datetime | None = None
) -> dict[str, Any]:
    now = as_naive_utc(now) if now else utc_now()
    zone = get_zone(timezone_name)
    local_now = as_aware_utc(now).astimezone(zone)
    other_days = timedelta(days=REVIEW_DAYS - 1)
    today_start, _ = local_day_bounds(timezone_name, now)
    completed_start, _ = local_day_bounds(timezone_name, local_now - other_days)
    _, upcoming_end = local_day_bounds(timezone_name, local_now + other_days)

    completed = get_all_tasks(
        user_id,
        TaskQuery(
            is_completed=True,
            completed_start=completed_start,
            completed_end=now,
            sort_by="completed_at",
            order="desc",
            limit=MAX_REVIEW_TASKS,
        ),
    )
    slipped = get_all_tasks(
        user_id,
        TaskQuery(
            group="overdue",
            zone=timezone_name,
            now=today_start,
            sort_by="end_at",
            limit=MAX_REVIEW_TASKS,
        ),
    )
    upcoming = get_all_tasks(
        user_id,
        TaskQuery(
            is_completed=False,
            start_date=today_start,
            end_date=upcoming_end - timedelta(microseconds=1),
            sort_by="end_at",
        ),
    )
    stale_inbox = get_all_tasks(
        user_id,
        TaskQuery(
            view="inbox",
            group="undated",
            zone=timezone_name,
            now=now,
            created_before=now - timedelta(days=STALE_INBOX_DAYS),
            limit=MAX_REVIEW_TASKS,
        ),
    )

    return {
        "completed": completed["tasks"],
        "completedTotal": completed["total_tasks"],
        "slipped": slipped["tasks"],
        "slippedTotal": slipped["total_tasks"],
        "upcoming": upcoming["tasks"][:MAX_REVIEW_TASKS],
        "upcomingTotal": upcoming["total_tasks"],
        "upcomingByDay": _upcoming_by_day(upcoming["tasks"], local_now.date(), zone),
        "staleInbox": stale_inbox["tasks"],
        "staleInboxTotal": stale_inbox["total_tasks"],
    }
