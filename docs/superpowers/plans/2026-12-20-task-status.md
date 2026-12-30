# Task Status Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `tasks.status` the only source of truth for completion and board position, and give the Inbox a board.

**Architecture:** A task's `status` is its column's name exactly as typed: `To Do`, `In Progress`, `Done` or a custom name. `Task.is_completed` becomes a hybrid property (`status == "Done"`), so reads keep working in Python and SQL. Every status change goes through `apply_task_update`, which already handles `completed_at`, repeats and subtasks. The migration only adds and rewrites data; the old database columns stay, unused, until a later migration.

**Tech Stack:** Flask, SQLAlchemy 2.0, Alembic, marshmallow, PostgreSQL; React, TypeScript, TanStack Query, dnd-kit, Vitest, Playwright.

**Spec:** the Decisions section below.

## Decisions

1. `status` holds the truth; completed means `status == "Done"`.
2. Columns live in the database; users can add custom ones. Every project has `To Do` and `Done` columns, which cannot be renamed or deleted.
3. Column names are saved exactly as the user types them, and a task's status copies its column's name exactly. Surrounding spaces are still trimmed, as today.
4. Renaming a column, including a change of case only, renames the status of every task in it.
5. Deleting a column opens a popup: move its tasks to another column, or send them all to the trash.
6. The Inbox has three fixed columns: `To Do`, `In Progress`, `Done`.
7. A task moved or restored somewhere without its column becomes `To Do`.
8. A reopened task goes to `To Do`, including the next occurrence of a repeating task. Moving a card only changes its status.
9. Migration: completed tasks become `Done`; open tasks in Done become `To Do`; tasks in a column take its name.
10. No database columns are dropped now.
11. Subtasks stay a checkbox (`To Do` / `Done`), with no extra backend guard.
12. API and MCP clients write `status`. Writing `isCompleted` or `columnId` is rejected; responses still include `isCompleted`.

Follows from these:

- The migration renames an existing `to do` or `done` column of any case to `To Do` or `Done`.
- A status write must match a column name exactly, so `done` is rejected where the column is `Done`.

## Global Constraints

- No comments or docstrings in code; remove stale ones in files you touch.
- No guards for duplicate or no-op requests: succeed.
- Python: `X | None`, built-in generics, type hints on every signature, `select()` only, routes stay HTTP-only. No `noqa`.
- TypeScript: no `any`, no `!`, no unsafe casts.
- Extend existing tests before writing new ones. No style or class-name assertions.
- Conventional Commits with a lowercase scope, `git commit -F -`. Never mention AI or Claude.
- Use the database from `task-manager-backend/.env`. Do not run migrations against it or create databases without asking. `pytest` uses its configured `*_test` database. Leave Playwright to CI.
- Leave the uncommitted `app/routes/mail_routes.py` change and `test.py` alone.
- Branch: `feat/task-status` from a freshly fetched `origin/main`. `fix/ui-follow-ups` has one commit (`31aa537`) not in the local `origin/main`; check whether it is merged before branching.
- One PR: the backend commits break the current frontend, so both ship together. After release, rolling back the code also needs `alembic downgrade 0016`, which resyncs the old columns.

## Review Focus

- A user renamed "To Do" or "Done" before this release. Expected: their column and its tasks keep that name; a new `To Do` or `Done` is added (Task 1).
- A column renamed only in case. Expected: success, its tasks take the new casing (Task 5).
- A trashed task whose column is renamed, then restored. Expected: it returns in the renamed column (Task 5).
- A repeating task moved to Done, by drag or by deleting its column into Done. Expected: one `Done` history entry, the next occurrence in `To Do` (Tasks 3 and 5).
- A parent project's board must not show sub-project tasks. Expected: `status` + `project` means that project only (Task 4).

## UI rules (from the UI redesign) and board checklist

Board against board (the only member of its family), from `KanbanBoard`, read 2026-12-20. Rules from the redesign plan's type, space, colour and screen checklist (`~/.claude/plans/pasted-content-id-cb91-ui-ux-mellow-panda-of-0d56f781-1a86-494f-9c04-7ba726109ae6.md`).

- [ ] Inbox board — the same `KanbanBoard`, `KanbanColumn`, `ColumnCards`, `KanbanCard`; no second board component
- [ ] Board look — no column boxes or coloured top bars; cards only for tasks, never a card inside a card
- [ ] Buttons — `.btn-*`, one primary per view; "Delete column" is the `Popup` default `failure`
- [ ] Inputs and selects — `.field`
- [ ] Column delete — keeps its confirmation popup (single task delete keeps its Undo toast)
- [ ] Loading, empty, error — the shared states, unchanged
- [ ] Colour — tokens only; remove the raw `slate` classes in `DeleteColumnDialog`. A column's own colour is user data
- [ ] Type 12/14/16px, weights 400–600, spacing on 4/8, radius 6px controls and 8px containers, lucide icons at 16px
- [ ] Keyboard reachable, visible focus, 24px minimum target, no page overflow on narrow screens
- [ ] One term per concept: "To Do" everywhere; column names are shown as stored

---

### Task 1: Additive migration

**Files** (under `task-manager-backend/`):
- Create: `migrations/versions/0017_task_status.py`, `tests/migrations/test_task_status_migration.py`
- Modify: `tests/migrations/test_project_columns_migration.py`

**Interfaces produced:** column `tasks.status String(50) NOT NULL DEFAULT 'To Do'`; a `To Do` and a `Done` column per project; `project_columns.status` nullable.

- [ ] **Step 1: Write the failing test** (pattern: `test_project_columns_migration.py`). Downgrade to `0016`; insert a project with columns `QA Review`, `In Progress`, `done`, and a second with `Todo`, `Shipped`. Insert: completed in `QA Review`, open in `done`, open in `QA Review`, open with no column, completed inbox task. Upgrade to `0017`. Assert statuses `Done`, `To Do`, `QA Review`, `To Do`, `Done`; first project's columns `To Do, QA Review, In Progress, Done`; second's `To Do, Todo, Shipped, Done`.
- [ ] **Step 2:** In `test_project_columns_migration.py` upgrade to `0012`, not `head`.
- [ ] **Step 3: Run** `venv/bin/pytest tests/migrations`. Expected: FAIL.
- [ ] **Step 4: Migration** (`down_revision = "0016"`), dropping no column:

```text
add tasks.status
make project_columns.status nullable
per project: rename a column matching "to do" or "done" in another case to "To Do" or "Done"
per project: add missing "To Do" at position 0 (shift the rest), missing "Done" last
status = 'Done' where is_completed
status = column name where the task has a column, is not completed, and the column is not "Done"
add indexes (user_id, status, completed_at) and (user_id, project_id, status, sort_order)
```

Downgrade: set `is_completed = (status = 'Done')`, `column_id` from the column with the same project and name, fill `project_columns.status` from `name` and make it not null again, then drop `tasks.status` and the new indexes.
- [ ] **Step 5: Run** `venv/bin/pytest tests/migrations`. Expected: PASS, including the round trip.
- [ ] **Step 6: Commit** `feat(database): add task statuses alongside the old columns`

### Task 2: A column's name is its status

**Files:**
- Modify: `app/constants.py`, `app/models/project_columns.py`, `app/schemas/column_schema.py`, `app/services/column_service.py`, `app/demo/seed.py`, `app/mcp/tools/columns.py`
- Test: `tests/routes/test_column_routes.py`, `tests/services/test_demo_seed.py`, `tests/mcp/test_column_tools.py`

**Interfaces produced:**
- `DEFAULT_COLUMNS = (("To Do","#64748b"), ("In Progress","#3b82f6"), ("Done","#10b981"))`
- `ColumnSchema` has no `status`; `ProjectColumn.status` is unmapped; `MAX_COLUMN_STATUS_LENGTH` is removed
- `on_drop` stays until Task 4, derived from the name: `Done` → `complete`, the other defaults → `uncomplete`

- [ ] **Step 1: Change the tests:** a new project lists `To Do`, `In Progress`, `Done`; creating `QA Review` returns that name; a `status` field is rejected.
- [ ] **Step 2: Run** those files. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `venv/bin/ruff check app tests && venv/bin/ruff format app tests && venv/bin/pytest`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(columns)!: use the column name as its status`

### Task 3: Status replaces `is_completed`

**Files:**
- Modify: `app/constants.py`, `app/exceptions.py`, `app/models/tasks.py`, `app/schemas/task_schema.py`, `app/services/{task,subtask,bulk_task,board,column,stats}_service.py`, `app/utils/{task_utils,groups}.py`, `app/run_reminders.py`, `app/demo/seed.py`, `app/mcp/tools/{tasks,subtasks}.py`
- Test: `tests/routes/test_task_routes.py` and every test that writes completion

**Interfaces produced:**
- `class BuiltinStatus(StrEnum)`: `TO_DO="To Do"`, `IN_PROGRESS="In Progress"`, `DONE="Done"`
- `Task.status: Mapped[str]`; `Task.is_completed`: read-only `@hybrid_property`; the old column is unmapped
- `statuses_of(project_id: int | None) -> set[str]` and `ensure_status_in_project(status: str, project_id: int | None) -> None` in `column_service` (`None` → all `BuiltinStatus`)
- `InvalidStatus(AppError)`, `field = "status"`

- [ ] **Step 1: Write the failing tests:**
  - `PATCH {"status": "Done"}` returns `isCompleted: true` and `completedAt`; `"To Do"` clears both
  - `PATCH {"isCompleted": true}` returns 400; an unknown status returns 400
  - completing a repeating task leaves a `Done` history row and a `To Do` head
  - moving a task to a project without its status sets `To Do`; one with a same-named column keeps it
- [ ] **Step 2: Run** `venv/bin/pytest tests/routes/test_task_routes.py`. Expected: FAIL.
- [ ] **Step 3: Model and writers.** Replace every write of `is_completed` with `status`. `GHOST_COPIED_FIELDS` copies `status`. SQL filters use `Task.is_completed` or `~Task.is_completed`, never `.is_(True/False)`. Move the model's indexes to the two added in Task 1.
- [ ] **Step 4: Schema and resolution.** `TaskSchema` loads `status` and dumps `is_completed`. `normalise_state` applies today's `completed_at` rules to `status`, defaulting a full load to `To Do`. Task create and update check a given status with `ensure_status_in_project`; a project change that loses the status sets `To Do`. Bulk complete sends `{"status": "Done"}`; `board_service` maps `on_drop` complete/uncomplete to `Done`/`To Do`. The `is_completed` list filter stays.
- [ ] **Step 5: Run** ruff and `venv/bin/pytest`. Expected: PASS.
- [ ] **Step 6: Commit** `refactor(tasks)!: store completion as a task status`

### Task 4: The board works by status

**Files:**
- Modify: `app/models/{tasks,project_columns}.py`, `app/schemas/{task,column}_schema.py`, `app/services/{board,column,task,bulk_task}_service.py`, `app/services/task_query.py`, `app/utils/task_utils.py`, `app/routes/{column,task}_routes.py`, `app/demo/seed.py`, `app/mcp/tools/{columns,tasks}.py`
- Test: `tests/routes/test_{column,column_filter,bulk_task,bulk_target,order,inbox}_routes.py`, `tests/mcp/test_column_tools.py`, `tests/security/test_mcp_isolation.py`, `tests/services/test_demo_seed.py`

**Interfaces produced:**
- `POST /api/tasks/<id>/board-move {status, afterId?, beforeId?}`; inbox tasks allowed, subtasks rejected
- `POST /api/tasks/bulk-move {ids|filter, status}`
- `GET /api/tasks?status=…`; `column` and `unassigned` removed. With `status`, `project` excludes sub-projects
- `move_task_to_status(user_id, task_id, status, after_id, before_id) -> Task` in `board_service`
- `Task.column_id`, `ProjectColumn.on_drop` and `OnDrop` are gone from the code

- [ ] **Step 1: Rewrite the failing tests:** moving to `Done` completes and to `To Do` reopens; an inbox task moves to `In Progress`; a repeating task moved to `Done` rolls; `?project=<parent>&status=To%20Do` omits a sub-project's task; a bulk filter by status.
- [ ] **Step 2: Run** those files. Expected: FAIL.
- [ ] **Step 3: Implement.** `move_task_to_status` places the task, then calls `apply_task_update(…, {"status": status})`. The route and MCP tool always return the task. `TaskQuery.status` replaces `column`/`unassigned`; `BulkTargetSchema` accepts `group`, `priority` or `status`. `delete_column` selects tasks by project and status, and moves them with `apply_task_update`. Seed sets statuses directly. MCP tool text describes statuses.
- [ ] **Step 4: Run** ruff and `venv/bin/pytest`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(board)!: move tasks between columns by status`

### Task 5: Column rename, delete and restore rules

**Files:**
- Modify: `app/exceptions.py`, `app/schemas/column_schema.py`, `app/services/{column,board,task,project}_service.py`, `app/routes/column_routes.py`, `app/mcp/tools/columns.py`, `AGENTS.md` (backend vocabulary rows `column`, `status`, `on_drop`)
- Test: `tests/routes/test_column_routes.py`, `tests/routes/test_trash_routes.py`

**Interfaces produced:**
- `ColumnLocked(AppError)`: "The To Do and Done columns cannot be renamed or deleted."
- `DELETE /api/columns/<id>` takes exactly one of `{moveToId: int}` or `{trashTasks: true}`
- `delete_column(user_id, column_id, move_to_id: int | None)` lives in `board_service`; `None` means trash

- [ ] **Step 1: Write the failing tests:**
  - renaming `Review` to `QA` sets `QA` on its live and trashed tasks, and not on another project's
  - renaming `Review` to `REVIEW` sets `REVIEW` on its tasks
  - renaming or deleting `To Do` or `Done` returns 400; recolouring them while sending their own name succeeds
  - delete with `moveToId` = Done completes the tasks; with `trashTasks` they are in the trash
  - restoring one of those, its column gone, returns it as `To Do`
  - deleting a project leaves its `Review` tasks `To Do` in the Inbox
  - an empty body or both fields returns 400
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.** Rename: one `update(Task)` over that project and old status. Delete: `apply_task_update` per live top-level task, or `apply_task_trash`. `restore_task` sets `To Do` when the status is not in `statuses_of(task.project_id)`. `delete_project` sets `To Do` on tasks of the deleted projects whose status is not built in. The MCP delete tool describes both choices and that trashing needs the user's confirmation.
- [ ] **Step 4: Run** ruff and `venv/bin/pytest`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(columns): keep task statuses in step with their columns`

### Task 6: Frontend completes tasks with a status

**Files** (under `task-manager-frontend/src/`):
- Modify: `features/tasks/types.ts`, `features/tasks/hooks/{useSetIsCompleted,useEditTask,usePendingWrite}.ts`, `features/tasks/components/SubtaskItem.tsx`, `features/tasks/csvImport.ts`, `pages/DecomposeTask.tsx`, `test/render.tsx`
- Test: the tests beside those files

**Interfaces produced:** `Task.status: string`; `Task.isCompleted` stays read-only; `Task.columnId` stays until Task 7; `export const BUILTIN_STATUS = { toDo: "To Do", inProgress: "In Progress", done: "Done" } as const`; `CreateTaskInput.status?: string`.

- [ ] **Step 1: Change the tests** to expect `status: "Done"` / `"To Do"` in completion and subtask requests and CSV import rows.
- [ ] **Step 2: Run** `npm test -- features/tasks pages`. Expected: FAIL.
- [ ] **Step 3: Implement.** Writes send `status`; the optimistic preview sets `status` and `isCompleted`; `useEditTask` leaves `status` out of the edit request. CSV files keep their `isCompleted` column.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(web): complete tasks by setting their status`

### Task 7: The project board uses statuses

**Files:**
- Modify: `features/columns/{types,api,board,boardCache,dragRef}.ts`, `features/columns/hooks/useColumnMutations.ts`, `features/columns/components/{KanbanBoard,KanbanColumn,ColumnSettings,DeleteColumnDialog,QuickAddCard}.tsx`, `features/tasks/api.ts`, `features/tasks/hooks/{useBulkTaskActions,useEditTask}.ts`, `features/tasks/components/{GroupActionItems,GroupActionsMenu}.tsx`, `features/tasks/types.ts`, `pages/DecomposeTask.tsx`, `test/render.tsx`
- Delete: `features/columns/components/UnassignedColumn.tsx`
- Test: the tests beside those files

**Interfaces produced:**
- `ColumnKey = string`; `BoardMoveInput = { status: string; afterId; beforeId }`
- `applyStatus(task: Task, status: string): Task` replaces `applyOnDrop`
- `columnCategoryParams(projectId: number | null, status: string)`: `{ project, status }` or `{ view: "inbox", status }`
- `type DeleteChoice = { moveToId: number } | { trashTasks: true }`
- `ProjectColumn` loses `status` and `onDrop`; `Task.columnId` and `BoardMoveResult` are removed

- [ ] **Step 1: Change the tests:** cards group by status; a drop sends `status`; no Unassigned column; `To Do` and `Done` settings offer Colour only; renaming refetches tasks; the delete popup preselects "Move to To Do" and "Move to trash" sends `trashTasks`.
- [ ] **Step 2: Run** `npm test -- features/columns features/tasks`. Expected: FAIL.
- [ ] **Step 3: Implement** against the UI rules. The popup has one select, "Its tasks": "Move to <column>" for each other column, then "Move to trash". `useUpdateColumn` also invalidates `["tasks"]`.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): build the board from task statuses`

### Task 8: Inbox board

**Files:**
- Modify: `features/columns/types.ts`, `features/columns/components/{KanbanBoard,KanbanColumn,QuickAddCard}.tsx`, `features/tasks/components/{TasksBody,TasksToolbar,LayoutToggle}.tsx`, `pages/TasksPage.tsx`
- Test: `features/columns/components/KanbanBoard.test.tsx`, `pages/TasksPage.test.tsx`

**Interfaces produced:**
- `BoardColumn = { id: number | null; name: string; colour: string }`; `ProjectColumn` extends it
- `INBOX_COLUMNS: readonly BoardColumn[]`: the three built-ins with the default colours, `id: null`
- `KanbanBoard` takes `projectId: number | null`
- `LayoutToggle` prop `hasProject` becomes `hasBoard = projectId !== null || view === "inbox"`

- [ ] **Step 1: Write the failing tests:** the Inbox offers Board; it shows To Do, In Progress and Done with no settings, drag handle or "Add column"; "All tasks" without a project still says "Select a project to see its board."
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): add a board for the inbox`

### Task 9: End-to-end and final check

- [ ] **Step 1:** Update `task-manager-frontend/e2e/tasks-layout.spec.ts` for the board changes (CI runs it).
- [ ] **Step 2:** `rg -n "column_id|columnId|on_drop|onDrop|unassigned|Unassigned" task-manager-backend/app task-manager-frontend/src`. Expected: only column ids used for reorder and delete.
- [ ] **Step 3:** Walk the UI rules.
- [ ] **Step 4: Commit** `test(web): cover the status board end to end`
- [ ] **Step 5:** Ask before running `0017` against the `.env` database.

## Later, not in this PR

A migration that drops `tasks.is_completed`, `tasks.column_id`, `project_columns.status`, `project_columns.on_drop`, the `on_drop` type and the two old indexes.
