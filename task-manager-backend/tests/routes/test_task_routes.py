from collections.abc import Callable
from typing import Any

from flask.testing import FlaskClient
from werkzeug.test import TestResponse

from tests.builders import MONDAY, TUESDAY, Slot, reschedule_body


def create_daily_task(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> int:
    response = session.post(
        "/api/tasks",
        json=task_payload(
            startAt="2026-03-02 09:00:00", endAt="2026-03-02 10:00:00", repeatBy="daily"
        ),
    )
    assert response.status_code == 201
    return response.get_json()["id"]


def complete(session: FlaskClient, task_id: int, **extra: Any) -> TestResponse:
    return session.patch(
        f"/api/tasks/{task_id}",
        json={"status": "Done", "completedAt": "2026-03-02 10:30:00", **extra},
    )


def all_tasks(session: FlaskClient) -> list[dict[str, Any]]:
    return session.get("/api/tasks?is_completed=all").get_json()["tasks"]


def test_completing_a_repeating_task_records_it_and_moves_to_the_next_day(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = create_daily_task(session, task_payload)

    assert complete(session, task_id).status_code == 200

    tasks = {t["id"]: t for t in all_tasks(session)}
    assert len(tasks) == 2
    assert tasks[task_id]["status"] == "To Do"
    assert tasks[task_id]["isCompleted"] is False
    assert tasks[task_id]["startAt"].startswith("2026-03-03T09:00")
    history = [t for t in tasks.values() if t["id"] != task_id][0]
    assert history["status"] == "Done"
    assert history["isCompleted"] is True
    assert history["startAt"].startswith("2026-03-02T09:00")


def test_end_time_is_checked_against_the_stored_start_time(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = session.post("/api/tasks", json=task_payload()).get_json()["id"]

    response = session.patch(
        f"/api/tasks/{task_id}", json={"endAt": "2026-03-02 09:00:00"}
    )

    assert response.status_code == 400
    assert "endAt" in response.get_json()["errors"]


def test_completing_without_a_timestamp_still_records_when(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = session.post("/api/tasks", json=task_payload()).get_json()["id"]

    done = session.patch(f"/api/tasks/{task_id}", json={"status": "Done"}).get_json()
    assert done["isCompleted"] is True and done["completedAt"].endswith("Z")

    undone = session.patch(f"/api/tasks/{task_id}", json={"status": "To Do"}).get_json()
    assert undone["completedAt"] is None


def test_status_is_the_only_way_to_complete_and_must_name_a_column(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = session.post("/api/tasks", json=task_payload()).get_json()["id"]

    for body, field in (
        ({"isCompleted": True}, "isCompleted"),
        ({"status": "done"}, "status"),
        ({"columnId": 1}, "columnId"),
    ):
        response = session.patch(f"/api/tasks/{task_id}", json=body)
        assert response.status_code == 400
        assert field in response.get_json()["errors"]


def test_a_task_moved_to_a_project_without_its_status_goes_back_to_to_do(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    def add_project(name: str, *columns: str) -> int:
        project_id = session.post("/api/projects", json={"name": name}).get_json()["id"]
        for column in columns:
            session.post(f"/api/projects/{project_id}/columns", json={"name": column})
        return project_id

    work = add_project("Work", "Review")
    task_id = session.post(
        "/api/tasks", json=task_payload(projectId=work, status="Review")
    ).get_json()["id"]

    def move(project_id: int) -> str:
        return session.patch(
            f"/api/tasks/{task_id}", json={"projectId": project_id}
        ).get_json()["status"]

    assert move(add_project("Home", "Review")) == "Review"
    assert move(add_project("Errands")) == "To Do"


def test_bulk_import_fixes_completion_and_repeat_flags(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    response = session.post(
        "/api/tasks/bulk",
        json=[
            task_payload(status="Done"),
            task_payload(completedAt="2026-03-02 10:30:00"),
            task_payload(repeatBy="weekly"),
        ],
    )
    assert response.status_code == 201

    tasks = all_tasks(session)
    by_completion = {t["isCompleted"]: t for t in tasks}
    assert by_completion[True]["completedAt"] is not None
    assert by_completion[False]["completedAt"] is None
    assert any(t["isRepeating"] for t in tasks)


def test_bulk_create_treats_a_null_created_at_as_not_given(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    response = session.post(
        "/api/tasks/bulk", json=[task_payload(createdAt=None, title="Step 1")]
    )

    assert response.status_code == 201
    assert all_tasks(session)[0]["createdAt"] is not None


def test_bulk_validation_errors_are_listed_per_task(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    response = session.post(
        "/api/tasks/bulk",
        json=[task_payload(), task_payload(projectId="nope", title="")],
    )

    assert response.status_code == 400
    errors = response.get_json()["errors"]
    assert errors[0] == {} and set(errors[1]) == {"title", "projectId"}


def test_a_bulk_import_is_capped(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    response = session.post("/api/tasks/bulk", json=[task_payload()] * 501)

    assert response.status_code == 400


def test_a_task_can_be_created_read_edited_and_deleted(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    created = session.post("/api/tasks", json=task_payload(title="  Trim me  "))
    assert created.status_code == 201
    task = created.get_json()
    assert (task["title"], task["startAt"]) == ("Trim me", "2026-03-02T10:00:00Z")
    assert task["seriesId"] == task["id"]

    assert session.get(f"/api/tasks/{task['id']}").get_json() == task

    edited = session.patch(f"/api/tasks/{task['id']}", json={"title": "Edited"})
    assert edited.get_json()["title"] == "Edited"

    assert session.delete(f"/api/tasks/{task['id']}").status_code == 200
    assert session.get(f"/api/tasks/{task['id']}").status_code == 404


def test_bad_list_filters_are_a_400(session: FlaskClient) -> None:
    assert session.get("/api/tasks?start_date=2026-03-01").status_code == 400


def test_projecting_a_repeating_task_adds_ghost_occurrences(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = create_daily_task(session, task_payload)

    response = session.get(
        "/api/tasks?start_date=2026-03-03&end_date=2026-03-05T23:59:59&project_repeating=true"
    )

    tasks = response.get_json()["tasks"]
    ghosts = [t for t in tasks if t.get("isGhost")]
    assert [g["startAt"][:10] for g in ghosts] == [
        "2026-03-03",
        "2026-03-04",
        "2026-03-05",
    ]
    assert {g["seriesId"] for g in ghosts} == {task_id}
    assert all(g["id"].startswith(f"ghost_{task_id}_") for g in ghosts)


def test_clearing_the_frequency_stops_a_task_repeating(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = create_daily_task(session, task_payload)

    task = session.patch(f"/api/tasks/{task_id}", json={"repeatBy": None}).get_json()

    assert task["isRepeating"] is False
    assert task["repeatBy"] is None


def test_a_date_range_may_mix_offsets_and_plain_dates(session: FlaskClient) -> None:
    response = session.get(
        "/api/tasks?start_date=2026-03-01&end_date=2026-03-05T00:00:00Z"
    )

    assert response.status_code == 200


def reschedule(
    session: FlaskClient, task_id: int, previous: Slot, new: Slot
) -> TestResponse:
    return session.post(
        f"/api/tasks/{task_id}/reschedule", json=reschedule_body(previous, new)
    )


def test_reschedule_returns_the_moved_task(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = create_daily_task(session, task_payload)

    response = reschedule(session, task_id, MONDAY, TUESDAY)

    assert response.status_code == 200
    moved = response.get_json()
    assert (moved["id"], moved["startAt"]) == (task_id, "2026-03-03T09:00:00Z")


def test_reschedule_rejects_a_bad_payload_and_a_missing_task(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    task_id = create_daily_task(session, task_payload)

    backwards = reschedule(session, task_id, MONDAY, (MONDAY[1], MONDAY[0]))

    assert backwards.status_code == 400
    assert "endAt" in backwards.get_json()["errors"]
    assert reschedule(session, 999, MONDAY, TUESDAY).status_code == 404


def test_a_page_reports_the_total_minutes_of_every_matching_task(
    session: FlaskClient, task_payload: Callable[..., dict[str, Any]]
) -> None:
    for number in range(3):
        session.post("/api/tasks", json=task_payload(title=f"Hour {number}"))
    session.post(
        "/api/tasks",
        json=task_payload(
            title="Half", startAt="2026-03-03 10:00:00", endAt="2026-03-03 10:30:00"
        ),
    )
    session.post("/api/tasks", json={"title": "Undated"})

    page = session.get("/api/tasks?limit=1").get_json()

    assert (page["totalTasks"], page["totalMinutes"]) == (5, 210)
