import re
from collections.abc import Iterable, Iterator
from datetime import datetime, time, timedelta
from typing import TYPE_CHECKING

from sqlalchemy import (
    ColumnElement,
    TextClause,
    and_,
    extract,
    func,
    insert,
    literal,
    or_,
    select,
)

from app.constants import BuiltinStatus
from app.database import db
from app.models import Project, Task, TaskLabel
from app.utils.dates import (
    as_aware_utc,
    as_naive_utc,
    get_zone,
    utc_now,
)
from app.utils.groups import group_clause
from app.utils.project_tree import descendant_ids
from app.utils.recurrence import next_occurrence
from app.utils.search import search_document
from app.utils.views import view_clause

if TYPE_CHECKING:
    from app.services.task_query import TaskQuery

Clause = ColumnElement[bool] | TextClause

MAX_SEARCH_LENGTH = 100
MAX_SEARCH_TERMS = 8
FULLTEXT_MIN_TERM_LENGTH = 3
SHORT_TASK_MINUTES = 30
DURATION_SECONDS = func.trunc(extract("epoch", Task.end_at - Task.start_at))
DURATION_MINUTES = func.trunc(DURATION_SECONDS / 60)
MAX_GHOSTS = 5000
MAX_OCCURRENCE_STEPS = 20000

GHOST_COPIED_FIELDS = (
    "title",
    "description",
    "project_id",
    "priority",
    "status",
    "created_at",
    "completed_at",
    "is_repeating",
    "repeat_by",
    "repeat_until",
    "repeat_interval",
    "repeat_days",
    "repeat_timezone",
    "user_id",
)


def live_tasks_of(user_id: int) -> ColumnElement[bool]:
    return and_(Task.user_id == user_id, Task.is_deleted.is_(False))


def top_level_tasks_of(user_id: int) -> ColumnElement[bool]:
    return and_(live_tasks_of(user_id), Task.parent_id.is_(None))


def parse_search(search: str | None) -> tuple[str, str] | None:
    cleaned = " ".join(str(search or "").split())[:MAX_SEARCH_LENGTH]
    terms = re.findall(r"\w+", cleaned)[:MAX_SEARCH_TERMS]
    if not terms:
        return None
    if all(len(term) >= FULLTEXT_MIN_TERM_LENGTH for term in terms):
        return "fulltext", " & ".join(f"{term}:*" for term in terms)
    return "like", cleaned


def _fulltext_clause(value: str) -> ColumnElement[bool]:
    return search_document(Task.title, Task.description).bool_op("@@")(
        func.to_tsquery("simple", value)
    )


def _like_clause(value: str) -> ColumnElement[bool]:
    escaped = value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{escaped}%"
    return or_(
        Task.title.ilike(pattern, escape="\\"),
        Task.description.ilike(pattern, escape="\\"),
    )


def build_search_clause(search: str | None) -> Clause | None:
    plan = parse_search(search)
    if plan is None:
        return None
    mode, value = plan
    return _fulltext_clause(value) if mode == "fulltext" else _like_clause(value)


def _completion_clause(is_completed: str | bool | None) -> Clause | None:
    if is_completed is None or is_completed == "all":
        return None
    if str(is_completed).lower() == "true":
        return Task.is_completed
    return ~Task.is_completed


def _date_range_clause(
    start_date: str | datetime | None, end_date: str | datetime | None
) -> Clause | None:
    if not start_date or not end_date:
        return None
    return Task.end_at.between(as_naive_utc(start_date), as_naive_utc(end_date))


def _completed_range_clause(
    completed_start: datetime | None, completed_end: datetime | None
) -> Clause | None:
    if not completed_start or not completed_end:
        return None
    return Task.completed_at.between(completed_start, completed_end)


def _created_before_clause(created_before: datetime | None) -> Clause | None:
    if not created_before:
        return None
    return Task.created_at < created_before


def _duration_clause(duration: str | None) -> Clause | None:
    if duration == "short_tasks":
        return DURATION_MINUTES <= SHORT_TASK_MINUTES
    if duration == "long_tasks":
        return DURATION_MINUTES > SHORT_TASK_MINUTES
    return None


def _project_and_descendants(user_id: int, project_id: int) -> set[int]:
    rows = db.session.execute(
        select(Project.id, Project.parent_id).where(Project.user_id == user_id)
    )
    parents = {child_id: parent_id for child_id, parent_id in rows}
    if project_id not in parents:
        return {project_id}
    return descendant_ids(parents, project_id)


def build_task_clauses(user_id: int, query: "TaskQuery") -> list[Clause]:
    clauses: list[Clause] = [top_level_tasks_of(user_id)]
    if query.project:
        projects = (
            {query.project}
            if query.status
            else _project_and_descendants(user_id, query.project)
        )
        clauses.append(Task.project_id.in_(projects))
    if query.status:
        clauses.append(Task.status == query.status)
    if query.label:
        labelled = select(TaskLabel.task_id).where(TaskLabel.label_id.in_(query.label))
        clauses.append(Task.id.in_(labelled))
    if query.priority:
        clauses.append(Task.priority.in_(query.priority))

    optional_clauses = (
        build_search_clause(query.search),
        _completion_clause(query.is_completed),
        _date_range_clause(query.start_date, query.end_date),
        _completed_range_clause(query.completed_start, query.completed_end),
        _created_before_clause(query.created_before),
        _duration_clause(query.duration),
        view_clause(query.view),
        group_clause(query.group, query.zone, query.now),
    )
    for clause in optional_clauses:
        if clause is not None:
            clauses.append(clause)
    return clauses


def snapshot(task: Task) -> Task:
    column_names = Task.__table__.columns.keys()
    return Task(**{name: getattr(task, name) for name in column_names})


def next_task_start(task: Task) -> datetime:
    return next_occurrence(
        task.start_at,
        task.repeat_by,  # type: ignore
        task.repeat_interval,
        task.repeat_days,
        get_zone(task.repeat_timezone),
    )


def _ghost(task: Task, start: datetime, end: datetime) -> Task:
    ghost = Task(
        **{name: getattr(task, name) for name in GHOST_COPIED_FIELDS},
        start_at=start,
        end_at=end,
        series_id=task.id,
    )
    ghost.id = f"ghost_{task.id}_{start:%Y%m%d}"  # type: ignore
    ghost.is_ghost = True  # type: ignore
    return ghost


def _repeat_until_end(task: Task) -> datetime:
    zone = get_zone(task.repeat_timezone)
    return as_naive_utc(datetime.combine(task.repeat_until, time.max, tzinfo=zone))


def _occurrences(
    task: Task, view_start: datetime, view_end: datetime
) -> Iterator[tuple[datetime, datetime]]:
    zone = get_zone(task.repeat_timezone)

    def advance(start: datetime, end: datetime) -> tuple[datetime, datetime]:
        next_start = next_occurrence(
            start,
            task.repeat_by,  # type: ignore
            task.repeat_interval,
            task.repeat_days,
            zone,
        )
        return next_start, next_start + (end - start)

    first_start = as_aware_utc(task.start_at)
    start, end = first_start, as_aware_utc(task.end_at)
    if task.repeat_until:
        repeat_until = as_aware_utc(_repeat_until_end(task))
    else:
        repeat_until = view_end

    steps = 0
    while start < view_start:
        start, end = advance(start, end)
        steps += 1
        if start >= repeat_until or steps >= MAX_OCCURRENCE_STEPS:
            return

    if start == first_start:
        start, end = advance(start, end)

    while start <= view_end and start <= repeat_until:
        yield start, end
        start, end = advance(start, end)


def with_repeating(
    tasks: list[Task],
    view_start: datetime | None,
    view_end: datetime | None,
    user_id: int,
    clauses: Iterable[Clause] = (),
) -> list[Task]:
    if view_start is None or view_end is None:
        return tasks
    view_start = as_aware_utc(view_start)
    view_end = as_aware_utc(view_end)
    repeating_tasks = db.session.scalars(
        select(Task).where(
            top_level_tasks_of(user_id),
            Task.is_repeating,
            or_(
                Task.repeat_until.is_(None),
                Task.repeat_until >= (view_start - timedelta(days=1)).date(),
            ),
            *clauses,
        )
    )

    ghosts = []
    for task in repeating_tasks:
        for start, end in _occurrences(task, view_start, view_end):
            ghosts.append(_ghost(task, start, end))
            if len(ghosts) >= MAX_GHOSTS:
                return [*tasks, *ghosts]
    return [*tasks, *ghosts]


def series_ends_before(task: Task, start: datetime) -> bool:
    return task.repeat_until is not None and _repeat_until_end(task) < start


def should_roll_series(task: Task, before: Task) -> bool:
    if not (task.is_repeating and task.is_completed and not before.is_completed):
        return False
    return not series_ends_before(task, next_task_start(task))


def _save_completed_occurrence(before: Task) -> Task:
    occurrence = Task(
        title=before.title,
        description=before.description,
        project_id=before.project_id,
        priority=before.priority,
        sort_order=before.sort_order,
        start_at=before.start_at,
        end_at=before.end_at,
        is_repeating=False,
        user_id=before.user_id,
        series_id=before.id,
        status=BuiltinStatus.DONE,
        completed_at=before.completed_at or utc_now(),
        created_at=before.created_at,
    )
    db.session.add(occurrence)
    return occurrence


def _copy_labels(source_id: int, target: Task) -> None:
    db.session.flush()
    db.session.execute(
        insert(TaskLabel).from_select(
            ["task_id", "label_id"],
            select(literal(target.id), TaskLabel.label_id).where(
                TaskLabel.task_id == source_id
            ),
        )
    )


def _move_to_next_occurrence(task: Task, before: Task) -> None:
    next_start = next_task_start(before)
    task.start_at = next_start
    task.end_at = next_start + (before.end_at - before.start_at)
    task.status = BuiltinStatus.TO_DO
    task.completed_at = None
    task.series_id = task.id
    task.created_at = utc_now()


def roll_series(task: Task, before: Task) -> None:
    occurrence = _save_completed_occurrence(before)
    _copy_labels(before.id, occurrence)
    _move_to_next_occurrence(task, before)
