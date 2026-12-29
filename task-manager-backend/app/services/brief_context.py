from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from app.models import Task
from app.services.project_service import project_paths
from app.services.stats_service import get_brief_stats
from app.services.task_listing import get_all_tasks
from app.services.task_query import TaskQuery
from app.utils.dates import (
    as_aware_utc,
    as_naive_utc,
    get_zone,
    local_day_bounds,
    utc_now,
)

EVENING_HOUR = 18
MAX_OVERDUE_IN_BRIEF = 10


@dataclass(slots=True, frozen=True)
class BriefContext:
    now: datetime
    is_evening: bool
    today: list[Task]
    completed_today: list[Task]
    overdue: list[Task]
    tomorrow: list[Task]
    undated_inbox_count: int
    stats: dict[str, Any]
    paths: dict[int, str]

    @property
    def task_ids(self) -> set[int]:
        listed = [*self.today, *self.completed_today, *self.overdue, *self.tomorrow]
        return {task.id for task in listed if isinstance(task.id, int)}


def _list_tasks(user_id: int, query: TaskQuery) -> list[Task]:
    return get_all_tasks(user_id, query)["tasks"]


def _open_tasks_between(user_id: int, start: datetime, end: datetime) -> list[Task]:
    query = TaskQuery(
        start_date=start,
        end_date=end - timedelta(microseconds=1),
        is_completed=False,
        project_repeating=True,
    )
    return _list_tasks(user_id, query)


def build_brief_context(
    user_id: int, timezone_name: str | None, now: datetime | None = None
) -> BriefContext:
    now = as_naive_utc(now) if now else utc_now()
    local_now = as_aware_utc(now).astimezone(get_zone(timezone_name))
    is_evening = local_now.hour >= EVENING_HOUR
    day_start, day_end = local_day_bounds(timezone_name, now)

    completed_today = TaskQuery(
        is_completed=True, completed_start=day_start, completed_end=now
    )
    overdue = TaskQuery(
        group="overdue",
        zone=timezone_name,
        now=day_start,
        sort_by="end_at",
        limit=MAX_OVERDUE_IN_BRIEF,
    )
    undated_inbox = TaskQuery(
        view="inbox", group="undated", zone=timezone_name, now=now, limit=1
    )

    tomorrow = []
    if is_evening:
        _, day_after = local_day_bounds(timezone_name, day_end)
        tomorrow = _open_tasks_between(user_id, day_end, day_after)

    return BriefContext(
        now=local_now,
        is_evening=is_evening,
        today=_open_tasks_between(user_id, day_start, day_end),
        completed_today=_list_tasks(user_id, completed_today),
        overdue=_list_tasks(user_id, overdue),
        tomorrow=tomorrow,
        undated_inbox_count=get_all_tasks(user_id, undated_inbox)["total_tasks"],
        stats=get_brief_stats(user_id),
        paths=project_paths(user_id),
    )
