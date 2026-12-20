from typing import Any

from marshmallow import ValidationError, fields, validate, validates_schema

from app.constants import MAX_COLUMN_NAME_LENGTH

from .base import CamelSchema
from .fields import StrippedString
from .project_schema import COLOUR_PATTERN


class ColumnSchema(CamelSchema):
    id = fields.Integer(dump_only=True)
    project_id = fields.Integer(dump_only=True)
    name = StrippedString(
        required=True,
        validate=validate.Length(
            min=1,
            max=MAX_COLUMN_NAME_LENGTH,
            error=f"Name must be 1 to {MAX_COLUMN_NAME_LENGTH} characters.",
        ),
        error_messages={"required": "Name is required."},
    )
    colour = fields.String(
        validate=validate.Regexp(COLOUR_PATTERN, error="Colour must look like #1a2b3c.")
    )
    position = fields.Integer(dump_only=True)


class ColumnUpdateSchema(ColumnSchema):
    def __init__(self, **kwargs: Any) -> None:
        super().__init__(partial=True, **kwargs)


class ColumnOrderSchema(CamelSchema):
    column_ids = fields.List(
        fields.Integer(strict=True),
        required=True,
        validate=validate.Length(min=1),
    )


class ColumnDeleteSchema(CamelSchema):
    move_to_id = fields.Integer(strict=True)
    trash_tasks = fields.Boolean(truthy={True}, falsy={False})

    @validates_schema
    def validate_one_choice(self, data: dict[str, Any], **kwargs: Any) -> None:
        if ("move_to_id" in data) == data.get("trash_tasks", False):
            raise ValidationError(
                "Choose a column for its tasks, or trash them.",
                field_name="move_to_id",
            )


class BoardMoveSchema(CamelSchema):
    status = fields.String(required=True)
    after_id = fields.Integer(strict=True, allow_none=True)
    before_id = fields.Integer(strict=True, allow_none=True)
