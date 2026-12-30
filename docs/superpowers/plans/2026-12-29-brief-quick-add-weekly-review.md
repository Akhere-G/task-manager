# Daily Brief, Quick-Add Parsing and Weekly Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the daily brief fresh, better informed and actionable; parse quick-add text locally; add a weekly review page.

**Architecture:** Three independent parts, each its own branch and PR, in this order: A (daily brief), B (quick-add), C (weekly review). C reuses the brief's action buttons and undo from A, so A lands first. B touches no file A or C touches and can run in parallel.

**Tech Stack:** Flask, SQLAlchemy 2.0, Alembic, marshmallow, PostgreSQL; React, TypeScript, TanStack Query, date-fns, Vitest, Playwright.

**Spec:** the Decisions section below, plus the single-user review in `docs/competitive-feature-ideas.md` (29 Dec 2026).

## Decisions

1. **The brief is no longer cached.** Every fetch generates a new brief, so Refresh gives a new one. The `daily_briefs` table, the `DailyBrief` model and the demo fixture brief are removed. TanStack Query keeps the brief for 1 hour (`staleTime`, as today), so opening the modal again in that hour costs no AI call.
2. **The brief depends on the time of day.** At `EVENING_HOUR = 18` or later, local time, it reviews today and plans tomorrow. Before that, it covers today.
3. **The brief gets more input:** overdue tasks (top 10 by end date), today's open tasks, what was completed today, tomorrow's tasks (evening only), the count of undated Inbox tasks, and the existing week productivity and project volume.
4. **The brief returns suggested actions** shown as buttons. Each runs in one click and shows an undo toast. The kinds are `snooze` (preset `tomorrow` or `next_week`), `priority` (1–4), `breakdown` (opens `/breakdown/:id`) and `focus` (opens `/pomodoro/:id`). There are at most 4 actions, and each names at most 10 task ids. "Complete" is left out on purpose: undoing the completion of a repeating task is not clean.
5. **The server drops any action it cannot trust:** an unknown kind, a task id not among the tasks sent in the prompt, a bad preset or priority, or `breakdown` or `focus` with anything other than exactly one id. When the AI reply has no valid actions, the brief still shows with none.
6. **Undo restores what the client saw before the action.** For snooze it restores `startAt` and `endAt`; for priority it restores `priority`. It sends one `taskService.update` per task.
7. **Quick-add parses locally, with no AI.** It reads dates, times, durations, `p1`–`p4`, `#project`, `@label` and simple repeats. It shows the parsed parts as chips before saving. The AI form on `/addtask` stays as it is.
8. **`#word` sets a project only when it matches an existing project.** The match is case-insensitive on the project's own name with spaces removed. Otherwise `#word` stays in the title, so `Fix bug #123` keeps its title. `@word` always becomes a label, and the backend creates missing labels through `labelNames`.
9. **Quick-add dates and times:** a date without a time starts at 09:00 and lasts 30 minutes, matching snooze's undated start. A time without a date means today, or tomorrow if that time has already passed. No date and no time leaves the task undated. `for 45m` or `for 1h30` sets the length; the default length is 30 minutes. Dates are written UK style: `12/1`, `12 jan`, `12 January`.
10. **Quick-add repeats:** `daily` and `every day`; `weekly`, `every week` and `every monday` (also several days, as in `every mon and thu`); `every 2 weeks`; `monthly` and `every month`; `yearly` and `every year`. A repeat with no date starts at its next occurrence, from today.
11. **Weekly review is its own page at `/review`**, linked in the sidebar after Stats. It has four sections: "Completed in the last 7 days", "Slipped" (open tasks whose end has passed), "Next 7 days" (open, with minutes per day) and "Stale in the Inbox" (undated and older than 14 days). It also has an AI summary, which the page asks for only when the user clicks "Summarise my week".
12. **Section actions on the review page:** "Move all to next week" on Slipped (bulk snooze `next_week`) and "Delete all" on Stale (bulk delete), each with undo. Each row keeps the normal task row actions.

## Global Constraints

- No comments or docstrings in code; remove stale ones in files you touch (for example the `_store_brief` docstring goes with the function).
- No guards for duplicate or no-op requests: succeed. The frontend disables a button while its request is pending.
- Python: `X | None`, built-in generics, type hints on every signature, `select()` only, routes stay HTTP-only, logic in services. No `noqa`. Run `venv/bin/ruff check app tests`, `venv/bin/ruff format app tests`, `venv/bin/pytest` from `task-manager-backend/`.
- TypeScript: no `any`, no `!`, no unsafe casts; `import type` for types; named exports for new files; one component per file. Must pass `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Extend existing tests before writing new ones. No style or class-name assertions.
- Conventional Commits with a lowercase scope, `git commit -F -`. Never mention AI or Claude.

## Review Focus

1. **The AI reply is not valid JSON or is wrapped in prose.** The brief shows the fallback text, not a crash. Test: `test_brief_with_unparseable_reply_returns_fallback` (Task A2).
2. **The AI names a task id that is not the user's.** The action is dropped, so a click can never touch another user's task. Test: `test_brief_drops_actions_for_unknown_task_ids` (Task A2).
3. **The evening boundary in the user's time zone.** At 17:59 local the brief covers today, and at 18:00 it plans tomorrow, whatever the server's own zone. Test: `test_brief_mode_follows_local_evening_hour` (Task A1).
4. **Quick-add text with a time already past today.** `call mum 8am` typed at 10:00 means tomorrow at 08:00. Test: `parses a past time as tomorrow` (Task B1).
5. **Undo after the data changed.** Undoing a snooze restores the exact `startAt` and `endAt` the client held before, including `null` for an undated task. Test: `undo restores previous dates` (Task A3).

---

## Part A: Daily brief (branch `feat/actionable-brief`)

### Task A1: Brief context with evening mode

**Files:**
- Create: `task-manager-backend/app/services/brief_context.py`
- Test: `task-manager-backend/tests/services/test_brief_context.py`

**Interfaces:**
- Consumes: `get_all_tasks(user_id, TaskQuery)`, `get_brief_stats(user_id)`, `project_paths(user_id)`, `local_today`, `local_day_bounds` (existing).
- Produces:
  - `EVENING_HOUR = 18`
  - `@dataclass(slots=True, frozen=True) class BriefContext` with fields `now: datetime`, `is_evening: bool`, `today: list[Task]`, `completed_today: list[Task]`, `overdue: list[Task]`, `tomorrow: list[Task]`, `undated_inbox_count: int`, `stats: dict[str, Any]` and `paths: dict[int, str]`, plus a property `task_ids -> set[int]` (the integer ids of every real task above; ghost occurrences are left out because they cannot be snoozed in bulk).
  - `build_brief_context(user_id: int, timezone_name: str | None, now: datetime | None = None) -> BriefContext`

- [ ] **Step 1: Write the failing tests**

```python
def test_brief_mode_follows_local_evening_hour(user, ...):
    at_1759 = datetime(2026, 12, 29, 17, 59, tzinfo=ZoneInfo("Europe/London"))
    at_1800 = at_1759 + timedelta(minutes=1)
    assert not build_brief_context(user.id, "Europe/London", at_1759).is_evening
    assert build_brief_context(user.id, "Europe/London", at_1800).is_evening

def test_tomorrow_is_filled_only_in_the_evening(...):
    # a task due tomorrow appears in .tomorrow at 18:00, and .tomorrow == [] at 11:00

def test_overdue_is_capped_at_ten_oldest_first(...):
    # 12 overdue tasks -> 10, ordered by end_at ascending

def test_task_ids_cover_every_listed_task(...):
```

- [ ] **Step 2: Run them and see them fail**

Run: `venv/bin/pytest tests/services/test_brief_context.py -v`. Expected: FAIL with an ImportError.

- [ ] **Step 3: Implement `build_brief_context`** using `TaskQuery` with `group="overdue"`, `group="today"`, the completed-today window, and the next day's bounds for `tomorrow`. Count undated Inbox tasks with `view="inbox"` and no dates. Run every query through `get_all_tasks`, so ghost occurrences and filters stay as they are.

- [ ] **Step 4: Run the tests and see them pass.**

- [ ] **Step 5: Commit** `feat(ai): gather the daily brief's context with an evening mode`

### Task A2: Uncached brief that returns actions

**Files:**
- Modify: `task-manager-backend/app/services/ai_service.py` (replace `_brief_prompt`, `generate_daily_brief`; delete `_find_brief`, `_store_brief`)
- Create: `task-manager-backend/app/services/brief_actions.py`
- Modify: `task-manager-backend/app/routes/ai_routes.py`
- Delete: `task-manager-backend/app/models/ai.py` (and its import in `app/models/__init__.py`)
- Create: `task-manager-backend/migrations/versions/0019_drop_daily_briefs.py` (`down_revision = "0018"`; the downgrade recreates the table as `0001_baseline` defined it)
- Modify: `task-manager-backend/app/demo/seed.py` and its fixture (remove the brief)
- Test: `task-manager-backend/tests/routes/test_daily_brief_routes.py`, `tests/services/test_ai_service.py`

**Interfaces:**
- Consumes: `build_brief_context`, `BriefContext.task_ids` (A1); `_extract_json`, `get_generated_text` (existing).
- Produces:
  - `BRIEF_ACTION_KINDS = ("snooze", "priority", "breakdown", "focus")`, `MAX_BRIEF_ACTIONS = 4`, `MAX_BRIEF_ACTION_TASKS = 10`
  - `valid_brief_actions(raw: Any, allowed_ids: set[int]) -> list[dict[str, Any]]` in `brief_actions.py`. Each action is `{"kind", "label", "taskIds", "preset"?, "priority"?}`.
  - `generate_daily_brief(user_id: int, timezone_name: str | None) -> tuple[str, list[dict[str, Any]], bool]`
  - `GET /api/ai/daily-brief` → `{"success": True, "brief": str, "actions": [...], "fallback": bool}`

- [ ] **Step 1: Write the failing tests** (extend `test_daily_brief_routes.py`, with the AI call mocked as that file already does)

```python
def test_each_fetch_generates_a_new_brief(client, auth, mock_ai):
    mock_ai.side_effect = [reply("one"), reply("two")]
    assert get_brief(client)["brief"] == "one"
    assert get_brief(client)["brief"] == "two"

def test_brief_returns_valid_actions(...):
    # AI returns {"markdown": "...", "actions": [{"kind": "snooze", "label": "Snooze 2 overdue to tomorrow",
    #   "taskIds": [a, b], "preset": "tomorrow"}]} -> response actions equals that list

def test_brief_drops_actions_for_unknown_task_ids(...):
    # another user's task id, and an id not in the context -> actions == []

def test_brief_drops_malformed_actions(...):
    # kind "complete"; priority 7; preset "someday"; breakdown with 2 ids; 6 actions -> first 4 valid only

def test_brief_with_unparseable_reply_returns_fallback(...):
    # reply "Sure! here you go" -> fallback True, brief == FALLBACK_BRIEF, actions == []
```

Delete the tests that check the old cache, such as a second fetch returning the stored brief.

- [ ] **Step 2: Run them and see them fail.**

- [ ] **Step 3: Implement.**
  - The new `_brief_prompt(ctx: BriefContext) -> str` lists every task as `[id] title (P#, project, start - end)`. In the evening it asks for "today's wins, what slipped, and the plan for tomorrow". Otherwise it asks for "the vibe check, the main event, overdue, and workload against the average". It asks for ONLY a JSON object `{"markdown": str (under 150 words, British English), "actions": [...]}` and describes the four action kinds and their limits from Decision 4.
  - `generate_daily_brief` builds the context, asks the model, reads the reply with `_extract_json`, and passes `actions` through `valid_brief_actions(raw, ctx.task_ids)`.

- [ ] **Step 4: Write and run the migration test.** Extend `tests/migrations/test_migration_roundtrip.py` if it covers each revision; otherwise no new test. Run `venv/bin/pytest`, `ruff check`, `ruff format`.

- [ ] **Step 5: Commit** in three commits: `feat(ai): return suggested actions with the daily brief`, `feat(ai)!: generate the daily brief on every request`, `feat(database): drop the daily briefs table`.

### Task A3: Run an action with undo

**Files:**
- Create: `task-manager-frontend/src/features/ai/hooks/useRunBriefAction.ts`
- Test: `task-manager-frontend/src/features/ai/hooks/useRunBriefAction.test.tsx`

**Interfaces:**
- Consumes: `taskService.bulkSnooze`, `taskService.bulkPriority`, `taskService.getById`, `taskService.update`, `useToast().showMessage(message, { label: "Undo", onClick })`, `refreshTasksAndStats`.
- Produces: `useRunBriefAction(): { run: (action: BriefAction) => Promise<void>; isPending: boolean }`. It is reused by Part C.

- [ ] **Step 1: Write the failing tests:** `undo restores previous dates` (snooze a dated task and an undated task, click Undo, and expect `update` called with each task's original `startAt` and `endAt`, including `null`); `undo restores previous priorities`; and a failed bulk call shows an error toast with no Undo.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** Snapshot the tasks with `getById` for each id, run the bulk call, then toast `"<label> done"` with Undo. Undo runs `update` once per task with the snapshot's fields, then refreshes tasks and stats.
- [ ] **Step 4: Run the tests and see them pass.**
- [ ] **Step 5: Commit** `feat(web): run brief actions in one click with undo`

### Task A4: Show the brief's actions as buttons

**Files:**
- Modify: `task-manager-frontend/src/features/ai/api.ts` (`DailyBrief` gains `actions: BriefAction[]`)
- Create: `task-manager-frontend/src/features/ai/briefActions.ts` (types)
- Create: `task-manager-frontend/src/features/ai/components/BriefActions.tsx`
- Modify: `task-manager-frontend/src/features/ai/components/DailyBrief.tsx`
- Test: `task-manager-frontend/src/features/ai/components/DailyBrief.test.tsx` (create it if none exists)

**Interfaces:**
- Produces:

```ts
export type BriefAction =
  | { kind: "snooze"; label: string; taskIds: number[]; preset: "tomorrow" | "next_week" }
  | { kind: "priority"; label: string; taskIds: number[]; priority: Priority }
  | { kind: "breakdown" | "focus"; label: string; taskIds: [number] };
```
  - `BriefActions({ actions }: { actions: BriefAction[] })` renders one button per action, using the label as its text. `breakdown` and `focus` navigate. `snooze` and `priority` call `useRunBriefAction` (A3), and a button disables itself while it runs and hides once it is done.

- [ ] **Step 1: Write the failing tests:** buttons render with their labels; a `focus` click navigates to `/pomodoro/<id>`; a snooze button is disabled while pending and gone after success; no actions section renders when `actions` is empty.
- [ ] **Step 2: Run them and see them fail** (`npm test -- DailyBrief`).
- [ ] **Step 3: Implement.** Put the buttons below the markdown in `BriefModal`.
- [ ] **Step 4: Run the tests and see them pass.**
- [ ] **Step 5: Commit** `feat(web): show the daily brief's suggested actions as buttons`

### Task A5: End-to-end check

- [ ] Extend the existing daily-brief e2e spec (or the `tasks` spec if the brief is covered there) with the mocked AI returning one snooze action. Click it, check that the task moved to tomorrow, click Undo, and check it is back.
- [ ] Run the e2e suite, lint, typecheck, test and build.
- [ ] Commit `test(e2e): snooze from the daily brief and undo`

---

## Part B: Quick-add parsing (branch `feat/quick-add-parsing`)

### Task B1: Pure parser

**Files:**
- Create: `task-manager-frontend/src/features/tasks/quickAdd/parseQuickAdd.ts`
- Create: `task-manager-frontend/src/features/tasks/quickAdd/dateTokens.ts` (dates, times, durations)
- Create: `task-manager-frontend/src/features/tasks/quickAdd/repeatTokens.ts`
- Test: `task-manager-frontend/src/features/tasks/quickAdd/parseQuickAdd.test.ts`

**Interfaces:**
- Produces:

```ts
export interface ProjectRef { id: number; name: string }
export interface QuickAddResult {
  title: string;
  priority: Priority;
  projectId: number | null;
  labelNames: string[];
  startAt: Date | null;
  endAt: Date | null;
  repeat: { repeatBy: RepeatBy; repeatInterval: number; repeatDays: number[] | null } | null;
}
export function parseQuickAdd(text: string, now: Date, projects: ProjectRef[]): QuickAddResult;
```

Every token it recognises is removed from the title, and the remaining spaces are collapsed. Weekday numbers follow the backend: Monday is 0.

- [ ] **Step 1: Write the failing table test** (`it.each`), with `now = 2026-12-29 10:00` (a Tuesday) and projects `[{id: 1, name: "Finance"}, {id: 2, name: "Side Projects"}]`:

| Input | Expect |
|---|---|
| `Pay rent tomorrow 9am p2 #finance @bills` | title `Pay rent`, P2, project 1, labels `["bills"]`, 30 Dec 09:00–09:30 |
| `call mum 8am` | 30 Dec 08:00 (`parses a past time as tomorrow`) |
| `call mum 2pm` | 29 Dec 14:00–14:30 |
| `dentist 12 jan 14:30 for 1h` | 12 Jan 2027 14:30–15:30 |
| `review 12/1` | 12 Jan 2027 09:00–09:30 |
| `Fix bug #123` | title `Fix bug #123`, project null |
| `plan #sideprojects friday` | project 2, 1 Jan 2027 09:00 |
| `gym every mon and thu 7am` | weekly, interval 1, days `[0, 3]`, start 31 Dec 2026 07:00 (next Thursday) |
| `water plants every 2 weeks` | weekly, interval 2, days null, start 29 Dec 09:00 |
| `pay card monthly` | monthly, interval 1 |
| `just a note` | undated, P4, no repeat, title unchanged |

- [ ] **Step 2: Run it and see it fail** (`npm test -- parseQuickAdd`).
- [ ] **Step 3: Implement** with date-fns (`addDays`, `nextDay`, `set`, `isBefore`). Use one regex per token kind, applied in this order: repeat, duration, date, time, priority, label, project.
- [ ] **Step 4: Run the tests and see them pass.**
- [ ] **Step 5: Commit** `feat(web): parse dates, priority, project, labels and repeats from quick-add text`

### Task B2: Quick capture uses the parser, with a preview

**Files:**
- Modify: `task-manager-frontend/src/features/tasks/components/QuickCapture.tsx`
- Create: `task-manager-frontend/src/features/tasks/components/QuickAddPreview.tsx`
- Modify: `task-manager-frontend/src/features/tasks/types.ts` (`CreateTaskInput` gains `labelNames?: string[]` if it lacks it)
- Test: `task-manager-frontend/src/features/tasks/components/QuickCapture.test.tsx`

**Interfaces:**
- Consumes: `parseQuickAdd` (B1), `useProjects()`, `useCreateTask`.
- Produces: `QuickAddPreview({ result }: { result: QuickAddResult })` shows chips for date and time, priority, project, labels and repeat. It renders nothing when only a title was parsed.

- [ ] **Step 1: Extend the tests:** typing `Pay rent tomorrow 9am p2 #finance` shows the chips, and submitting calls `createTask` with `title: "Pay rent"`, `priority: 2`, `projectId: 1` and ISO `startAt`/`endAt`; a repeat input sends `isRepeating: true` and the repeat fields; plain text still creates an undated P4 task, as today.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** Derive the result with `parseQuickAdd(title, new Date(), projects)` during render; it is not state. The `trackEvent` source stays `quick_capture`, plus a `parsed: boolean` property.
- [ ] **Step 4: Run the tests and see them pass.** Then run lint, typecheck and build.
- [ ] **Step 5: Commit** `feat(web): create quick-add tasks from parsed text with a preview`

---

## Part C: Weekly review (branch `feat/weekly-review`, after Part A is merged)

### Task C1: Review service and route

**Files:**
- Create: `task-manager-backend/app/services/review_service.py`
- Create: `task-manager-backend/app/routes/review_routes.py` (register the blueprint where the others are registered)
- Modify: `task-manager-backend/app/schemas/task_schema.py` (`WeeklyReviewSchema`)
- Test: `task-manager-backend/tests/routes/test_review_routes.py`

**Interfaces:**
- Produces:
  - `REVIEW_DAYS = 7`, `STALE_INBOX_DAYS = 14`, `MAX_REVIEW_TASKS = 50`
  - `weekly_review(user_id: int, timezone_name: str | None, now: datetime | None = None) -> dict[str, Any]`, with keys `completed`, `slipped`, `upcoming` (lists of `Task`), `upcomingByDay` (a list of `{date, count, totalMinutes}`) and `staleInbox`. Each list is capped at `MAX_REVIEW_TASKS` and comes with a `...Total` count.
  - `GET /api/review/weekly?zone=<tz>` → `WeeklyReviewSchema` (JWT required)

- [ ] **Step 1: Write the failing tests:** each section holds the right tasks and leaves out the rest. An undated Inbox task 15 days old is stale and one 13 days old is not. Trashed tasks are never listed. A completed task from 8 days ago is left out. The days in `upcomingByDay` follow the zone. Another user's tasks never appear.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement** through `get_all_tasks` and `TaskQuery` (`group="overdue"` for slipped) wherever an existing filter fits. Add a `TaskQuery` field only where none does, such as `created_before` for stale tasks.
- [ ] **Step 4: Run the tests and see them pass.** Then run ruff.
- [ ] **Step 5: Commit** `feat(tasks): weekly review of completed, slipped, upcoming and stale tasks`

### Task C2: AI weekly summary

**Files:**
- Modify: `task-manager-backend/app/services/ai_service.py` (`summarise_week`)
- Modify: `task-manager-backend/app/routes/ai_routes.py`
- Test: `task-manager-backend/tests/routes/test_ai_routes.py`

**Interfaces:**
- Consumes: `weekly_review` (C1), `valid_brief_actions` (A2).
- Produces: `POST /api/ai/weekly-review?zone=<tz>` → `{"summary": str, "actions": [...]}`, limited by `ai_daily_limit` with scope `ai-daily`. It raises `AIUnavailable` when the reply cannot be read.

- [ ] **Step 1: Write the failing tests:** the summary and valid actions are returned; actions for tasks that are not in the review are dropped; an unreadable reply gives the same error status the decompose route gives.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement** with a prompt asking for "what went well, what slipped and why it might have, what to drop, and the shape of next week", under 200 words, British English, in the same JSON shape as the brief.
- [ ] **Step 4: Run the tests and see them pass.**
- [ ] **Step 5: Commit** `feat(ai): summarise the week with suggested actions`

### Task C3: Review page

**Files:**
- Create: `task-manager-frontend/src/features/review/api.ts`, `hooks/useWeeklyReview.ts`, `hooks/useWeekSummary.ts`
- Create: `task-manager-frontend/src/features/review/components/ReviewSection.tsx`, `WeekSummary.tsx`
- Create: `task-manager-frontend/src/pages/WeeklyReview.tsx` (export it from `pages/index.ts`)
- Modify: `task-manager-frontend/src/App.tsx` (the `/review` protected route), `src/components/layout/AppSidebar.tsx` ("Review" after Stats)
- Test: `task-manager-frontend/src/pages/WeeklyReview.test.tsx`, `src/components/layout/AppSidebar.test.tsx` (extend its order assertions)

**Interfaces:**
- Consumes: `GET /api/review/weekly`, `POST /api/ai/weekly-review`, `TaskRow`, `BriefActions` (A4), `useBulkTaskActions().snooze` and `.remove`, `useRestoreTask`, `useToast`.
- Produces: `ReviewSection({ title, tasks, total, action? })`, where `action` is an optional `{ label: string; run: () => Promise<void> }` that is disabled while pending.

- [ ] **Step 1: Write the failing tests:** all four sections render with their counts; a section with nothing in it shows a single line such as "Nothing slipped"; "Move all to next week" calls a bulk snooze with the slipped ids and preset `next_week`, and Undo restores the dates (reuse the snapshot logic from A3 by extracting `snapshotTasks`/`restoreTasks` from `useRunBriefAction` into `features/tasks/undoSnapshot.ts` now that there is a second user); "Delete all" on Stale calls a bulk delete and Undo restores each task; "Summarise my week" shows the summary and its action buttons, and is disabled while pending.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests and see them pass.** Then run lint, typecheck and build.
- [ ] **Step 5: Commit** in two commits: `refactor(web): share task snapshots for undo` and `feat(web): weekly review page`.

### Task C4: End-to-end check and docs

- [ ] Add `e2e/weekly-review.spec.ts`: seed a slipped task, open `/review`, click "Move all to next week", see the task under "Next 7 days", click Undo, and see it back under "Slipped".
- [ ] Update the README feature list. In `docs/competitive-feature-ideas.md`, mark the weekly review, quick-add parsing and the brief as done.
- [ ] Commit `test(e2e): move slipped tasks from the weekly review and undo`
