from datetime import timedelta
from typing import Any

from marshmallow import (
    EXCLUDE,
    Schema,
    ValidationError,
    fields,
    post_load,
    pre_load,
    validate,
    validates_schema,
)
from marshmallow_sqlalchemy import auto_field

from app.constants import (
    MAX_BULK_TASKS,
    MAX_COLUMN_NAME_LENGTH,
    MAX_LABEL_NAME_LENGTH,
    MAX_LABELS_PER_TASK,
    MAX_PAGE_SIZE,
    MAX_PROJECT_DEPTH,
    MAX_PROJECT_NAME_LENGTH,
    MAX_PROJECTION_DAYS,
    PRIORITIES,
    PROJECT_PATH_SEPARATOR,
    REPEAT_FREQUENCIES,
    REPEAT_INTERVAL_LIMITS,
    TRASH_RETENTION_DAYS,
    BuiltinStatus,
)
from app.models import Task
from app.services.task_query import TaskQuery
from app.utils.dates import is_valid_zone, to_iso_z, utc_now
from app.utils.groups import TASK_GROUPS
from app.utils.recurrence import is_valid_month_day
from app.utils.reminders import REMINDER_KINDS
from app.utils.snooze import SNOOZE_PRESETS
from app.utils.views import TASK_VIEWS

from .base import CamelAutoSchema, CamelSchema
from .fields import StrippedString, UtcDateTime

MAX_PROJECT_PATH_LENGTH = MAX_PROJECT_DEPTH * (
    MAX_PROJECT_NAME_LENGTH + len(PROJECT_PATH_SEPARATOR) + 2
)
BLANK_TO_NONE = ("description", "repeatBy", "repeatUntil", "repeatTimezone")
STRICT_BOOL = {"truthy": {True}, "falsy": {False}}


def _is_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _parse_priorities(value: str) -> tuple[int, ...] | None:
    parts = [part.strip() for part in value.split(",")]
    if not all(part.isdigit() and int(part) in PRIORITIES for part in parts):
        return None
    return tuple(sorted({int(part) for part in parts}))


def _parse_ids(value: str) -> tuple[int, ...] | None:
    parts = [part.strip() for part in value.split(",")]
    if not all(part.isdigit() and int(part) > 0 for part in parts):
        return None
    return tuple(sorted({int(part) for part in parts}))


def _validate_query_zone(zone_name: str) -> None:
    if not is_valid_zone(zone_name):
        raise ValidationError("zone is not a valid time zone.")


def _validate_zone(zone_name: str | None) -> None:
    if not is_valid_zone(zone_name):
        raise ValidationError("Repeat time zone is not a valid time zone.")


RETIRED_WRITE_FIELDS = frozenset({"isCompleted", "columnId"})


class SubtaskSchema(CamelSchema):
    id = fields.Integer(dump_only=True)
    parent_id = fields.Integer(dump_only=True)
    position = fields.Integer(dump_only=True)
    title = fields.String(dump_only=True)
    description = fields.String(dump_only=True, allow_none=True)
    priority = fields.Integer(dump_only=True)
    is_completed = fields.Boolean(dump_only=True)
    completed_at = UtcDateTime(dump_only=True)


class SubtaskCreateSchema(CamelSchema):
    title = StrippedString(
        required=True,
        validate=validate.Length(
            min=1, max=255, error="Title must be 1 to 255 characters."
        ),
        error_messages={"required": "Title is required."},
    )
    description = StrippedString(allow_none=True)
    priority = fields.Integer(
        strict=True,
        validate=validate.OneOf(PRIORITIES, error="Priority must be between 1 and 4."),
    )


class SubtaskOrderSchema(CamelSchema):
    ids = fields.List(fields.Integer(strict=True), required=True)


class SubtasksCreateSchema(CamelSchema):
    subtasks = fields.List(
        fields.Nested(SubtaskCreateSchema),
        required=True,
        validate=validate.Length(min=1, error="Add at least one subtask."),
    )


class ReminderSchema(CamelSchema):
    kind = fields.String(required=True, validate=validate.OneOf(REMINDER_KINDS))
    minutes_before = fields.Integer(
        strict=True, allow_none=True, validate=validate.Range(min=0)
    )
    days_before = fields.Integer(
        strict=True, allow_none=True, validate=validate.Range(min=0)
    )
    time_of_day = fields.Time(allow_none=True)
    zone_name = fields.String(allow_none=True, validate=_validate_query_zone)

    @validates_schema
    def validate_kind(self, data: dict[str, Any], **kwargs: Any) -> None:
        needed = "minutes_before" if data["kind"] == "before" else "time_of_day"
        if data.get(needed) is None:
            raise ValidationError("This reminder is incomplete.", field_name=needed)


class TaskSchema(CamelAutoSchema):
    class Meta(CamelAutoSchema.Meta):
        model = Task
        exclude = ("is_deleted", "deleted_at", "category")

    id = fields.Raw(dump_only=True)
    user_id = auto_field(dump_only=True)
    series_id = auto_field(dump_only=True)
    sort_order = auto_field(dump_only=True)
    parent_id = fields.Integer(dump_only=True, allow_none=True)
    position = fields.Integer(dump_only=True)
    snooze_count = fields.Integer(dump_only=True)
    subtask_count = fields.Integer(dump_only=True, dump_default=0)
    subtask_completed_count = fields.Integer(dump_only=True, dump_default=0)
    subtasks = fields.Nested("SubtaskSchema", many=True, dump_only=True)
    is_ghost = fields.Boolean(dump_only=True, dump_default=False)

    title = StrippedString(
        required=True,
        validate=validate.Length(
            min=1, max=255, error="Title must be 1 to 255 characters."
        ),
        error_messages={"required": "Title is required."},
    )
    description = StrippedString(allow_none=True)
    project_id = fields.Integer(strict=True, allow_none=True)
    label_ids = fields.List(
        fields.Integer(strict=True),
        validate=validate.Length(
            max=MAX_LABELS_PER_TASK,
            error=f"A task can have at most {MAX_LABELS_PER_TASK} labels.",
        ),
        dump_default=list,
    )
    project_name = StrippedString(
        load_only=True,
        allow_none=True,
        validate=validate.Length(max=MAX_PROJECT_PATH_LENGTH),
    )
    label_names = fields.List(
        StrippedString(
            validate=validate.Length(
                min=1,
                max=MAX_LABEL_NAME_LENGTH,
                error=f"Label names must be 1 to {MAX_LABEL_NAME_LENGTH} characters.",
            )
        ),
        load_only=True,
        validate=validate.Length(max=MAX_LABELS_PER_TASK),
    )
    reminders = fields.List(
        fields.Nested(ReminderSchema),
        dump_default=list,
    )
    priority = fields.Integer(
        strict=True,
        validate=validate.OneOf(PRIORITIES, error="Priority must be between 1 and 4."),
    )
    start_at = UtcDateTime(allow_none=True)
    end_at = UtcDateTime(allow_none=True)
    created_at = UtcDateTime()
    status = fields.String(
        validate=validate.Length(
            min=1,
            max=MAX_COLUMN_NAME_LENGTH,
            error=f"Status must be 1 to {MAX_COLUMN_NAME_LENGTH} characters.",
        )
    )
    is_completed = fields.Boolean(dump_only=True)
    completed_at = UtcDateTime(allow_none=True)
    is_repeating = fields.Boolean(**STRICT_BOOL)  # type: ignore
    repeat_by = fields.String(
        allow_none=True, validate=validate.OneOf(REPEAT_FREQUENCIES)
    )
    repeat_until = auto_field()
    repeat_interval = fields.Integer(strict=True, allow_none=True)
    repeat_days = fields.List(fields.Raw(), allow_none=True)
    repeat_timezone = fields.String(
        allow_none=True,
        validate=_validate_zone,
    )

    @pre_load
    def blank_to_none(self, data: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        return {
            k: None if v == "" and k in BLANK_TO_NONE else v
            for k, v in data.items()
            if not (k == "createdAt" and v is None)
        }

    @validates_schema(pass_original=True)
    def reject_retired_fields(
        self, data: dict[str, Any], original_data: dict[str, Any], **kwargs: Any
    ) -> None:
        if retired := RETIRED_WRITE_FIELDS & original_data.keys():
            raise ValidationError(
                {name: ["Set status instead."] for name in sorted(retired)}
            )

    @validates_schema
    def validate_project_choice(self, data: dict[str, Any], **kwargs: Any) -> None:
        if data.get("project_id") is not None and data.get("project_name"):
            raise ValidationError(
                "Send either a project id or a project name, not both.",
                field_name="project_name",
            )

    @validates_schema
    def validate_times(self, data: dict[str, Any], **kwargs: Any) -> None:
        start, end = data.get("start_at"), data.get("end_at")
        if start and end and end <= start:
            raise ValidationError(
                "End time must be after the start time.", field_name="end_at"
            )

    @validates_schema
    def validate_recurrence(self, data: dict[str, Any], **kwargs: Any) -> None:
        repeat_by = data.get("repeat_by")
        if data.get("is_repeating") and not repeat_by:
            raise ValidationError(
                "Repeat By is required for repeating tasks.", field_name="repeat_by"
            )

        interval = data.get("repeat_interval")
        if interval is not None:
            limit = REPEAT_INTERVAL_LIMITS.get(
                repeat_by,  # type: ignore
                max(REPEAT_INTERVAL_LIMITS.values()),  # type: ignore
            )
            if not 1 <= interval <= limit:
                raise ValidationError(
                    f"Repeat interval must be between 1 and {limit}.",
                    field_name="repeat_interval",
                )

        days = data.get("repeat_days")
        if days is not None and (message := self._repeat_days_error(repeat_by, days)):
            raise ValidationError(message, field_name="repeat_days")

    @staticmethod
    def _repeat_days_error(repeat_by: str | None, days: list[Any]) -> str | None:
        if repeat_by == "daily":
            return None
        if not days and repeat_by:
            return "Choose at least one day."
        if repeat_by == "weekly" and not all(_is_int(d) and 0 <= d <= 6 for d in days):
            return "Weekly repeat days must be weekdays (0 to 6)."
        if repeat_by == "monthly" and not all(
            _is_int(d) and 1 <= d <= 31 for d in days
        ):
            return "Monthly repeat days must be between 1 and 31."
        if repeat_by == "yearly" and not all(is_valid_month_day(d) for d in days):
            return "Yearly repeat days must be dates formatted MM-DD."
        return None

    @post_load
    def normalise_state(self, data: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        if data.get("repeat_by"):
            data["is_repeating"] = True
        if data.get("description") == "":
            data["description"] = None
        if not self.partial:
            data.setdefault("status", BuiltinStatus.TO_DO)
        if "status" in data:
            if data["status"] != BuiltinStatus.DONE:
                data["completed_at"] = None
            elif not self.partial:
                data["completed_at"] = data.get("completed_at") or utc_now()
        return data


class TaskUpdateSchema(TaskSchema):
    class Meta(TaskSchema.Meta):
        dump_only = ("created_at",)
        include_fk = True

    def __init__(self, **kwargs: Any) -> None:
        super().__init__(partial=True, **kwargs)


class TaskRescheduleSchema(CamelSchema):
    previous_start_at = UtcDateTime(required=True)
    start_at = UtcDateTime(required=True)
    end_at = UtcDateTime(required=True)
    is_ghost = fields.Boolean(required=True, **STRICT_BOOL)  # type: ignore

    @validates_schema
    def validate_times(self, data: dict[str, Any], **kwargs: Any) -> None:
        if data["end_at"] <= data["start_at"]:
            raise ValidationError(
                "End time must be after the start time.", field_name="end_at"
            )


class TaskSnoozeSchema(CamelSchema):
    preset = fields.String(required=True, validate=validate.OneOf(SNOOZE_PRESETS))
    day = fields.Date()
    zone_name = fields.String(required=True, validate=_validate_query_zone)
    is_ghost = fields.Boolean(load_default=False, **STRICT_BOOL)  # type: ignore
    previous_start_at = UtcDateTime()

    @validates_schema
    def validate_targets(self, data: dict[str, Any], **kwargs: Any) -> None:
        if data["preset"] == "date" and "day" not in data:
            raise ValidationError("Pick a day.", field_name="day")
        if data["is_ghost"] and "previous_start_at" not in data:
            raise ValidationError(
                "A projected occurrence needs its start.",
                field_name="previous_start_at",
            )


class TaskMoveSchema(CamelSchema):
    after_id = fields.Integer(strict=True, allow_none=True)
    before_id = fields.Integer(strict=True, allow_none=True)


class TaskListQuerySchema(Schema):
    class Meta:
        unknown = EXCLUDE

    project = fields.Integer(validate=validate.Range(min=1))
    status = fields.String()
    label = fields.String()
    view = fields.String(validate=validate.OneOf(TASK_VIEWS))
    group = fields.String(validate=validate.OneOf(TASK_GROUPS))
    zone = fields.String(validate=_validate_query_zone)
    priority = fields.String()
    search = fields.String(data_key="q")
    duration = fields.String()
    is_completed = fields.String()
    sort_by = fields.String()
    order = fields.String()
    start_date = UtcDateTime()
    end_date = UtcDateTime()
    page = fields.Integer(load_default=1, validate=validate.Range(min=1))
    limit = fields.Integer(validate=validate.Range(min=1, max=MAX_PAGE_SIZE))
    project_repeating = fields.Boolean(load_default=False)

    @pre_load
    def drop_blanks(self, data: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        return {k: v for k, v in data.items() if v != ""}

    @validates_schema
    def validate_dates(self, data: dict[str, Any], **kwargs: Any) -> None:
        start, end = data.get("start_date"), data.get("end_date")
        if (start is None) != (end is None):
            raise ValidationError(
                "start_date and end_date must be provided together.",
                field_name="start_date",
            )
        if start and end and end < start:
            raise ValidationError(
                "end_date must not be before start_date.", field_name="end_date"
            )

        if data["project_repeating"]:
            if not start:
                raise ValidationError(
                    "project_repeating needs start_date and end_date.",
                    field_name="project_repeating",
                )
            if (end - start).days > MAX_PROJECTION_DAYS:
                raise ValidationError(
                    f"Date range must be {MAX_PROJECTION_DAYS} days or fewer.",
                    field_name="project_repeating",
                )

    @validates_schema
    def validate_group(self, data: dict[str, Any], **kwargs: Any) -> None:
        if "group" not in data:
            return
        if "is_completed" in data:
            raise ValidationError(
                "group and is_completed cannot be combined.", field_name="group"
            )

    @validates_schema
    def validate_label(self, data: dict[str, Any], **kwargs: Any) -> None:
        if "label" in data and _parse_ids(data["label"]) is None:
            raise ValidationError(
                "label must be a comma-separated list of label ids.",
                field_name="label",
            )

    @validates_schema
    def validate_priority(self, data: dict[str, Any], **kwargs: Any) -> None:
        if "priority" in data and _parse_priorities(data["priority"]) is None:
            raise ValidationError(
                "priority must be a comma-separated list of 1 to 4.",
                field_name="priority",
            )

    @post_load
    def to_query(self, data: dict[str, Any], **kwargs: Any) -> TaskQuery:
        if "priority" in data:
            data["priority"] = _parse_priorities(data["priority"])
        if "label" in data:
            data["label"] = _parse_ids(data["label"])
        return TaskQuery(**data)


class BulkTargetSchema(CamelSchema):
    """The tasks a bulk action applies to: listed ids, or everything in a category."""

    ids = fields.List(
        fields.Integer(strict=True, validate=validate.Range(min=1)),
        validate=validate.Length(min=1, max=MAX_BULK_TASKS),
    )
    filter = fields.Nested(TaskListQuerySchema)

    @validates_schema
    def validate_one_target(self, data: dict[str, Any], **kwargs: Any) -> None:
        if ("ids" in data) == ("filter" in data):
            raise ValidationError("Send either ids or filter.", field_name="ids")

    @validates_schema
    def validate_category_filter(self, data: dict[str, Any], **kwargs: Any) -> None:
        query = data.get("filter")
        if query is None:
            return
        if not (query.group or query.priority or query.status):
            raise ValidationError(
                "A bulk filter needs a group, priority or status.",
                field_name="filter",
            )

    @post_load
    def drop_duplicate_ids(self, data: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        if "ids" in data:
            data["ids"] = list(dict.fromkeys(data["ids"]))
        return data


class BulkSnoozeSchema(BulkTargetSchema, TaskSnoozeSchema):
    @validates_schema
    def reject_projected_occurrences(self, data: dict[str, Any], **kwargs: Any) -> None:
        if data["is_ghost"]:
            raise ValidationError(
                "Projected occurrences cannot be snoozed in bulk.",
                field_name="is_ghost",
            )


class BulkPrioritySchema(BulkTargetSchema):
    priority = fields.Integer(
        required=True, strict=True, validate=validate.OneOf(PRIORITIES)
    )


class BulkMoveSchema(BulkTargetSchema):
    status = fields.String(required=True)


class TrashedTaskSchema(TaskSchema):
    deleted_at = UtcDateTime(dump_only=True)
    purge_at = fields.Method("get_purge_at", dump_only=True)

    class Meta(TaskSchema.Meta):
        exclude = ("is_deleted", "category")

    def get_purge_at(self, task: Task) -> str | None:
        if task.deleted_at is None:
            return None
        return to_iso_z(task.deleted_at + timedelta(days=TRASH_RETENTION_DAYS))


class TrashPageSchema(CamelSchema):
    tasks = fields.Nested(TrashedTaskSchema, many=True)
    total_tasks = fields.Integer()
    total_pages = fields.Integer()
    current_page = fields.Integer()


class TrashQuerySchema(Schema):
    class Meta:
        unknown = EXCLUDE

    page = fields.Integer(load_default=1, validate=validate.Range(min=1))
    limit = fields.Integer(
        load_default=20, validate=validate.Range(min=1, max=MAX_PAGE_SIZE)
    )


class TaskPageSchema(CamelSchema):
    tasks = fields.Nested(TaskSchema, many=True)
    total_tasks = fields.Integer()
    total_minutes = fields.Integer()
    total_pages = fields.Integer()
    current_page = fields.Integer()


class ReviewDaySchema(CamelSchema):
    date = fields.Date()
    count = fields.Integer()
    totalMinutes = fields.Integer()


class SlippedTaskSchema(CamelSchema):
    id = fields.Integer()
    start_at = UtcDateTime()
    end_at = UtcDateTime()
    repeat_days = fields.Raw()


class WeeklyReviewSchema(CamelSchema):
    completed = fields.Nested(TaskSchema, many=True)
    completedTotal = fields.Integer()
    slipped = fields.Nested(TaskSchema, many=True)
    slippedTotal = fields.Integer()
    slippedAll = fields.Nested(SlippedTaskSchema, many=True)
    upcoming = fields.Nested(TaskSchema, many=True)
    upcomingTotal = fields.Integer()
    upcomingByDay = fields.Nested(ReviewDaySchema, many=True)
    staleInbox = fields.Nested(TaskSchema, many=True)
    staleInboxTotal = fields.Integer()
