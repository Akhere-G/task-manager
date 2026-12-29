import json
from collections.abc import Callable, Iterator
from typing import Any
from unittest import mock

import pytest
from flask import Flask
from flask.testing import FlaskClient

import app.routes.ai_routes as ai_routes
import app.services.ai_service as ai_service
from app import config
from app.constants import BuiltinStatus
from app.database import db
from app.models import User
from app.utils.dates import utc_now
from tests.builders import add_task


@pytest.fixture(autouse=True)
def fake_ai() -> Iterator[tuple[mock.MagicMock, mock.MagicMock]]:
    with (
        mock.patch.object(
            ai_routes, "parse_task_with_ai", return_value={"title": "Parsed"}
        ) as parse,
        mock.patch.object(
            ai_routes, "decompose_task", return_value=[{"title": "Step"}]
        ) as decompose,
        mock.patch.object(
            ai_routes, "suggest_priorities", return_value=[{"taskId": 1}]
        ),
    ):
        yield parse, decompose


@pytest.mark.parametrize("text", ["", "   ", "x" * 501, 5])
def test_parse_task_rejects_bad_text_without_calling_the_provider(
    session: FlaskClient, fake_ai: tuple[mock.MagicMock, mock.MagicMock], text: object
) -> None:
    response = session.post("/api/ai/parse-task", json={"text": text})
    assert response.status_code == 400
    fake_ai[0].assert_not_called()


def test_decompose_rejects_oversized_or_invalid_input(
    session: FlaskClient, fake_ai: tuple[mock.MagicMock, mock.MagicMock]
) -> None:
    for body in (
        {"title": ""},
        {"title": "x" * 256},
        {"title": "Plan", "description": "x" * 2001},
    ):
        assert session.post("/api/ai/decompose", json=body).status_code == 400
    fake_ai[1].assert_not_called()


def test_decompose_passes_existing_subtasks_to_the_service(
    session: FlaskClient, fake_ai: tuple[mock.MagicMock, mock.MagicMock]
) -> None:
    pack = {"title": "Pack", "description": "Light bag"}
    body = {"title": "Plan trip", "existingSubtasks": [pack]}
    assert session.post("/api/ai/decompose", json=body).status_code == 200
    assert fake_ai[1].call_args.args[-1] == [pack]


def test_daily_limit_applies_per_user(
    app: Flask,
    make_user: Callable[..., int],
    login: Callable[..., FlaskClient],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(config, "AI_DAILY_LIMIT", 2)
    make_user("a@example.com")
    make_user("b@example.com")
    a, b = login("a@example.com"), login("b@example.com")

    codes = [
        a.post("/api/ai/parse-task", json={"text": "Task"}).status_code
        for _ in range(3)
    ]
    assert codes == [200, 200, 429]
    assert b.post("/api/ai/parse-task", json={"text": "Task"}).status_code == 200


def test_demo_account_has_its_own_limit(
    client: FlaskClient,
    make_demo_user: Callable[[], int],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(config, "AI_DAILY_LIMIT", 1)
    monkeypatch.setattr(config, "AI_DAILY_LIMIT_DEMO", 2)
    make_demo_user()
    client.post("/api/auth/demo")

    codes = [
        client.post("/api/ai/parse-task", json={"text": "Task"}).status_code
        for _ in range(3)
    ]
    assert codes == [200, 200, 429]


def summarise_week(session: FlaskClient, raw_reply: str) -> Any:
    with mock.patch.object(ai_service, "get_generated_text", return_value=raw_reply):
        return session.post("/api/ai/weekly-review?zone=Europe/London")


def test_weekly_review_returns_the_summary_and_only_actions_for_reviewed_tasks(
    app: Flask, session: FlaskClient
) -> None:
    with app.app_context():
        user_id = db.session.scalar(db.select(User.id))
        slipped = add_task(user_id).id
        later = add_task(
            user_id, startAt="2099-01-01 09:00:00", endAt="2099-01-01 10:00:00"
        ).id
        done = add_task(user_id)
        done.status = BuiltinStatus.DONE
        done.completed_at = utc_now()
        db.session.commit()
        completed = done.id
    kept = {"kind": "focus", "label": "Start", "taskIds": [slipped]}
    actions = [
        kept,
        {"kind": "focus", "label": "Start", "taskIds": [later]},
        {"kind": "focus", "label": "Start", "taskIds": [completed]},
    ]
    reply = json.dumps({"summary": "A steady week.", "actions": actions})

    response = summarise_week(session, reply)

    assert response.get_json() == {"summary": "A steady week.", "actions": [kept]}


def test_weekly_review_with_an_unreadable_reply_is_unavailable(
    session: FlaskClient,
) -> None:
    assert summarise_week(session, "Sure! here you go").status_code == 502
