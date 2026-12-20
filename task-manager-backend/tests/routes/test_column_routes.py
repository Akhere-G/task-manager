from typing import Any

import pytest
from flask.testing import FlaskClient

pytestmark = pytest.mark.integration


def add_project(session: FlaskClient, name: str = "Work") -> int:
    response = session.post("/api/projects", json={"name": name})
    assert response.status_code == 201, response.get_json()
    return response.get_json()["id"]


def columns_of(session: FlaskClient, project_id: int) -> list[dict[str, Any]]:
    response = session.get(f"/api/projects/{project_id}/columns")
    assert response.status_code == 200, response.get_json()
    return response.get_json()["columns"]


def column_named(session: FlaskClient, project_id: int, name: str) -> dict[str, Any]:
    return next(c for c in columns_of(session, project_id) if c["name"] == name)


def add_task(session: FlaskClient, project_id: int, title: str, **extra: Any) -> Any:
    response = session.post(
        "/api/tasks", json={"title": title, "projectId": project_id, **extra}
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()


def drop(session: FlaskClient, task_id: int, status: str, **body: Any) -> Any:
    return session.post(
        f"/api/tasks/{task_id}/board-move", json={"status": status, **body}
    )


def test_a_new_project_gets_the_default_columns(session: FlaskClient) -> None:
    columns = columns_of(session, add_project(session))

    assert [c["name"] for c in columns] == ["To Do", "In Progress", "Done"]


def test_columns_can_be_added_renamed_and_recoloured(session: FlaskClient) -> None:
    project_id = add_project(session)
    created = session.post(
        f"/api/projects/{project_id}/columns", json={"name": "QA review"}
    )
    assert created.status_code == 201
    column = created.get_json()
    assert column["name"] == "QA review"
    assert column["position"] == 3

    edited = session.patch(
        f"/api/columns/{column['id']}", json={"name": "QA", "colour": "#ff0000"}
    )
    assert edited.get_json()["name"] == "QA"
    assert edited.get_json()["colour"] == "#ff0000"


def test_column_names_are_unique_per_project(session: FlaskClient) -> None:
    project_id = add_project(session)
    clash = session.post(f"/api/projects/{project_id}/columns", json={"name": "done"})
    assert clash.status_code == 409


def test_columns_are_reordered(session: FlaskClient) -> None:
    project_id = add_project(session)
    ids = [c["id"] for c in columns_of(session, project_id)]

    response = session.put(
        f"/api/projects/{project_id}/columns/order", json={"columnIds": ids[::-1]}
    )

    assert [c["id"] for c in response.get_json()["columns"]] == ids[::-1]
    assert [c["id"] for c in columns_of(session, project_id)] == ids[::-1]
    partial = session.put(
        f"/api/projects/{project_id}/columns/order", json={"columnIds": ids[:1]}
    )
    assert [c["id"] for c in partial.get_json()["columns"]] == [ids[0], *ids[:0:-1]]


def test_moving_to_done_completes_and_to_to_do_reopens(session: FlaskClient) -> None:
    project_id = add_project(session)
    task = add_task(session, project_id, "one")

    finished = drop(session, task["id"], "Done").get_json()
    assert finished["status"] == "Done"
    assert finished["isCompleted"] is True and finished["completedAt"]

    reopened = drop(session, task["id"], "To Do").get_json()
    assert reopened["status"] == "To Do"
    assert reopened["isCompleted"] is False and reopened["completedAt"] is None


def test_an_inbox_task_moves_between_the_builtin_statuses(
    session: FlaskClient,
) -> None:
    task = session.post("/api/tasks", json={"title": "Loose"}).get_json()
    step = session.post(
        f"/api/tasks/{task['id']}/subtasks", json={"subtasks": [{"title": "Step"}]}
    ).get_json()["subtasks"][0]

    moved = drop(session, task["id"], "In Progress")

    assert moved.get_json()["status"] == "In Progress"
    assert drop(session, step["id"], "In Progress").status_code == 404


def test_moving_reorders_inside_the_column(session: FlaskClient) -> None:
    project_id = add_project(session)
    c, b, a = (add_task(session, project_id, name) for name in "cba")

    drop(session, c["id"], "To Do", beforeId=a["id"])

    listing = session.get(f"/api/tasks?project={project_id}&sort_by=manual")
    assert [t["title"] for t in listing.get_json()["tasks"]] == ["c", "a", "b"]


def test_a_task_cannot_be_moved_to_another_projects_column(
    session: FlaskClient,
) -> None:
    task = add_task(session, add_project(session), "one")
    other_id = add_project(session, "Other")
    session.post(f"/api/projects/{other_id}/columns", json={"name": "Review"})

    assert drop(session, task["id"], "Review").status_code == 400


def test_deleting_a_column_moves_its_tasks(session: FlaskClient) -> None:
    project_id = add_project(session)
    review = session.post(
        f"/api/projects/{project_id}/columns", json={"name": "Review"}
    ).get_json()
    done = column_named(session, project_id, "Done")
    task = add_task(
        session,
        project_id,
        "daily",
        status="Review",
        startAt="2026-03-03T09:00:00Z",
        endAt="2026-03-03T10:00:00Z",
        repeatBy="daily",
    )

    deleted = session.delete(
        f"/api/columns/{review['id']}", json={"moveToId": done["id"]}
    )

    assert deleted.status_code == 200
    tasks = session.get("/api/tasks?is_completed=all").get_json()["tasks"]
    assert {t["id"] == task["id"]: t["status"] for t in tasks} == {
        True: "To Do",
        False: "Done",
    }
    assert len(columns_of(session, project_id)) == 3


def status_of(session: FlaskClient, task_id: int) -> str:
    return session.get(f"/api/tasks/{task_id}").get_json()["status"]


def add_column(session: FlaskClient, project_id: int, name: str) -> dict[str, Any]:
    response = session.post(f"/api/projects/{project_id}/columns", json={"name": name})
    assert response.status_code == 201, response.get_json()
    return response.get_json()


def test_renaming_a_column_renames_the_status_of_its_tasks_alone(
    session: FlaskClient,
) -> None:
    project_id, other_id = add_project(session), add_project(session, "Other")
    review = add_column(session, project_id, "Review")
    add_column(session, other_id, "Review")
    live, binned = (
        add_task(session, project_id, name, status="Review")["id"] for name in "ab"
    )
    elsewhere = add_task(session, other_id, "c", status="Review")["id"]
    session.delete(f"/api/tasks/{binned}")

    for name in ("QA", "qa"):
        session.patch(f"/api/columns/{review['id']}", json={"name": name})

    session.post(f"/api/tasks/{binned}/restore")
    assert [status_of(session, i) for i in (live, binned, elsewhere)] == [
        "qa",
        "qa",
        "Review",
    ]


def test_to_do_and_done_can_only_be_recoloured(session: FlaskClient) -> None:
    project_id = add_project(session)

    for name in ("To Do", "Done"):
        url = f"/api/columns/{column_named(session, project_id, name)['id']}"
        recoloured = session.patch(url, json={"name": name, "colour": "#ff0000"})
        assert recoloured.status_code == 200
        assert session.patch(url, json={"name": "Other"}).status_code == 400
        assert session.delete(url, json={"trashTasks": True}).status_code == 400


def test_a_column_can_be_deleted_with_its_tasks_which_come_back_as_to_do(
    session: FlaskClient,
) -> None:
    project_id = add_project(session)
    review = add_column(session, project_id, "Review")
    task_id = add_task(session, project_id, "one", status="Review")["id"]

    response = session.delete(f"/api/columns/{review['id']}", json={"trashTasks": True})

    assert response.status_code == 200
    trash = session.get("/api/tasks/trash").get_json()["tasks"]
    assert [t["id"] for t in trash] == [task_id]
    session.post(f"/api/tasks/{task_id}/restore")
    assert status_of(session, task_id) == "To Do"


def test_deleting_a_project_leaves_inbox_statuses_on_its_tasks(
    session: FlaskClient,
) -> None:
    project_id = add_project(session)
    add_column(session, project_id, "Review")
    kept, reset = (
        add_task(session, project_id, status, status=status)["id"]
        for status in ("In Progress", "Review")
    )

    session.delete(f"/api/projects/{project_id}")

    assert [status_of(session, i) for i in (kept, reset)] == ["In Progress", "To Do"]


def test_deleting_a_column_needs_exactly_one_choice_for_its_tasks(
    session: FlaskClient,
) -> None:
    project_id = add_project(session)
    review = add_column(session, project_id, "Review")["id"]
    done = column_named(session, project_id, "Done")["id"]

    for body in ({}, {"moveToId": review}, {"moveToId": done, "trashTasks": True}):
        assert session.delete(f"/api/columns/{review}", json=body).status_code == 400


def test_other_users_cannot_see_or_change_columns(
    session: FlaskClient, make_user: Any, login: Any
) -> None:
    project_id = add_project(session)
    column = columns_of(session, project_id)[0]
    make_user(email="other@example.com")
    other = login("other@example.com")

    assert other.get(f"/api/projects/{project_id}/columns").status_code == 404
    assert (
        other.patch(f"/api/columns/{column['id']}", json={"name": "x"}).status_code
        == 404
    )
