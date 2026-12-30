# What shipped since Sunday 15 Nov 2026

A plain-language explainer of everything that landed between Sunday 15 Nov and Tuesday 17 Nov 2026.
It is built from `git log` and the diffs themselves, not from memory. Nothing in this document changes code.

**Scope:** 49 commits (2 are merge commits), 191 files, +8,680 / −1,875 lines
(backend: 37 files, +1,320 / −351; frontend: 153 files, +7,358 / −1,523).

| # | Unit of work | Where it lives | Commits | Size | Status |
|---|---|---|---|---|---|
| 1 | Cookie consent, Terms and Privacy pages | Direct to `main` (Sun 15 Nov) | 2 | 28 files, +782 / −30 | Merged |
| 2 | PR #54 `feat/subtask-overview` | Merged Tue 17 Nov 12:45 | 8 | 26 files, +978 / −170 | Merged |
| 3 | PR #55 `feat/tasks-views-redesign` | Merged Tue 17 Nov 13:54 | 28 | 119 files, +5,748 / −1,547 | Merged |
| 4 | Bulk action bar and daily brief polish | Direct to `main` (`cec6189`) | 1 | 4 files, +79 / −64 | Merged |
| 5 | `feat/pomodoro-phases` | Branch, pushed, not merged | 8 | 25 files, +1,165 / −136 | Open work |

Two caveats up front:

- The test counts below are counted from added `it(` / `test(` / `def test_` lines in the diffs. They are close, not exact. I did not run the test suites while writing this.
- I could not see GitHub from here, so I do not know whether `feat/pomodoro-phases` has an open PR. Git only tells me the branch is pushed and has no merge commit.

---

## 1. The week in one picture

Before Sunday the task list was a set of **smart views** (Today, Upcoming, Overdue, This week, This month). The server computed counts for each and the list was paged with page numbers.

After this week the list is a set of **groups** (Overdue, Today, Upcoming, No date, Completed). Each group, each matrix quadrant and each kanban column is its own **category**. A category loads its own tasks, 10 at a time, with infinite scroll. Bulk actions can act on a whole category, including the tasks that have not been loaded yet.

```mermaid
flowchart LR
  A[Sunday: cookie consent<br/>+ terms] --> B[PR 54: subtask overview,<br/>reorder, replace]
  B --> C[PR 55: categories,<br/>infinite scroll, bulk actions]
  C --> D[Polish commit on main]
  D --> E[Pomodoro phases<br/>branch, unmerged]
```

---

## 2. Architecture changes

### Backend

- **One new service layer for bulk work.** `bulk_target.py` answers "which task ids?" and `bulk_task_service.py` answers "apply this action to each". The routes stay HTTP-only. This follows the layering rule in the backend `AGENTS.md`.
- **Smart views were removed and replaced by "groups".** `utils/views.py` shrank from about 60 lines to 13. It now only knows `inbox` and `all`. The new `utils/groups.py` defines five disjoint buckets, split at the viewer's "now" and "start of tomorrow" in their time zone.
- **`TaskQuery` grew two filters.** It now has `column`, `unassigned` and `group`. All of them flow through the one existing `build_task_clauses` function, so list, bulk and counts share a single definition of "what matches".
- **The page result now reports `totalMinutes`.** The count and the minute total are computed in a single SQL query. The `DURATION_MINUTES` expression is now one shared constant instead of being repeated.
- **Order service fix.** When you drag a task and the list shows only part of the order, one neighbour now means "right beside that neighbour", not "at the edge". This matters because unloaded tasks may sit past the loaded ones.
- **Subtask service gained two operations**, `replace_subtasks` and `reorder_subtasks`. `add_subtasks` now shares an `_insert_subtasks` helper with `replace_subtasks`.

### Frontend

- **Data loading moved from "one big paged query" to "one infinite query per category".**
  - `taskParams.ts` was extracted from `useTasks.ts`. It holds the filter type, defaults and the URL-param builders in one place.
  - `useCategoryTasks` is the new per-category loader.
  - `useTasks` is now only used for the calendar and for the header total. It asks for a page size of 1.
- **Shared scrolling building blocks.** `ScrollFeed` + `InfiniteSentinel` (an `IntersectionObserver`) are used by list groups, matrix quadrants and kanban columns. `CategoryFooter`, `TotalsChip` and `DropdownMenu` are shared too.
- **Selection is a context.** `SelectionProvider` holds the set of selected task ids. It is keyed by a `scope` string, so changing scope (for example switching project) clears the selection without any effect or reset code.
- **Board reads from the query cache.** `boardCache.ts` rebuilds "what each column has loaded so far" from React Query's cache, so drag-and-drop logic works over paginated columns.
- **Cookie consent is a provider** that wraps the app (`CookieConsentProvider`), above the task and theme providers.
- **Pomodoro is now a feature folder** (`features/pomodoro/`) with a pure state machine (`session.ts`), pure helpers (`plan.ts`, `settings.ts`) and thin hooks on top.

---

## 3. New data flows

### 3.1 Category loading (PR #55)

```mermaid
sequenceDiagram
  participant UI as TaskGroup / Quadrant / Column
  participant Hook as useCategoryTasks
  participant API as GET /api/tasks
  participant DB as tasks table
  UI->>Hook: query + params {group: "today"}
  Hook->>API: page=1, limit=10, zone=<browser tz>, group=today
  API->>DB: count + sum(minutes) in one query, then page of rows
  API-->>Hook: tasks, totalTasks, totalMinutes, totalPages
  UI->>UI: sentinel scrolls into view
  UI->>Hook: fetchNextPage()
  Hook->>API: page=2 ...
```

Points worth knowing:

- The query key is `["tasks", "category", { categoryFilters, search, view, params }]`, so every group, quadrant and column caches independently.
- Results are de-duplicated by id and memoised, so the sortable list can tell a refetch from a re-render.
- A group with `total === 0` renders nothing, so it never flashes as "0".

### 3.2 Bulk actions (PR #55)

```mermaid
flowchart TD
  S[Select rows] -->|"{ ids: [...] }"| P
  G[Group or column menu] -->|"{ filter: category params, no paging }"| P
  P[POST /api/tasks/bulk-*] --> V[Schema: exactly one of ids or filter]
  V --> R[resolve_task_ids]
  R -->|ids| L[Loop per task]
  R -->|"filter, max 500 ids"| L
  L --> A[Existing service per task:<br/>update_task, delete_task,<br/>snooze_task, move_task_to_column]
  A --> O["Response: { updated, matched }"]
  O --> C[Clear selection, invalidate tasks + stats]
```

- `ids` is capped at 100 (`MAX_BULK_TASKS`). A `filter` is capped at 500 matched tasks (`MAX_BULK_FILTER_TASKS`).
- A filter must name a category: group, priority, column or unassigned. A bare filter is rejected so "delete everything" cannot be sent by accident.
- A task that fails with an `AppError` is rolled back and skipped. The response reports `updated` and `matched`, so the UI can tell partial success.
- Snooze skips undated tasks and rejects projected (ghost) occurrences.

### 3.3 Subtask reorder and replace (PR #54)

```mermaid
sequenceDiagram
  participant Row as SubtaskItem (drag handle)
  participant Hook as useReorderSubtasks
  participant Cache as React Query cache
  participant API as PUT /api/tasks/:id/subtasks/order
  Row->>Hook: drop -> new order
  Hook->>Cache: setQueryData (same tick as the drop)
  Hook->>API: { ids: [...] }
  API-->>Hook: subtasks in new order
  Note over Hook,Cache: On error, restore the snapshot. On settle, invalidate tasks.
```

The cache is written in the same tick as the drop on purpose. If the code awaited first, dnd-kit would clear its transforms and paint the old order for one frame.

AI breakdown, with existing subtasks:

```mermaid
flowchart LR
  T[Task with subtasks] --> D[DecomposeTask page<br/>prefilled with saved subtasks]
  D -->|"Break down with AI: existing {title, description}"| AI[POST /api/ai/decompose]
  AI -->|"best list, may reword or drop"| D
  D -->|Save| PUT[PUT /api/tasks/:id/subtasks<br/>replace all]
```

### 3.4 Cookie consent and analytics (Sunday)

```mermaid
flowchart TD
  L[App loads] --> I["initAnalytics: PostHog in cookieless_mode on_reject"]
  I --> R[Read taskflow_cookie_preferences]
  R -->|none| B[Show CookieConsentBanner]
  R -->|analytics: true| IN[opt_in_capturing + identify user]
  B -->|Accept all or Save in modal| S[Save preference + setAnalyticsCookieConsent]
  S -->|allowed| IN
  S -->|declined or withdrawn| OUT[opt_out_capturing, forget identity]
```

- Before consent, and after declining, PostHog runs without a stored browser identifier.
- Users are identified by id only after analytics consent, and never when it is the demo account.
- Preferences can be changed later from the footer's "Cookie settings" link or the Settings page.

### 3.5 Pomodoro session (unmerged branch)

```mermaid
stateDiagram-v2
  [*] --> work: session 1
  work --> rest: Finish early or timer due (sessions 1-3)
  work --> longRest: every 4th session
  rest --> work: Start next / Skip rest
  longRest --> work: Start next / Skip rest
  work --> [*]: all planned sessions done, Finish task
```

- The state stores **timestamps**, not a counter: `elapsedMs` plus `runningSince`. Remaining time is computed from the wall clock. A 250 ms interval only forces a re-render.
- That makes the timer survive a reload and background-tab throttling.
- Time can go **negative** (overtime). The clock shows `-02:13` and keeps counting.
- When a block first becomes due, a chime plays and a browser notification fires once. The "was due" flag is seeded from the initial value so reloading into overtime does not chime again.
- State is saved to `localStorage` under `pomodoro-session-<taskId>`. Settings are saved under `pomodoro-settings`.

---

## 4. Files changed (grouped by purpose)

Only the files that carry the change are listed. Test files are in section 9.

### Cookie consent, Terms and Privacy (Sunday)
- **Backend:** `app/schemas/user_schema.py`
- **Frontend new:** `context/CookieConsentContext.tsx`, `services/cookiePreferences.ts`, `components/privacy/CookieConsentBanner.tsx`, `components/privacy/CookiePreferencesModal.tsx`, `pages/Privacy.tsx`, `pages/Terms.tsx`
- **Frontend changed:** `App.tsx`, `main.tsx`, `services/analytics.ts`, `hooks/usePageViewTracking.ts`, `components/layout/Footer.tsx`, `pages/Register.tsx`, `pages/Settings.tsx`, `features/auth/schemas.ts`, `features/auth/types.ts`, `README.md`

### PR #54: subtask overview
- **Backend:** `app/routes/task_routes.py`, `app/services/subtask_service.py`, `app/services/ai_service.py`, `app/schemas/task_schema.py`, `app/schemas/ai_schema.py`, `app/exceptions.py`
- **Frontend new:** `components/SubtaskItem.tsx`, `hooks/useReorderSubtasks.ts`, `hooks/useReplaceSubtasks.ts`
- **Frontend changed:** `components/SubtaskChecklist.tsx`, `components/TaskCard.tsx`, `components/TaskList.tsx`, `components/TaskDetails.tsx`, `features/tasks/api.ts`, `features/ai/api.ts`, `features/tasks/order.ts`, `pages/DecomposeTask.tsx`

### PR #55: tasks views redesign (the big one)
- **Backend new:** `services/bulk_target.py`, `services/bulk_task_service.py`, `utils/groups.py`, `migrations/versions/0013_board_indexes.py`
- **Backend changed:** `routes/task_routes.py`, `schemas/task_schema.py`, `services/task_listing.py`, `services/order_service.py`, `services/task_query.py`, `utils/task_utils.py`, `utils/views.py`, `models/tasks.py`, `constants.py`, `AGENTS.md`
- **Frontend new, shared UI:** `components/ui/ButtonGroup.tsx`, `CategoryFooter.tsx`, `DropdownMenu.tsx`, `InfiniteSentinel.tsx`, `ScrollFeed.tsx`, `TotalsChip.tsx`, `menuStyles.ts`
- **Frontend new, tasks:** `taskParams.ts`, `taskGroups.ts`, `activeFilters.ts`, `selection/*`, `hooks/useCategoryTasks.ts`, `hooks/useBulkTaskActions.ts`, and the components listed in section 8
- **Frontend new, board:** `columns/boardCache.ts`, `columns/components/BoardTaskCard.tsx`
- **Frontend changed:** `hooks/useTasks.ts`, `pages/TasksPage.tsx`, `components/TasksHeader.tsx`, `components/TasksSidebar.tsx`, `components/TaskList.tsx`, `components/EisenhowerMatrix.tsx`, `components/MatrixQuadrant.tsx`, `components/SnoozeMenu.tsx`, `columns/components/KanbanBoard.tsx`, `KanbanColumn.tsx`, `UnassignedColumn.tsx`, `ColumnCards.tsx`, `features/ai/components/DailyBrief.tsx`, `features/projects/ProjectNav.tsx`
- **Deleted:** `ViewNav.tsx` (+ test), `useTaskCounts.ts`, `test_view_routes.py`, `test_views.py`, `e2e/smart-views.spec.ts`

### Polish commit `cec6189`
- `BulkActionBar.tsx`, `SnoozeMenu.tsx`, `DailyBrief.tsx`, `TasksPage.tsx`

### Pomodoro phases (unmerged)
- **New, `features/pomodoro/`:** `constants.ts`, `types.ts`, `plan.ts`, `settings.ts`, `storage.ts`, `session.ts`, `alerts.ts`, `usePomodoroSession.ts`, `usePomodoroSettings.ts`, `usePhaseAlerts.ts`, `components/PomodoroTimer.tsx`, `TimerRing.tsx`, `SessionDots.tsx`, `PomodoroSettingsForm.tsx`, `MinutesField.tsx`
- **Changed:** `pages/Pomodoro.tsx`, `pages/Settings.tsx`, `e2e/pomodoro.spec.ts`
- **Added asset:** `public/timer_complete.mp3`
- **Removed dependency:** `react-countdown-circle-timer`

---

## 5. Migrations

Exactly one this week.

| Revision | File | What it does |
|---|---|---|
| `0013` (after `0012`) | `migrations/versions/0013_board_indexes.py` | Adds two indexes on `tasks`: `idx_tasks_user_column_order (user_id, project_id, column_id, sort_order)` and `idx_tasks_user_priority_order (user_id, priority, sort_order)`. Downgrade drops both. |

Why: a kanban column and a matrix quadrant are now each a paged query filtered by project + column (or by priority) and ordered by `sort_order`. Those indexes serve that exact shape. The same indexes are declared on the `Task` model, so model and migration agree. A migration test covers it.

No other schema change shipped. In particular, **accepting the terms is not stored** (see tradeoffs).

---

## 6. Routes and API contract

### New backend routes

| Method and path | Purpose | Success |
|---|---|---|
| `PUT /api/tasks/<id>/subtasks` | Replace all of a task's subtasks in one request | 200, `{ subtasks }` |
| `PUT /api/tasks/<id>/subtasks/order` | Reorder subtasks; body `{ ids }` must list every live subtask once | 200, `{ subtasks }` |
| `POST /api/tasks/bulk-complete` | Complete many tasks | 200, `{ updated, matched }` |
| `POST /api/tasks/bulk-snooze` | Snooze many (preset or day, plus zone) | 200, `{ updated, matched }` |
| `POST /api/tasks/bulk-delete` | Send many to trash | 200, `{ updated, matched }` |
| `POST /api/tasks/bulk-priority` | Set one priority on many | 200, `{ updated, matched }` |
| `POST /api/tasks/bulk-move` | Move many to a column (`null` = unassigned) | 200, `{ updated, matched }` |

All of them require a JWT and act only on the caller's own tasks.

### Changed backend routes (these can break existing callers)

| Route | Change |
|---|---|
| `GET /api/tasks` | New query params `column`, `unassigned`, `group`. `view` now accepts only `inbox` or `all`. Response adds `totalMinutes`. `group` cannot be combined with `is_completed`. A column filter needs a `project`, and `column` + `unassigned` cannot be combined. |
| `POST /api/ai/decompose` | `existingSubtasks` is now a list of `{ title, description }` objects, not a list of strings. The server no longer filters out duplicates; it asks the model for the best list and returns it as is. |
| `POST /api/auth/register` | New required field `acceptedTerms`, which must be `true`. |

### Removed

- `GET /api/tasks/counts` and the `today` / `upcoming` / `overdue` / `week` / `month` view values.

### New frontend routes and pages

| Route | Page | Notes |
|---|---|---|
| `/privacy` | `pages/Privacy.tsx` | Public, lazy loaded, page-view event `view_page_privacy` |
| `/terms` | `pages/Terms.tsx` | Public, lazy loaded, page-view event `view_page_terms` |

No new route for Pomodoro. The existing `/pomodoro/:taskId` page was rebuilt.

---

## 7. New frontend hooks

| Hook | Where | What it does |
|---|---|---|
| `useCategoryTasks` | tasks | Infinite query for one category; returns tasks, total, total minutes and paging controls |
| `useBulkTaskActions` | tasks | Five mutations (complete, delete, snooze, priority, move). Each clears the selection and invalidates `["tasks"]` and `["stats"]` |
| `useTaskSelection` (+ `SelectionProvider`) | tasks/selection | Read or change the set of selected ids; `noSelection` default means rows outside a provider show no checkbox |
| `useReorderSubtasks` | tasks | Optimistic subtask reorder with rollback |
| `useReplaceSubtasks` | tasks | Replaces all subtasks, then invalidates tasks |
| `useCookieConsent` | context | Read preferences, open the modal, accept all |
| `usePomodoroSession` | pomodoro | Timer state machine bound to a task id, persisted, with `toggle`, `reset`, `finishFocus`, `startNext` |
| `usePomodoroSettings` | pomodoro | Load, clamp and save the three durations |
| `usePhaseAlerts` | pomodoro | Chime and notification when a block becomes due, and the tab title countdown |

Removed: `useTaskCounts`. `useTasks` lost its `perPage` option and its page-number state.

---

## 8. New pages and components

**Pages**
- New: `Privacy`, `Terms`.
- Rebuilt: `TasksPage` (about 213 lines changed, mostly removed), `Pomodoro`, `DecomposeTask`.
- Extended: `Register` (terms checkbox), `Settings` (cookie card and Pomodoro card).

**Privacy**
- `CookieConsentBanner`, `CookiePreferencesModal`.

**Shared UI** (`components/ui`)
- `ButtonGroup`, `DropdownMenu`, `ScrollFeed`, `InfiniteSentinel`, `CategoryFooter`, `TotalsChip`.

**Tasks**
- Grouped list: `GroupedTaskList`, `TaskGroup`, `TaskGroupHeader`.
- Rows: `TaskRow` (a title line plus a details line), `MatrixTaskRow`, `BoardTaskCard`, `PriorityBadge`, `SelectBox`.
- Bulk: `BulkActionBar`, `GroupActionsMenu`, `GroupActionItems`, `SnoozeOptions` (pulled out of `SnoozeMenu` so single and bulk snooze share it).
- Filtering: `FilterToolbar` (search, chips, panel button), `FilterPanel` (button-group filters), `ActiveFilterChips`.
- Layout: `TasksBody` (chooses calendar, kanban, matrix or grouped list), `SortableTaskList`.
- Subtasks: `SubtaskItem` (accordion row with a drag handle).

**Pomodoro**
- `PomodoroTimer`, `TimerRing` (replaces the removed library), `SessionDots`, `PomodoroSettingsForm`, `MinutesField`.

**Also changed:** the sidebar no longer has a "Views" section and the Inbox is first among projects. The Daily Brief now opens in a modal from the layout buttons and is available in every layout.

---

## 9. New tests

Counts are approximate (added test cases found in the diff).

| Unit | Backend tests | Frontend unit tests | E2E | Approx. cases added |
|---|---|---|---|---|
| Cookie consent and terms | schema test for `acceptedTerms`; auth and builder fixtures updated | `CookieConsent.test.tsx`, `analytics.test.ts`, `Register.test.tsx`, `auth/schemas.test.ts` | `auth.spec.ts` and fixtures accept the terms | ~6 |
| PR #54 | `test_subtask_routes.py` (+135 lines), `test_ai_routes.py`, `test_ai_service.py` | `SubtaskChecklist.test.tsx`, `TaskCard.test.tsx`, `TaskList.test.tsx`, `useReorderSubtasks.test.tsx`, `order.test.ts`, `DecomposeTask.test.tsx` (largely rewritten) | none | ~17 added, 2 removed |
| PR #55 | `test_bulk_target_routes.py`, `test_bulk_task_routes.py`, `test_group_filter_routes.py`, `test_column_filter_routes.py`, `test_groups.py`, `test_board_indexes_migration.py`, plus additions to order, task-list-query and task route tests | `ButtonGroup`, `DropdownMenu`, `InfiniteSentinel`, `ScrollFeed`, `boardCache`, `BulkActionBar`, `FilterPanel`, `FilterToolbar`, `GroupActionsMenu`, `GroupedTaskList`, `TaskRow`, `useCategoryTasks`, `taskParams`; `KanbanBoard`, `EisenhowerMatrix`, `useTasks` heavily rewritten | new `bulk.spec.ts`, `grouped-list.spec.ts`; `snooze`, `tasks`, `tasks-layout` updated; `smart-views.spec.ts` deleted | ~86 added, 17 removed |
| Pomodoro | none | `plan.test.ts`, `session.test.ts`, `settings.test.ts`, `Pomodoro.test.tsx` (rewritten) | `pomodoro.spec.ts` now walks 3 sessions with skip-rest and "Finish task" | ~34 added, 2 removed |

The removed PR #55 tests are the ones for smart views and the counts endpoint, which no longer exist.

---

## 10. Per-PR detail and summary

### 10.1 Cookie consent, Terms and Privacy (direct to `main`, Sun 15 Nov)

**Commits:** `70fe3c1 added cookie banner`, `d854cac test(e2e): accept the terms when registering`.

**Detailed changes**
- A banner appears until the visitor makes a choice. A modal lets them turn analytics cookies on or off. The choice is stored in `localStorage` as `taskflow_cookie_preferences` with a `version: 1`.
- `analytics.ts` was reworked. PostHog now starts in `cookieless_mode: "on_reject"` and is switched between opted-in and opted-out as consent changes. Identity is only attached after consent and never for the demo user.
- New public pages `/terms` and `/privacy`, linked from the footer and the register form.
- Registration now requires ticking "I agree". The backend validates `acceptedTerms == true` and returns a validation error otherwise.
- The README's analytics section was rewritten to match.

**Summary:** Adds an opt-in consent flow for analytics cookies, plus Terms and Privacy pages, and makes registration require agreement to them.

### 10.2 PR #54, `feat/subtask-overview` (merged 17 Nov 12:45)

**Commits (8):** replace subtasks in one request; reorder subtasks; let AI breakdown rework existing subtasks; client calls for replace and reorder; open the overview from a card title; accordion rows with drag reorder; breakdown prefill and replace on save; keyboard fix for opening a card from its title in sortable lists.

**Detailed changes**
- **Backend:** two new endpoints (replace, reorder). `replace_subtasks` deletes the parent's subtasks outright and inserts the new ones in one transaction. `reorder_subtasks` checks that the submitted ids equal the live subtask ids exactly (otherwise `InvalidSubtaskOrder`), then renumbers positions with one bulk update.
- **AI:** the breakdown prompt now receives each existing subtask's title and description, and is told to factor them in but return the best list even if that drops or rewords some. The old code that filtered out title matches was removed.
- **Frontend:** a card's title is now a button that opens the task overview. Subtasks in the overview are accordion rows: the description expands, there is a drag handle, a checkbox and a delete button. Dropping a row calls `useReorderSubtasks`.
- **Breakdown page:** it now starts from the saved subtasks (derived, not copied into state until the user edits) and "Save" replaces them. The id counter was dropped in favour of "max staged id + 1".
- **Reuse:** `order.ts`'s `reorder` was made generic so tasks and subtasks share it.

**Summary:** Makes subtasks first-class. You can open a task to see them, reorder them by drag, and have the AI rework an existing list instead of only adding to it.

### 10.3 PR #55, `feat/tasks-views-redesign` (merged 17 Nov 13:54)

**Commits (28)** fall into six stages:

1. **Backend foundations:** filter lists by board column; report `totalMinutes`; two board indexes; five bulk endpoints; shared param builders.
2. **Infinite per-category queries** and the scroll sentinel.
3. **Redesigned views:** date-grouped list rows, paginated matrix quadrants, paginated kanban columns, with a fix so a one-sided drag lands next to its neighbour.
4. **Bulk selection and actions**, then bulk on whole categories, with `bulk-priority` and `bulk-move`.
5. **Replacing smart views:** list groups (backend), grouped infinite list (frontend), sidebar views removed, counts endpoint and smart-view code deleted. A shared-UI refactor and an inbox fix are in this stage.
6. **Filters and polish:** task row split into title and detail lines, Daily Brief in a modal, button-group filters, filter toolbar with chips, priority badge fix.

**Detailed changes**
- **List groups.** Five disjoint buckets are computed on the server with the viewer's time zone sent as `zone`. "Completed" sorts newest first. Overdue shows the hint "Needs rescheduling or completion".
- **Totals.** Every group, quadrant and column header can show a count and a total time, from `totalTasks` and `totalMinutes`.
- **Bulk.** See 3.2. Row actions reveal on hover without resizing the row. Delete in the bulk bar asks for confirmation. Escape clears the selection.
- **Board.** Columns and the Unassigned column are paged and read through `boardCache`. `useMoveTaskToColumn` was simplified and now returns the invalidation promise, so the mutation stays pending until the columns have loaded the new order and the board shows the dropped order until then.
- **Filters.** The old dropdown set became a toolbar with search, active-filter chips and a button-group panel. `findActiveFilters` decides which chips show; Status only applies where completion can be filtered.
- **API cleanup.** Smart-view code (about 60 lines of window math) and the counts endpoint were removed. The backend `AGENTS.md` vocabulary table was updated to the new terms: view, group, bulk target.

**Summary:** Rebuilds the task screens around per-category infinite lists, adds bulk actions that can target whole categories, and replaces smart views and the counts endpoint with simpler, disjoint groups.

### 10.4 Polish commit `cec6189` (direct to `main`, 17 Nov 14:16)

- Restructures the bulk action bar's markup and styling, tweaks the snooze menu, gives the Daily Brief a style pass, and hides the status and sort filters on the kanban board (where order and completion are fixed).
- The message is "refactored bul action bar style sn structure…". It is not in Conventional Commits form and is a direct push rather than a PR.

**Summary:** Small UI clean-up after PR #55, with no behaviour or API change.

### 10.5 `feat/pomodoro-phases` (branch, 17 Nov 15:43 to 16:11, not merged)

**Commits (8):** plan helpers and constants; persisted settings; session state machine with overtime and persistence; session hook and zero-time alerts with chime; timer card with rest phases, overtime and settings panel; Pomodoro settings card on the Settings page; drop `react-countdown-circle-timer`; fix so an unstarted block takes changed durations at once.

**Detailed changes**
- Work, rest and long-rest lengths are configurable (defaults 25 / 5 / 15; limits 1 to 180, 1 to 60, 1 to 60). Every 4th session earns a long rest.
- The number of focus sessions for a task is `ceil(task minutes / work minutes)`, at least 1.
- The old countdown library was replaced by an in-repo `TimerRing`. Buttons: start or pause, reset, "Finish early", "Skip rest", "Start next", and "Finish task" once the plan is complete, which opens the existing "Complete task?" confirmation.
- `withIdleDuration` applies new settings to a block that has not started, while a running block keeps its length. The final commit is the fix that makes that immediate.
- Storage helpers swallow `localStorage` errors so a blocked or full store only loses persistence.

**Summary:** Turns Pomodoro mode from a single countdown into a full focus-and-rest cycle with overtime, alerts and saved progress, configurable from the page and from Settings.

---

## 11. Tradeoffs and things to watch

| Area | Choice | What you gain | What it costs |
|---|---|---|---|
| Bulk actions | Loop over ids and call the existing single-task services | Reuses every rule (recurrence, trash, column on-drop, snooze) with no duplicate logic | One query set and commit per task, and not atomic. A failure part-way leaves earlier tasks changed; `updated` vs `matched` shows it |
| Bulk by filter | Server resolves the ids, capped at 500 | Acts on tasks the browser never loaded | In a category with more than 500 tasks only the first 500 by id are touched, and the response does not flag that it was cut short |
| Replace subtasks | Hard delete then insert | One request, and a later restore of the parent cannot resurrect replaced rows | Completion state and trashed subtasks on those rows are lost for good |
| Group filtering | Five separate queries (one per group) | Simple, disjoint, each group scrolls independently, no client-side bucketing | Five requests on load instead of one; each group needs its own cache entry |
| Smart view removal | Delete Today/Week/Month views and `/counts` | Much less code; one meaning for "today" | Breaking API change for any other client. Users lose the "this week" and "this month" views |
| `view` meaning | Only `inbox` or `all` | Clear vocabulary | Old bookmarked `?view=today` links no longer mean anything |
| Header total | `useTasks` asks for limit 1 | Cheap total without loading a page | A second query alongside the category queries |
| Board drag over paged columns | Read loaded tasks from the query cache; one-sided moves go "right beside" the neighbour | Works with partial data | Relies on the cache key shape (`params` inside key slot 2); a key change breaks it silently |
| Pomodoro persistence | `localStorage`, per task, timestamps | Survives reload, no backend work | Not shared across devices; no live cross-tab sync; a manual system clock change shifts the timer |
| Pomodoro settings | Global, not per task | Simple | One set of durations for all tasks |
| Cookie consent | Own small provider, not a library | Few lines, fits the app | You own the legal wording and the versioning (`version: 1`) |
| Indexes | Two composite indexes | Fast paged category queries | Slightly slower writes on `tasks`, and the migration builds indexes on a large table |

### Items I would check before relying on this

1. **Terms acceptance is validated but not stored.** `acceptedTerms` is checked at registration and then discarded. There is no timestamp or version on the user. If you need proof of consent, that needs a column and a migration.
2. **Session replay flag vs README.** `analytics.ts` changed `disable_session_recording` from `true` to `false`, while the README still says session replay remains disabled. The client no longer blocks it; whether recordings happen depends on the PostHog project settings. One of the two should be corrected.
3. **Breaking API changes** to `POST /api/ai/decompose`, `GET /api/tasks`, `POST /api/auth/register` and the removed `/api/tasks/counts`. Fine if the web app is the only client.
4. **The 500-task bulk cap** has no signal in the UI when it truncates.
5. **`cec6189` bypassed the PR flow** and has a non-conventional message.
6. **Pomodoro branch** is complete but unmerged, so none of section 3.5 is on `main` yet.

---

## 12. Overall summary

Over three days the app moved from "browse by saved views" to "work through categories".

- **Sunday** added a consent flow for analytics cookies and Terms and Privacy pages, and made registration require agreement.
- **PR #54** made subtasks visible and manageable: open, reorder by drag, and let the AI rework them.
- **PR #55** was the structural change: per-category infinite lists for the list, matrix and kanban layouts, five bulk-action endpoints that can target a whole category, a smaller and clearer filtering model (groups and inbox instead of smart views), a new filter toolbar, and one migration for two supporting indexes.
- **Polish on `main`** tidied the bulk bar and Daily Brief.
- **The Pomodoro branch** is the next step: a real focus/rest cycle with overtime, alerts and persistence, ready for a PR.

The pattern across the work is consistent: shared pieces were extracted when a second user appeared (`taskParams`, `ScrollFeed`, `SnoozeOptions`, a generic `reorder`, `DURATION_MINUTES`), logic stayed in services rather than routes, and server state stayed in TanStack Query. The main risks are the breaking API changes, the unstored terms acceptance, and the unbounded-looking but silently capped bulk filter.
