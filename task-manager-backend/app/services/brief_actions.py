from typing import Any

from app.constants import PRIORITIES

BRIEF_ACTION_KINDS = ("snooze", "priority", "breakdown", "focus")
BRIEF_SNOOZE_PRESETS = ("tomorrow", "next_week")
SINGLE_TASK_KINDS = ("breakdown", "focus")
MAX_BRIEF_ACTIONS = 4
MAX_BRIEF_ACTION_TASKS = 10


def _are_allowed_ids(task_ids: Any, allowed_ids: set[int]) -> bool:
    if not isinstance(task_ids, list):
        return False
    if not 1 <= len(task_ids) <= MAX_BRIEF_ACTION_TASKS:
        return False
    return all(type(task_id) is int and task_id in allowed_ids for task_id in task_ids)


def _valid_action(raw: Any, allowed_ids: set[int]) -> dict[str, Any] | None:
    match raw:
        case {"kind": str(kind), "label": str(label), "taskIds": task_ids}:
            pass
        case _:
            return None
    if kind not in BRIEF_ACTION_KINDS or not label.strip():
        return None
    if not _are_allowed_ids(task_ids, allowed_ids):
        return None
    if kind in SINGLE_TASK_KINDS and len(task_ids) != 1:
        return None

    action = {"kind": kind, "label": label.strip(), "taskIds": task_ids}
    if kind == "snooze":
        preset = raw.get("preset")
        if preset not in BRIEF_SNOOZE_PRESETS:
            return None
        action["preset"] = preset
    if kind == "priority":
        priority = raw.get("priority")
        if type(priority) is not int or priority not in PRIORITIES:
            return None
        action["priority"] = priority
    return action


def valid_brief_actions(raw: Any, allowed_ids: set[int]) -> list[dict[str, Any]]:
    if not isinstance(raw, list):
        return []
    actions = []
    for item in raw:
        if action := _valid_action(item, allowed_ids):
            actions.append(action)
    return actions[:MAX_BRIEF_ACTIONS]
