import json
import logging
import os
from datetime import UTC, date, datetime
from typing import Any, TypedDict

from google import genai
from google.genai import types
from groq import Groq
from marshmallow import ValidationError
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app import aws
from app.constants import DEFAULT_PRIORITY, INBOX_NAME, MAX_TASKS_TO_PRIORITISE
from app.database import db
from app.exceptions import AIUnavailable
from app.models import DailyBrief, Task
from app.schemas.ai_schema import AiTaskSchema, PrioritySuggestionSchema
from app.services.project_service import project_paths
from app.services.stats_service import get_brief_stats
from app.services.task_listing import get_all_tasks
from app.services.task_query import TaskQuery
from app.utils.dates import local_day_bounds, local_today

logger = logging.getLogger(__name__)


class ExistingSubtask(TypedDict):
    title: str
    description: str | None


GEMINI_TIMEOUT_MS = 15_000
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
BEDROCK_MODEL = os.getenv("BEDROCK_CHAT_MODEL_ID", "eu.amazon.nova-micro-v1:0")
SYSTEM_PROMPT = (
    "You are an encouraging, positive and grounded productivity coach "
    "who uses British English."
)
FALLBACK_BRIEF = (
    "I've had a bit of a wobble fetching your brief. "
    "Looking at your list though, you've got this. Onwards!"
)


def _ask_gemini(prompt: str) -> str | None:
    client = genai.Client(
        api_key=os.getenv("GEMINI_API_KEY"),
        http_options=types.HttpOptions(timeout=GEMINI_TIMEOUT_MS),
    )
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(system_instruction=SYSTEM_PROMPT),
    )
    return response.text


def _ask_groq(prompt: str) -> str | None:
    completion = Groq(
        api_key=os.getenv("GROQ_API_KEY"), timeout=30.0, max_retries=3
    ).chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
    )
    return completion.choices[0].message.content


def _ask_bedrock(prompt: str) -> str | None:
    response = aws.bedrock_runtime_client().converse(
        modelId=BEDROCK_MODEL,
        system=[{"text": SYSTEM_PROMPT}],
        messages=[{"role": "user", "content": [{"text": prompt}]}],
    )
    blocks = response["output"]["message"]["content"]
    return next((block["text"] for block in blocks if "text" in block), None)


def get_generated_text(prompt: str) -> str:
    providers = (
        ("Gemini", _ask_gemini),
        ("Groq", _ask_groq),
        ("Bedrock", _ask_bedrock),
    )
    for name, ask in providers:
        try:
            text = ask(prompt)
            if text:
                return text
        except Exception as exc:
            logger.warning("%s request failed: %s", name, type(exc).__name__)

    raise AIUnavailable()


def _extract_json(raw: str | None) -> Any:
    text = (raw or "").strip()
    if "```" in text:
        text = text.split("```")[1].strip()
        if text.lower().startswith("json"):
            text = text[4:].strip()
    return json.loads(text)


def _find_brief(user_id: int, day: date) -> DailyBrief | None:
    return db.session.scalar(
        db.select(DailyBrief).where(
            DailyBrief.user_id == user_id, DailyBrief.generated_date == day
        )
    )


def _store_brief(user_id: int, day: date, text: str) -> str:
    """Save the brief; if a parallel request saved one first, return that instead."""
    db.session.add(DailyBrief(user_id=user_id, brief_text=text, generated_date=day))
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return (
            db.session.execute(
                db.select(DailyBrief).where(
                    DailyBrief.user_id == user_id, DailyBrief.generated_date == day
                )
            )
            .scalar_one()
            .brief_text
        )
    return text


def _brief_prompt(
    day: date, tasks: list[Task], stats: dict[str, Any], paths: dict[int, str]
) -> str:
    completed_this_week = sum(d["tasks"] for d in stats["productivity"][-7:])
    average = completed_this_week / 7
    minutes_today = sum(
        int((t.end_at - t.start_at).total_seconds() / 60)
        for t in tasks
        if t.start_at and t.end_at
    )
    volume = "\n".join(
        f"- {v['project']}: {v['pending']} pending, {v['overdue']} overdue"
        for v in stats["projectVolume"]
    )
    schedule = "\n".join(
        f"- {t.title} (P{t.priority}, {paths.get(t.project_id, INBOX_NAME)}, "
        f"{t.start_at} - {t.end_at})"
        for t in tasks
    )

    return f"""
    Persona: Encouraging, positive and grounded productivity coach.
    Date: {day.strftime("%A, %d %B")}
    Recent Productivity: {completed_this_week} completed this week. Avg
    {average:.1f}/day.
    Current Volume:
    {volume}

    Today's Schedule ({minutes_today}m):
    {schedule or "No tasks scheduled."}

    Instructions:
    1. Give a 'Vibe Check'.
    2. Identify the 'Main Event'.
    3. Address high overdue counts.
    4. Compare today's workload to the {average:.1f} average.
    5. Under 125 words, British English, Markdown format.
    """


def generate_daily_brief(
    user_id: int, timezone_name: str | None = None
) -> tuple[str, bool]:
    try:
        day = local_today(timezone_name)
        if existing := _find_brief(user_id, day):
            return existing.brief_text, False

        day_start, day_end = local_day_bounds(timezone_name)
        todays_tasks = get_all_tasks(
            user_id,
            TaskQuery(start_date=day_start, end_date=day_end, is_completed=False),
        )["tasks"]
        prompt = _brief_prompt(
            day, todays_tasks, get_brief_stats(user_id), project_paths(user_id)
        )
        return _store_brief(user_id, day, get_generated_text(prompt)), False
    except (Exception, SQLAlchemyError) as err:
        db.session.rollback()
        logger.warning("Could not generate the daily brief: %s", type(err).__name__)
        return FALLBACK_BRIEF, True


def _project_choices(paths: dict[int, str]) -> str:
    if not paths:
        return "null (the user has no projects)"
    return "one of: " + "; ".join(sorted(paths.values())) + ", or null"


def _parse_prompt(user_input: str, now: datetime, paths: dict[int, str]) -> str:
    return f"""
    Current Date and Time: {now.strftime("%Y-%m-%d %H:%M:%S")}
    Extract task details from: "{user_input}"
    Return ONLY a JSON object, with no other comments with these keys:
    - title: (string)
    - description: (string or null), put any extra information here
    - project: (string) {_project_choices(paths)}. Use null if none clearly fits.
    - priority: integer 1 (urgent) to 4 (none), default 4. "p1" to "p4" set it.
    - startAt: Datetime (MUST be present), use YYYY-MM-DD HH:MM. Should be set to any
    date time mention. If no time mentioned, use {now:%Y-%m-%d} 00:00.
    - endAt: Datetime use YYYY-MM-DD HH:MM (MUST be present). Should be after startAt
    but on the same day. If no time mentioned, if a duration was mentioned, add that to
    the start date and set this to that. Otherwise set to an hour after start at.
    - isRepeating: boolean. True if task is daily/every day, weekly, monthly, yearly or
    repeated
    - repeatBy: ENUM ("daily", "weekly", "monthly", "yearly") or null. For repeating
    tasks: Identify the frequency mentioned.
    - repeatInterval: integer of 1 or more, default 1. "every 2 weeks" is 2, "every 3
    days" is 3, "every other month" is 2.
    - repeatDays: list or null. Only when specific days are mentioned.
        weekly: weekday numbers where Monday is 0 and Sunday is 6, e.g. "Monday and
        Thursday" is [0, 3].
        monthly: days of the month from 1 to 31, e.g. "the 1st and 15th" is [1, 15].
        yearly: "MM-DD" strings, e.g. "14 February and 25 December" is ["02-14",
        "12-25"].
        Use null for daily tasks, when no specific days are mentioned, or when the task
        does not repeat.
    - repeatUntil DATE or Null. use YYYY-MM-DD. For repeating tasks: Identify the end
    date mentioned.
    """


def _decompose_prompt(
    title: str,
    description: str,
    start_at: str | datetime,
    end_at: str | datetime,
    existing_subtasks: list[ExistingSubtask],
) -> str:
    existing = "\n".join(
        f"    - {subtask['title']}: {subtask['description']}"
        if subtask["description"]
        else f"    - {subtask['title']}"
        for subtask in existing_subtasks
    )
    already_there = (
        "\n    It already has these subtasks. Factor them in where they fit, but "
        "ultimately return the best list of steps for the task, even if that "
        f"means dropping or rewording some of them:\n{existing}"
        if existing
        else ""
    )
    return f"""
    Decompose this task into 3-7 substasks that will help the user complete the task.
    - {title} ({description}, {start_at} to {end_at}){already_there}
    Return only a json list of objects of this format
    - title: (string)
    - description: (string or null)
    - startAt: (ISO timestamp YYYY-MM-DD HH:MM:SS, assume today is
    {date.today():%Y-%m-%d}. If no time mentioned, default to end of day 00:00)
    - endAt: (ISO timestamp YYYY-MM-DD HH:MM:SS, If no due date mentioned, default to
    end of day 23:59)
    """


def _resolve_project_id(name: Any, paths: dict[int, str]) -> int | None:
    if not isinstance(name, str) or not name.strip():
        return None
    wanted = name.strip().lower()
    for project_id, path in paths.items():
        if path.lower() == wanted:
            return project_id
    leaves = [
        project_id
        for project_id, path in paths.items()
        if path.rsplit(" / ", 1)[-1].lower() == wanted
    ]
    return leaves[0] if len(leaves) == 1 else None


def _with_project_id(task: dict[str, Any], paths: dict[int, str]) -> dict[str, Any]:
    task["projectId"] = _resolve_project_id(task.pop("project", None), paths)
    return task


def parse_task_with_ai(user_id: int, user_input: str) -> dict[str, Any]:
    now = datetime.now(UTC)
    paths = project_paths(user_id)
    reply = get_generated_text(_parse_prompt(user_input, now, paths))
    try:
        schema = AiTaskSchema()
        return _with_project_id(schema.dump(schema.load(_extract_json(reply))), paths)
    except (ValueError, ValidationError):
        return {
            "title": user_input[:50],
            "description": user_input,
            "projectId": None,
            "priority": DEFAULT_PRIORITY,
            "startAt": f"{now:%Y-%m-%d} 00:00",
            "endAt": f"{now:%Y-%m-%d} 23:59",
        }


def decompose_task(
    title: str,
    description: str,
    start_at: str | datetime,
    end_at: str | datetime,
    existing_subtasks: list[ExistingSubtask] | None = None,
) -> list[dict[str, Any]]:
    existing = existing_subtasks or []
    try:
        reply = get_generated_text(
            _decompose_prompt(title, description, start_at, end_at, existing)
        )
        schema = AiTaskSchema(many=True)
        tasks = schema.dump(schema.load(_extract_json(reply)))
    except (AIUnavailable, ValueError, ValidationError):
        return []
    for task in tasks:
        task.pop("project", None)
    return tasks


def _priority_prompt(tasks: list[Task], paths: dict[int, str]) -> str:
    listing = "\n".join(
        f"- id {t.id}: {t.title} (P{t.priority}, "
        f"{paths.get(t.project_id, INBOX_NAME)}, due {t.end_at or 'undated'})"
        for t in tasks
    )
    return f"""
    Priorities: 1 is urgent and important, 2 is important but not urgent,
    3 is urgent but not important, 4 is neither.
    Review these open tasks and suggest a priority only where the current one is wrong.
    {listing}
    Return only a json list of objects of this format
    - taskId: (integer id from the list)
    - suggestedPriority: (integer 1 to 4)
    - reason: (string, one short sentence)
    """


def _read_suggestions(reply: str) -> list[dict[str, Any]]:
    suggestions = _extract_json(reply)
    if not isinstance(suggestions, list):
        raise ValueError("Expected a list of suggestions")
    schema = PrioritySuggestionSchema()
    loaded = []
    for suggestion in suggestions:
        try:
            loaded.append(schema.load(suggestion))
        except ValidationError:
            continue
    return loaded


def suggest_priorities(user_id: int) -> list[dict[str, Any]]:
    tasks = get_all_tasks(
        user_id,
        TaskQuery(
            is_completed=False,
            sort_by="priority",
            limit=MAX_TASKS_TO_PRIORITISE,
        ),
    )["tasks"]
    if not tasks:
        return []
    reply = get_generated_text(_priority_prompt(tasks, project_paths(user_id)))
    try:
        suggestions = _read_suggestions(reply)
    except ValueError as err:
        raise AIUnavailable("Could not read the priority suggestions.") from err
    tasks_by_id = {task.id: task for task in tasks}
    changes = []
    for suggestion in suggestions:
        task = tasks_by_id.get(suggestion["task_id"])
        if task and task.priority != suggestion["suggested_priority"]:
            changes.append(
                {**suggestion, "title": task.title, "current_priority": task.priority}
            )
    return PrioritySuggestionSchema(many=True).dump(changes)
