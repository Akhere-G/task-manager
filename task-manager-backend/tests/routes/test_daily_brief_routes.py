import json
from collections.abc import Callable
from typing import Any
from unittest import mock

from flask import Flask
from flask.testing import FlaskClient

import app.services.ai_service as ai_service
from app.constants import BuiltinStatus
from app.database import db
from app.models import User
from app.utils.dates import utc_now
from tests.builders import add_task


def reply(markdown: str, actions: list[dict[str, Any]] | None = None) -> str:
    return json.dumps({"markdown": markdown, "actions": actions or []})


def get_brief(session: FlaskClient, raw_reply: str) -> dict[str, Any]:
    with mock.patch.object(ai_service, "get_generated_text", return_value=raw_reply):
        return session.get("/api/ai/daily-brief").get_json()


def add_overdue_tasks(app: Flask, count: int) -> list[int]:
    with app.app_context():
        user_id = db.session.scalar(db.select(User.id))
        return [add_task(user_id).id for _ in range(count)]


def action(kind: str, task_ids: list[int], **extra: Any) -> dict[str, Any]:
    return {"kind": kind, "label": "Do it", "taskIds": task_ids, **extra}


def test_second_provider_is_used_when_the_first_fails() -> None:
    with (
        mock.patch.object(ai_service.genai, "Client", side_effect=RuntimeError("down")),
        mock.patch.object(ai_service, "Groq") as groq,
    ):
        groq.return_value.chat.completions.create.return_value.choices = [
            mock.Mock(message=mock.Mock(content="From Groq"))
        ]
        assert ai_service.get_generated_text("hello") == "From Groq"


def test_brief_is_flagged_as_fallback_when_all_providers_fail(
    session: FlaskClient,
) -> None:
    with mock.patch.object(
        ai_service, "get_generated_text", side_effect=Exception("down")
    ):
        data = session.get("/api/ai/daily-brief").get_json()

    assert data["fallback"] is True
    assert data["actions"] == []


def test_each_fetch_generates_a_new_brief(session: FlaskClient) -> None:
    first = get_brief(session, reply("one"))
    second = get_brief(session, reply("two"))

    assert (first["brief"], second["brief"]) == ("one", "two")
    assert first["fallback"] is False


def test_brief_returns_valid_actions(app: Flask, session: FlaskClient) -> None:
    first, second = add_overdue_tasks(app, 2)
    actions = [
        action("snooze", [first, second], preset="tomorrow"),
        action("priority", [first], priority=1),
        action("breakdown", [second]),
        action("focus", [first]),
    ]

    data = get_brief(session, reply("Plan", actions))

    assert data["brief"] == "Plan"
    assert data["actions"] == actions


def test_brief_drops_actions_for_unknown_task_ids(
    app: Flask, session: FlaskClient, make_user: Callable[..., int]
) -> None:
    own = add_overdue_tasks(app, 1)[0]
    other_user_id = make_user(email="other@example.com")
    with app.app_context():
        foreign = add_task(other_user_id).id
        user_id = db.session.scalar(db.select(User.id).order_by(User.id))
        done = add_task(user_id)
        done.status = BuiltinStatus.DONE
        done.completed_at = utc_now()
        db.session.commit()
        completed = done.id
    actions = [
        action("focus", [completed]),
        action("focus", [foreign]),
        action("snooze", [own, foreign + 999], preset="tomorrow"),
    ]

    assert get_brief(session, reply("Plan", actions))["actions"] == []


def test_brief_drops_malformed_actions(app: Flask, session: FlaskClient) -> None:
    first, second = add_overdue_tasks(app, 2)
    valid = [action("focus", [first]) for _ in range(5)]
    malformed = [
        action("complete", [first]),
        action("priority", [first], priority=7),
        action("snooze", [first], preset="someday"),
        action("breakdown", [first, second]),
        action("priority", [], priority=1),
        "nonsense",
    ]

    data = get_brief(session, reply("Plan", [*malformed, *valid]))

    assert data["actions"] == valid[:4]


def test_brief_with_unparseable_reply_returns_fallback(
    app: Flask, session: FlaskClient
) -> None:
    data = get_brief(session, "Sure! here you go")

    assert data["fallback"] is True
    assert data["brief"] == ai_service.FALLBACK_BRIEF
    assert data["actions"] == []
