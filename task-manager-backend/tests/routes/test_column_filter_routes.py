import pytest
from flask.testing import FlaskClient

from tests.routes.test_column_routes import add_project, add_task

pytestmark = pytest.mark.integration


def titles(session: FlaskClient, query: str) -> list[str]:
    response = session.get(f"/api/tasks?sort_by=manual&is_completed=all&{query}")
    assert response.status_code == 200, response.get_json()
    return [task["title"] for task in response.get_json()["tasks"]]


def test_a_status_filter_covers_that_project_alone(session: FlaskClient) -> None:
    project_id = add_project(session)
    child = session.post(
        "/api/projects", json={"name": "Child", "parentId": project_id}
    ).get_json()["id"]
    add_task(session, project_id, "Moved", status="In Progress")
    add_task(session, project_id, "Stays")
    add_task(session, child, "Sub-project", status="In Progress")

    query = f"project={project_id}&status=In%20Progress"

    assert titles(session, query) == ["Moved"]


def test_a_column_filter_pages_ten_at_a_time(session: FlaskClient) -> None:
    project_id = add_project(session)
    for number in range(11):
        add_task(session, project_id, f"Task {number}")

    page = session.get(
        f"/api/tasks?project={project_id}&status=To%20Do"
        "&limit=10&page=2&sort_by=manual&is_completed=all"
    ).get_json()

    assert len(page["tasks"]) == 1
    assert (page["totalTasks"], page["totalPages"]) == (11, 2)
