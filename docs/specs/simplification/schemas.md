# Marshmallow schemas

Replace `validators.py` and ad hoc AI output checks. Explicit schemas (camelCase via `data_key`), same error shape `{"errors": {field: message}}` and same messages.

TaskCreateSchema/TaskUpdateSchema, TaskListQuerySchema (post_load -> TaskQuery), RegisterSchema/LoginSchema/ResetPasswordSchema (shared password field), ContactSchema, ParseTaskSchema/DecomposeSchema, AiParsedTaskSchema/AiSubtaskSchema (unknown=EXCLUDE; fall back as today on failure).

Wiring: `ValidationError` handler in `errors.py`; shared constants in `app/schemas/constants.py`; DecomposeSchema accepts the camelCase keys the frontend sends. Verify each replacement against the old validator with a table of inputs before deleting it.
