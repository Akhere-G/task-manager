from sqlalchemy import select

from app.database import db
from app.exceptions import InvalidColumn, TaskNotFound
from app.models import Task
from app.services.column_service import ensure_not_protected, get_column
from app.services.order_service import place_task
from app.services.task_service import (
    apply_task_trash,
    apply_task_update,
    get_task,
)
from app.utils.task_utils import top_level_tasks_of


def apply_move_to_status(
    user_id: int,
    task_id: int,
    status: str,
    after_id: int | None,
    before_id: int | None,
) -> Task:
    task = get_task(user_id, task_id, lock=True)
    if task.parent_id is not None:
        raise TaskNotFound(task_id)
    if after_id is not None or before_id is not None:
        place_task(user_id, task, after_id, before_id)
    return apply_task_update(user_id, task_id, {"status": status})


def move_task_to_status(
    user_id: int,
    task_id: int,
    status: str,
    after_id: int | None,
    before_id: int | None,
) -> Task:
    task = apply_move_to_status(user_id, task_id, status, after_id, before_id)
    db.session.commit()
    return task


def delete_column(user_id: int, column_id: int, move_to_id: int | None) -> None:
    column = get_column(user_id, column_id)
    ensure_not_protected(column)
    target = None if move_to_id is None else get_column(user_id, move_to_id)
    if target is not None:
        if target.id == column.id:
            raise InvalidColumn("Choose a different column for its tasks.")
        if target.project_id != column.project_id:
            raise InvalidColumn()
    stmt = select(Task.id).where(
        top_level_tasks_of(user_id),
        Task.project_id == column.project_id,
        Task.status == column.name,
    )
    for task_id in db.session.scalars(stmt).all():
        if target is None:
            apply_task_trash(user_id, task_id)
        else:
            apply_task_update(user_id, task_id, {"status": target.name})
    db.session.delete(column)
    db.session.commit()
