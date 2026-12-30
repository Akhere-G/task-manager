from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class TaskQuery:
    project: int | None = None
    status: str | None = None
    priority: tuple[int, ...] | None = None
    label: tuple[int, ...] | None = None
    view: str | None = None
    group: str | None = None
    zone: str | None = None
    now: datetime | None = None
    search: str | None = None
    duration: str | None = None
    is_completed: str | bool | None = None
    start_date: str | datetime | None = None
    end_date: str | datetime | None = None
    completed_start: datetime | None = None
    completed_end: datetime | None = None
    created_before: datetime | None = None
    sort_by: str | None = None
    order: str | None = None
    limit: int | None = None
    page: int | None = None
    project_repeating: bool = False
