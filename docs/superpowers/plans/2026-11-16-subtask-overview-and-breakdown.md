# Subtask Overview, Reorder and Breakdown Replace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clicking a task card title opens the overview popup; subtasks there are draggable accordions; the breakdown page prefills from existing subtasks, the AI may keep or drop them, and saving replaces the saved subtasks.

**Architecture:** Two new backend subtask endpoints (replace, reorder) in `subtask_service.py`; the AI decompose request carries existing subtasks as `{title, description}` and the service stops filtering its output. Frontend reuses the existing View popup, dnd-kit, `useGetTask` and TanStack Query mutations.

**Tech Stack:** Flask, SQLAlchemy 2.0, marshmallow, pytest; React 19, TypeScript strict, TanStack Query, `@dnd-kit/sortable`, vitest, Testing Library.

**Spec:** design agreed in the conversation of 2026-11-16 (no separate doc); its decisions are the Global Constraints below.

## Global Constraints

- Title click opens the **existing** View popup (`openPopup(task, PopupModes.View)`); no new route or page.
- Backend changes are in scope; routes stay HTTP-only, logic in `app/services/subtask_service.py`.
- Replace endpoint: `PUT /api/tasks/<id>/subtasks`, body `SubtasksCreateSchema`, replaces **everything**; old subtasks are soft-deleted like a normal delete (`set_subtasks_deleted`), completed state is not preserved.
- Reorder endpoint: `PUT /api/tasks/<id>/subtasks/order`, body `{"ids": [int, ...]}` = the complete ordered list of the parent's live subtasks; server renumbers `position` 0..n-1.
- AI: existing subtasks are sent as `existingSubtasks: {title, description}[]`; the prompt says to factor them in where they fit but return the best 3-7 steps even if that drops or rewrites some; the server no longer removes AI steps whose title matches an existing subtask.
- "Decompose" replaces the **staged** list with the AI result; "Save" replaces the **saved** subtasks with the staged list.
- Breakdown page: staged list is derived from loaded subtasks until the user edits or generates (no mirroring `useEffect`); the Decompose button is disabled while the task query is fetching.
- Subtask accordion: button with `aria-expanded` reveals the description; subtasks without a description are not expandable; drag handle is a `GripVertical` button.
- Python: modern syntax, type hints, no `noqa`; pass `venv/bin/ruff check app tests`, `venv/bin/ruff format app tests`, `venv/bin/pytest`.
- TypeScript: no `any`, no `!`, no enums, named exports where the file already uses them, no disabled lint rules; pass `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Conventional Commits, lowercase scope, one commit per task, no AI mention. `docs/` plan file is not committed.

## Review Focus

- Reorder with ids that are not exactly the parent's live subtasks (missing, extra, duplicate, another user's): 400/404, nothing changes.
- Replace with a task that is itself a subtask or belongs to another user: `SubtaskParentInvalid` / `TaskNotFound`, nothing deleted.
- Replace when the new insert fails validation: old subtasks must remain (single transaction).
- Dragging while a reorder request is in flight, or a failed reorder: list must roll back to server order.
- Breakdown page for a task with zero subtasks, and Decompose clicked before the task query finished.

---

### Task 1: Replace subtasks endpoint

**Files:**
- Modify: `task-manager-backend/app/services/subtask_service.py`
- Modify: `task-manager-backend/app/routes/task_routes.py` (next to `add_task_subtasks`)
- Test: `task-manager-backend/tests/routes/test_subtask_routes.py`

**Interfaces:**
- Produces: `replace_subtasks(user_id: int, parent_id: int, items: list[dict[str, Any]]) -> list[Task]`; route `PUT /api/tasks/<int:task_id>/subtasks` returning `{"subtasks": [...]}` with status 200.

- [ ] **Step 1: Write failing route tests** in `test_subtask_routes.py`, following the file's existing fixtures: `test_put_replaces_all_subtasks` (parent has two subtasks, one completed; PUT two new items; response titles equal the new items in order; GET parent shows only the new ones, `subtaskCount == 2`, old ones appear in trash/are `is_deleted`), `test_put_with_invalid_item_keeps_old_subtasks` (item with empty title → 400, old subtasks still returned by GET), `test_put_on_a_subtask_is_rejected` (parent is itself a subtask → 400), `test_put_on_another_users_task_is_404`.
- [ ] **Step 2: Run** `venv/bin/pytest tests/routes/test_subtask_routes.py -k put -v`. Expected: FAIL (405/404).
- [ ] **Step 3: Implement `replace_subtasks`** in `subtask_service.py`. Refactor `add_subtasks` so the insert logic (position calc, `add_all`, `flush`, `series_id`) lives in a private helper without committing; both `add_subtasks` and `replace_subtasks` call it and commit once. `replace_subtasks` locks the parent via `_top_level_parent`, soft-deletes live subtasks (`is_deleted=True, deleted_at=utc_now()`; reuse or extend `set_subtasks_deleted` so no duplicate update logic), then inserts. Compute first position after the deletes so new positions start at 0.
- [ ] **Step 4: Add the route** `PUT /api/tasks/<int:task_id>/subtasks` using `SubtasksCreateSchema` and `SubtaskSchema(many=True)`, status 200.
- [ ] **Step 5: Run** the new tests plus the whole file, then `venv/bin/ruff check app tests && venv/bin/ruff format app tests`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(subtasks): replace a task's subtasks in one request`.

### Task 2: Reorder subtasks endpoint

**Files:**
- Modify: `task-manager-backend/app/schemas/task_schema.py` (add `SubtaskOrderSchema`)
- Modify: `task-manager-backend/app/services/subtask_service.py`
- Modify: `task-manager-backend/app/routes/task_routes.py`
- Modify: `task-manager-backend/app/exceptions.py` (add `InvalidSubtaskOrder(AppError)`, field `ids`, message "List every subtask of this task exactly once.")
- Test: `task-manager-backend/tests/routes/test_subtask_routes.py`

**Interfaces:**
- Produces: `SubtaskOrderSchema` with `ids = List(Integer(strict=True), required=True)`; `reorder_subtasks(user_id: int, parent_id: int, ids: list[int]) -> list[Task]`; route `PUT /api/tasks/<int:task_id>/subtasks/order` returning `{"subtasks": [...]}` in the new order.

- [ ] **Step 1: Write failing tests**: `test_order_renumbers_positions` (3 subtasks, send reversed ids; GET parent lists them reversed with positions 0,1,2), `test_order_rejects_missing_extra_or_duplicate_ids` (each → 400, order unchanged), `test_order_rejects_another_users_subtask_ids` (400, other user's positions unchanged), `test_order_on_unknown_parent_is_404`.
- [ ] **Step 2: Run** `venv/bin/pytest tests/routes/test_subtask_routes.py -k order -v`. Expected: FAIL.
- [ ] **Step 3: Implement** `reorder_subtasks`: lock parent via `_top_level_parent`; load live subtask ids; if `sorted(ids) != sorted(live_ids)` raise `InvalidSubtaskOrder`; single `update(Task)` with `[{"id": id, "position": index}]` rows; commit; return `attach_subtasks`-ordered list.
- [ ] **Step 4: Add schema, exception and route.** Route must be registered so `/subtasks/order` does not clash with `/subtasks`.
- [ ] **Step 5: Run** full backend checks: `venv/bin/pytest && venv/bin/ruff check app tests && venv/bin/ruff format app tests`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(subtasks): reorder a task's subtasks`.

### Task 3: AI breakdown factors in existing subtasks

**Files:**
- Modify: `task-manager-backend/app/schemas/ai_schema.py` (`existing_subtasks` becomes a list of nested `{title, description}`; keep `MAX_EXISTING_SUBTASKS`, `MAX_DECOMPOSE_TITLE_LENGTH`, `MAX_DECOMPOSE_DESCRIPTION_LENGTH` limits; description nullable)
- Modify: `task-manager-backend/app/services/ai_service.py` (`_decompose_prompt`, `decompose_task`)
- Modify: `task-manager-backend/app/routes/ai_routes.py` only if the call shape changes
- Test: `task-manager-backend/tests/services/test_ai_service.py`, `task-manager-backend/tests/routes/test_ai_routes.py`

**Interfaces:**
- Consumes/Produces: `ExistingSubtask = TypedDict("title: str, description: str | None")` (define in `ai_service.py`); `decompose_task(title, description, start_at, end_at, existing_subtasks: list[ExistingSubtask] | None = None) -> list[dict[str, Any]]`.

- [ ] **Step 1: Update tests.** Rename `test_decompose_tells_the_model_about_existing_subtasks_and_drops_repeats` to `..._and_keeps_whatever_the_model_returns`: model returns `Book flights` and `pack `; assert both titles come back, the prompt contains `- Pack` and the existing description, and contains the phrase "even if" (the drop-permission instruction). Update `test_decompose_passes_existing_subtasks_to_the_service` to post `[{"title": "Pack", "description": "Light bag"}]` and assert `call_args.args[-1]` equals it; keep the 51-item 400 case and add a 400 case for a title over 255 characters.
- [ ] **Step 2: Run** `venv/bin/pytest tests/services/test_ai_service.py tests/routes/test_ai_routes.py -v`. Expected: FAIL.
- [ ] **Step 3: Implement.** Prompt text replaces "do not repeat them" with: existing subtasks listed as `- title: description`, then "Factor these in where they fit, but ultimately return the best list of steps for the task, even if that means dropping or rewording some of them." Remove the `known`/`new_tasks` filter in `decompose_task`; keep popping `project`.
- [ ] **Step 4: Run** `venv/bin/pytest && venv/bin/ruff check app tests && venv/bin/ruff format app tests`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ai): let breakdown rework existing subtasks`.

### Task 4: Frontend API and hooks

**Files:**
- Modify: `task-manager-frontend/src/features/tasks/api.ts` (add `replaceSubtasks`, `reorderSubtasks`)
- Modify: `task-manager-frontend/src/features/ai/api.ts` (`decomposeTask` second argument becomes `SubtaskInput[]`-shaped `{title, description}[]`)
- Create: `task-manager-frontend/src/features/tasks/hooks/useReplaceSubtasks.ts`
- Create: `task-manager-frontend/src/features/tasks/hooks/useReorderSubtasks.ts`
- Modify: `task-manager-frontend/src/features/tasks/order.ts` (make `reorder` generic over `{ id: number }` items; keep the `Task` call site compiling and its tests green)
- Test: `task-manager-frontend/src/features/tasks/order.test.ts`, new `useReorderSubtasks.test.tsx`

**Interfaces:**
- Produces: `taskService.replaceSubtasks(parentId: number, subtasks: SubtaskInput[]): Promise<Subtask[]>`; `taskService.reorderSubtasks(parentId: number, ids: number[]): Promise<Subtask[]>`; `useReplaceSubtasks(parentId: number)` (invalidates `["tasks"]`); `useReorderSubtasks(parentId: number)` whose mutate input is `{ ids: number[]; reordered: Subtask[] }`; generic `reorder<T extends { id: number }>(items: T[], activeId: number, overId: number): { items: T[]; ids: number[] } | null` (rename the existing return shape at its single caller in `TaskList.tsx` or keep `tasks`/`move` by wrapping, whichever keeps the diff smaller and tests passing).

- [ ] **Step 1: Write failing tests.** `useReorderSubtasks.test.tsx`: optimistic update puts `["tasks",{id:parentId}].subtasks` in `reordered` order immediately; on a 500 it restores the previous order; after settle it invalidates. Extend `order.test.ts` with a subtask-shaped list.
- [ ] **Step 2: Run** `npm test -- order useReorderSubtasks`. Expected: FAIL.
- [ ] **Step 3: Implement** the service methods (`PUT` to the two URLs, unwrap `.data.subtasks`), the two hooks (mirror `useMoveTask.ts` for the optimistic pattern, targeting the single task cache entry), and the generic `reorder`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(subtasks): client calls for replace and reorder`.

### Task 5: Title opens the overview popup

**Files:**
- Modify: `task-manager-frontend/src/features/tasks/components/TaskCard.tsx`
- Modify: `task-manager-frontend/src/features/tasks/components/TaskDetails.tsx`
- Modify: `task-manager-frontend/src/pages/DecomposeTask.tsx` (source card and staged cards pass `showOpen={false}`)
- Test: new `task-manager-frontend/src/features/tasks/components/TaskCard.test.tsx`

**Interfaces:**
- Produces: `TaskCard` prop `showOpen?: boolean` (default `true`) and `onOpen: (task: Task) => void` on the inner card; the connected wrapper supplies `onOpen={(task) => openPopup(task, PopupModes.View)}`. When `showOpen` is true the title renders as a `<button>` with `aria-label="Open task: {title}"`; otherwise plain text as today. Ghost tasks open with `{ ...task, id: seriesId }` only if the existing View flow needs it; check `openPopup` and mirror how `TaskCardSmall` calls it.

- [ ] **Step 1: Write failing tests**: clicking the title calls `openPopup` with the task (assert the popup mode via the real context or a mocked `useTaskContext`, following `TaskPopups.test.tsx`); `showOpen={false}` renders no button; the completed-toggle and footer buttons do not trigger open.
- [ ] **Step 2: Run** `npm test -- TaskCard`. Expected: FAIL.
- [ ] **Step 3: Implement** the prop and button. `TaskDetails` passes `showOpen={false}` (card already inside the popup).
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(tasks): open the overview from a card title`.

### Task 6: Subtask accordion and drag reorder

**Files:**
- Create: `task-manager-frontend/src/features/tasks/components/SubtaskItem.tsx` (one sortable row: grip handle, checkbox + title, expand button when `description` is non-empty, delete button, description panel)
- Modify: `task-manager-frontend/src/features/tasks/components/SubtaskChecklist.tsx` (wrap list in `DndContext` + `SortableContext`, render `SubtaskItem`, call `useReorderSubtasks(parentId)` on drag end using `reorder`)
- Test: `task-manager-frontend/src/features/tasks/components/SubtaskChecklist.test.tsx`, new `SubtaskItem.test.tsx`

**Interfaces:**
- Consumes: `useReorderSubtasks`, `reorder` (Task 4). Produces: `SubtaskItem({ subtask }: { subtask: Subtask })`, a default or named export matching sibling files.

- [ ] **Step 1: Write failing tests**: expanding a subtask with a description shows it and toggles `aria-expanded`; a subtask without a description has no expand button; the grip has `aria-label="Reorder subtask {title}"`; the existing checkbox/delete/add/progress tests still pass; keyboard reorder (focus grip, Space, ArrowDown, Space — dnd-kit `KeyboardSensor`) sends `PUT /tasks/1/subtasks/order` with the new id order; a failed request restores the old order. Reuse the sensor setup from `TaskList.tsx`.
- [ ] **Step 2: Run** `npm test -- Subtask`. Expected: FAIL.
- [ ] **Step 3: Implement** the component and wiring, reusing `TaskList.tsx`'s sensors and drag-end pattern rather than a new abstraction; the description panel id is wired to `aria-controls`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(subtasks): accordion rows with drag reorder`.

### Task 7: Breakdown prefill and replace

**Files:**
- Modify: `task-manager-frontend/src/pages/DecomposeTask.tsx`
- Modify: `task-manager-frontend/src/pages/DecomposeTask.test.tsx`

**Interfaces:**
- Consumes: `useReplaceSubtasks(parentId)` (Task 4), `aiService.decomposeTask(task, existing: {title, description}[])`.

- [ ] **Step 1: Update/add failing tests**: (a) a parent with two subtasks renders them as staged cards on load and "Save N Subtasks" shows 2; (b) Decompose is disabled while `GET tasks/1` is pending/refetching and enabled after; (c) Decompose posts `existingSubtasks` with titles and descriptions and the response replaces the staged cards (a previously staged-but-dropped title disappears); (d) Save sends `PUT /tasks/1/subtasks` (not POST) with the staged list and navigates to `/?task=1`; (e) a parent with no subtasks shows the empty "Break this task down" state.
- [ ] **Step 2: Run** `npm test -- DecomposeTask`. Expected: FAIL.
- [ ] **Step 3: Implement.** Hold only the user's overrides in state (`stagedOverride: Task[] | null`); `stagedTasks = stagedOverride ?? toStagedTasks(parentTask.subtasks)`. Convert subtasks with the existing `toStagedTask`. `handleDecompose` sends `parentTask.subtasks` as `{title, description}` and sets the override; Clear sets it to `[]`; edit/add/delete/drag update the override starting from the derived list. Disable the Decompose and Regenerate buttons while the task query `isFetching`. `handleConfirmAll` uses `useReplaceSubtasks`. Remove now-unused `idCount` logic only if it becomes dead; keep ids unique across prefilled subtasks (use subtask ids as staged ids and a counter above the max for new ones).
- [ ] **Step 4: Run** full frontend gate: `npm run lint && npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(breakdown): prefill from existing subtasks and replace on save`.

### Task 8: End-to-end check

- [ ] **Step 1:** From `task-manager-backend/` run `venv/bin/pytest && venv/bin/ruff check app tests && venv/bin/ruff format --check app tests`. Expected: all pass.
- [ ] **Step 2:** From `task-manager-frontend/` run `npm run lint && npm run typecheck && npm test && npm run build`. Expected: all pass.
- [ ] **Step 3:** Start the app, open a task by its card title, expand a subtask, drag to reorder and reload to confirm the order persists, then run breakdown twice and confirm Save replaces rather than appends. Report anything not verified in the browser.
