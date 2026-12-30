from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app.constants import BuiltinStatus
from app.database import db
from app.models import Task
from app.services.brief_context import build_brief_context
from tests.builders import add_task

ZONE = "Europe/London"
MORNING = datetime(2026, 7, 14, 11, 0, tzinfo=ZoneInfo(ZONE))
EVENING = MORNING.replace(hour=18)


def due(user_id: int, end_at: str, **overrides: str) -> Task:
    start_at = datetime.fromisoformat(end_at) - timedelta(hours=1)
    return add_task(user_id, startAt=str(start_at), endAt=end_at, **overrides)


def completed(user_id: int, completed_at: str) -> Task:
    task = due(user_id, "2026-07-14 09:00:00")
    task.status = BuiltinStatus.DONE
    task.completed_at = datetime.fromisoformat(completed_at)
    db.session.commit()
    return task


def test_brief_mode_follows_local_evening_hour(user_id: int) -> None:
    before_six = EVENING - timedelta(minutes=1)

    assert not build_brief_context(user_id, ZONE, before_six).is_evening
    assert build_brief_context(user_id, ZONE, EVENING).is_evening


def test_tomorrow_is_filled_only_in_the_evening(user_id: int) -> None:
    task = due(user_id, "2026-07-15 10:00:00")

    assert build_brief_context(user_id, ZONE, MORNING).tomorrow == []
    assert build_brief_context(user_id, ZONE, EVENING).tomorrow == [task]


def test_completed_today_runs_from_local_midnight_to_now(user_id: int) -> None:
    completed(user_id, "2026-07-13 22:59:00")
    just_after_midnight = completed(user_id, "2026-07-13 23:01:00")
    completed(user_id, "2026-07-14 10:01:00")

    context = build_brief_context(user_id, ZONE, MORNING)

    assert context.completed_today == [just_after_midnight]


def test_overdue_is_capped_at_ten_oldest_first(user_id: int) -> None:
    oldest_first = [due(user_id, f"2026-07-{day:02} 09:00:00") for day in range(1, 13)]

    context = build_brief_context(user_id, ZONE, MORNING)

    assert context.overdue == oldest_first[:10]


def test_task_ids_cover_every_open_listed_task(user_id: int) -> None:
    listed = [
        due(user_id, "2026-07-13 10:00:00"),
        due(user_id, "2026-07-14 20:00:00"),
        due(user_id, "2026-07-15 10:00:00"),
    ]
    done = completed(user_id, "2026-07-14 08:00:00")
    add_task(user_id, startAt=None, endAt=None)

    context = build_brief_context(user_id, ZONE, EVENING)

    assert context.completed_today == [done]
    assert context.task_ids == {task.id for task in listed}
    assert context.undated_inbox_count == 1


def test_work_left_from_earlier_today_stays_in_today(user_id: int) -> None:
    for day in range(1, 12):
        due(user_id, f"2026-07-{day:02} 09:00:00")
    missed = due(user_id, "2026-07-14 09:00:00")

    context = build_brief_context(user_id, ZONE, MORNING)

    assert context.today == [missed]
    assert missed not in context.overdue


def test_a_task_ending_at_local_midnight_belongs_to_the_next_day(user_id: int) -> None:
    task = due(user_id, "2026-07-14 23:00:00")

    context = build_brief_context(user_id, ZONE, EVENING)

    assert context.today == []
    assert context.tomorrow == [task]


def test_tomorrow_includes_repeats_without_offering_their_ids(user_id: int) -> None:
    task = due(user_id, "2026-07-14 09:00:00", repeatBy="daily")

    context = build_brief_context(user_id, ZONE, EVENING)

    assert [occurrence.series_id for occurrence in context.tomorrow] == [task.id]
    assert context.task_ids == {task.id}
