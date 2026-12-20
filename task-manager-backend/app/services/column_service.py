from typing import Any

from sqlalchemy import func, select, update

from app.constants import DEFAULT_COLUMNS, PROTECTED_STATUSES, BuiltinStatus
from app.database import db
from app.exceptions import (
    ColumnLocked,
    ColumnNameTaken,
    ColumnNotFound,
    InvalidStatus,
    ProjectNotFound,
)
from app.models import Project, ProjectColumn, Task
from app.utils.ordering import follow_order


def _ensure_project_belongs_to(user_id: int, project_id: int) -> None:
    owned = db.session.scalar(
        select(Project.id).where(Project.user_id == user_id, Project.id == project_id)
    )
    if owned is None:
        raise ProjectNotFound()


def default_columns(project_id: int) -> list[ProjectColumn]:
    return [
        ProjectColumn(
            project_id=project_id,
            name=name,
            colour=colour,
            position=position,
        )
        for position, (name, colour) in enumerate(DEFAULT_COLUMNS)
    ]


def create_default_columns(project_id: int) -> None:
    db.session.add_all(default_columns(project_id))


def _columns_of(project_id: int) -> list[ProjectColumn]:
    stmt = (
        select(ProjectColumn)
        .where(ProjectColumn.project_id == project_id)
        .order_by(ProjectColumn.position, ProjectColumn.id)
    )
    return list(db.session.scalars(stmt))


def list_columns(user_id: int, project_id: int) -> list[ProjectColumn]:
    _ensure_project_belongs_to(user_id, project_id)
    return _columns_of(project_id)


def get_column(user_id: int, column_id: int) -> ProjectColumn:
    column = db.session.scalar(
        select(ProjectColumn)
        .join(Project, Project.id == ProjectColumn.project_id)
        .where(Project.user_id == user_id, ProjectColumn.id == column_id)
    )
    if column is None:
        raise ColumnNotFound()
    return column


def statuses_of(project_id: int | None) -> set[str]:
    if project_id is None:
        return set(BuiltinStatus)
    return set(
        db.session.scalars(
            select(ProjectColumn.name).where(ProjectColumn.project_id == project_id)
        )
    )


def ensure_status_in_project(status: str, project_id: int | None) -> None:
    if status not in PROTECTED_STATUSES and status not in statuses_of(project_id):
        raise InvalidStatus()


def _check_name_free(project_id: int, name: str, except_id: int | None = None) -> None:
    stmt = select(ProjectColumn.id).where(
        ProjectColumn.project_id == project_id,
        func.lower(ProjectColumn.name) == name.lower(),
    )
    if except_id is not None:
        stmt = stmt.where(ProjectColumn.id != except_id)
    if db.session.scalar(stmt) is not None:
        raise ColumnNameTaken()


def create_column(user_id: int, project_id: int, data: dict[str, Any]) -> ProjectColumn:
    _ensure_project_belongs_to(user_id, project_id)
    _check_name_free(project_id, data["name"])
    last_position = db.session.scalar(
        select(func.max(ProjectColumn.position)).where(
            ProjectColumn.project_id == project_id
        )
    )
    column = ProjectColumn(
        **data,
        project_id=project_id,
        position=0 if last_position is None else last_position + 1,
    )
    db.session.add(column)
    db.session.commit()
    return column


def ensure_not_protected(column: ProjectColumn) -> None:
    if column.name in PROTECTED_STATUSES:
        raise ColumnLocked()


def _rename_statuses(column: ProjectColumn, name: str) -> None:
    ensure_not_protected(column)
    _check_name_free(column.project_id, name, except_id=column.id)
    db.session.execute(
        update(Task)
        .where(Task.project_id == column.project_id, Task.status == column.name)
        .values(status=name)
    )


def update_column(user_id: int, column_id: int, data: dict[str, Any]) -> ProjectColumn:
    column = get_column(user_id, column_id)
    name = data.get("name", column.name)
    if name != column.name:
        _rename_statuses(column, name)
    for field, value in data.items():
        setattr(column, field, value)
    db.session.commit()
    return column


def reorder_columns(
    user_id: int, project_id: int, column_ids: list[int]
) -> list[ProjectColumn]:
    columns = list_columns(user_id, project_id)
    by_id = {column.id: column for column in columns}
    ordered = follow_order(column_ids, [column.id for column in columns])
    for position, column_id in enumerate(ordered):
        by_id[column_id].position = position
    db.session.commit()
    return [by_id[column_id] for column_id in ordered]
