# Competitive Feature Ideas

Ideas for taking TaskFlow Engine up against Todoist, TickTick, Any.do, Microsoft To Do, Things 3, Notion, Motion and similar apps.

## Where TaskFlow is today

Last reviewed 29 Dec 2026 against the code on `main` and `feat/responsive-dialogs`.

Already shipped: list, calendar, Kanban and Eisenhower matrix views; rich recurrence with "ghost" future tasks; AI daily brief, AI task breakdown (saved as real subtasks, and able to rework them), AI natural-language quick-add and AI priority suggestions; CSV import (with simple and advanced templates) and export; a Pomodoro timer with work, rest and long-rest phases, overtime and alerts; stats (activity heatmap, backlog health, time by project, hourly productivity, estimation accuracy, turnaround time, a daily streak tile); an MCP server with API tokens; a PWA with push reminders; a public demo mode; and light/dark themes.

Shipped from the table-stakes list below: priority levels (P1-P4), nested user projects and labels, an Inbox with optional dates, persistent subtasks, date groups (Overdue, Today, Upcoming, No date, Completed) with a project sidebar, snooze, multiple reminders per task, trash with 30-day restore, drag to reorder in the list, drag on the calendar, and bulk actions on a selection or a whole group, quadrant or column.

Partly done: undo exists for delete only; export is CSV only; Pomodoro sessions are kept in the browser, so focus time never reaches the server or the estimation stats.

Went backwards: the "This week" and "This month" smart views were removed when the list moved to date groups.

Still open from the table-stakes list: undo for complete, snooze and move, keyboard shortcuts and Cmd+K palette, and search operators (`project:work p1 due:today`, saved searches).

Remaining gaps relative to the competition: no sharing, no calendar integrations, no attachments or comments, no offline-first sync, and gamification limited to a streak tile.

Effort key: **S** = days, **M** = 1–2 weeks, **L** = several weeks.

---

## 1. Table stakes (users expect these)

Without these, people will bounce back to Todoist or TickTick within a day. Items marked **Done** have shipped.

| Feature | Why it matters | Effort |
| :--- | :--- | :--- |
| **Priority levels (P1–P4)** — **Done** | Every competitor has it; powers sort, filter and colour-coding. | S |
| **User-defined projects and labels** — **Done** | Replace the hard-coded `categories` list with user-created projects (nested) and many-to-many labels. | M |
| **Persistent subtasks and checklists** — **Done** | AI breakdown should create real child tasks with their own completion and progress bar on the parent. | M |
| **Inbox** — **Done** | A zero-friction capture bucket with no date or project, triaged later. | S |
| **Today / Upcoming / Overdue smart views** — **Done (as date groups)** | Todoist's core navigation. Pre-built filters over what you already store. "This week" and "This month" were removed in the groups redesign. | S |
| **Snooze / reschedule** — **Done** | One-tap "tomorrow", "this weekend", "next week" from a task or a notification. | S |
| **Drag and drop** — **Done (list, calendar, board)** | Reorder in list, drag to a new day in the calendar, drag onto a project. | M |
| **Undo toast** — **Partly done (delete)** | Undo for complete, delete and move. | S |
| **Keyboard shortcuts and command palette (Cmd+K)** | Power users judge apps on this. | M |
| **Search with operators** | `project:work priority:1 due:today`, saved searches. | M |
| **Trash / restore** — **Done** | Soft-delete with a 30-day recovery window. | S |
| **Export (CSV and JSON) and backup** — **Done (CSV)** | You already import CSV, so the round-trip is cheap and builds trust. | S |
| **Reminders before due time** — **Done** | Multiple reminders per task, e.g. "1 hour before" and "at 9am the day before". | M |

---

## 2. Smart input and capture

Your AI quick-add is a head start. Push it further.

- **Inline natural-language parsing without AI** (planned) (`Pay rent every 1st #finance p2 tomorrow 9am`). Deterministic and instant. Fall back to AI only for fuzzy text. Todoist's signature feature.
- **Voice capture** via the Web Speech API, or Whisper on the backend, that turns speech into one or many tasks.
- **Email-to-task**: a unique inbound address per user (`you+abc123@tasks.yourapp.com`) that creates a task from the subject and body.
- **Photo / screenshot to tasks**: upload a whiteboard, handwritten list or screenshot, and vision AI extracts tasks. Few competitors do this well.
- **Browser extension and share target**: "Add current page as task" and a PWA Web Share Target so mobile "Share to TaskFlow" works.
- **Paste a list**: multi-line paste auto-splits into separate tasks, with a preview.
- **Templates**: "Weekly review", "Trip packing", "Onboarding checklist". One click spawns a project with relative dates.

---

## 3. AI features (your differentiator)

Competitors bolt AI on. You can build around it.

- **AI auto-scheduling (Motion / Reclaim style)**: add estimated durations, then AI slots tasks into free gaps around calendar events and respects deadlines and energy.
- **Energy-aware planning**: the README already mentions "manage your energy". Tag tasks high/low energy and let the daily brief match tasks to when you're usually productive, learned from completion-time history.
- **Duration estimates learned from you**: track estimate vs. actual (the Pomodoro timer gives you actuals) and suggest better estimates over time.
- **Weekly review assistant** (done, `feat/weekly-review`): Sunday summary of what slipped, what to drop, and what to plan, with one-click "move all to next week".
- **Procrastination detection**: notice tasks that have been rescheduled 3+ times and prompt "break it down, delegate, or delete?".
- **Smart categorisation and priority suggestions** (priority suggestions done) when a task is created, shown as a dismissible suggestion.
- **Chat with your tasks**: "What did I get done on health last month?" or "Move everything non-urgent from tomorrow to Friday". Answer from stats, and execute actions with confirmation.
- **Meeting-notes to action items**: paste notes, get tasks with owners and dates.
- **Bring-your-own-key / local model option** for privacy-conscious users (you already document what data goes to AI providers).

---

## 4. Planning and time management

- **Time blocking on the calendar** (done: tasks have start and end times and can be dragged on the calendar): drag a task onto the calendar to give it a time slot and duration (TickTick, Sunsama).
- **Two-way calendar sync**: Google Calendar, Outlook and Apple (CalDAV). Show external events beside tasks, write scheduled tasks out as events.
- **iCal feed** (read-only `.ics` URL): cheapest possible calendar integration; ship before full two-way sync.
- **Daily planning ritual** (Sunsama style): a guided morning flow that pulls in overdue and today's tasks, shows total estimated time against available time, and warns when you're over capacity.
- **Weekly and monthly views** with workload bars per day.
- **Kanban board view** (done) per project with custom columns, plus a **timeline / Gantt** view for dated projects.
- **Eisenhower matrix view** (done) (urgent vs. important). TickTick has it and people love it.
- **Time tracking** (not done: Pomodoro time stays in the browser): start/stop on any task, with logged time feeding the stats. Pomodoro sessions already give you most of this.
- **Focus mode upgrades** (partly done: rest phases, overtime, chime and alerts): white-noise and ambient sounds, a full-screen mode, break reminders, a focus-streak count, and "focus stats" in analytics.
- **Habit tracker**: turn recurring tasks into habits with streaks, a completion calendar and a target frequency ("3x per week"). Your ghost-task projection is a strong base.
- **Location-based reminders** (mobile / PWA geofencing where supported).

---

## 5. Collaboration

Biggest gap versus Todoist and Any.do, and it opens the team and family market.

- **Shared projects** with roles (owner, editor, viewer) and invite links.
- **Task assignment** and "assigned to me" view.
- **Comments and @mentions** on tasks, with activity log ("Sam moved this to Done").
- **Shared lists for households** (groceries, chores) with real-time updates. Any.do's Family and Grocery lists are a major draw.
- **Real-time sync** via WebSockets or SSE so shared lists update live.
- **Workload view for teams**: who is overloaded this week.
- **Public read-only link** to a project or weekly plan.

---

## 6. Attachments, notes and richer tasks

- **Rich-text / Markdown descriptions** with checklists inline.
- **File and image attachments** (cloud storage with size limits per plan).
- **Links with previews** (unfurl titles and favicons).
- **Linked notes / second-brain lite**: a notes page per project, and `[[task]]` backlinking.
- **Task dependencies** ("blocked by"), where blocked tasks stay hidden or greyed until their blocker is done.
- **Custom fields** (number, select, date, URL) for power users and teams.
- **Duplicate task / save as template**.
- **Task history**: see edits, completion and rescheduling over time.

---

## 7. Motivation and gamification

Todoist Karma and TickTick streaks drive retention.

- **Streaks** (partly done: a daily streak tile on the stats page) for daily completion and for habits.
- **Points / levels (Karma-style)** and goals ("complete 5 tasks a day"), with vacation mode that pauses streaks.
- **Achievements and badges** ("Inbox Zero", "7-day streak", "100 tasks").
- **Celebration moments**: subtle confetti on finishing a project or hitting the daily goal.
- **Shareable weekly recap card** (image export), good for organic growth.
- **Productivity insights** (mostly done: hourly productivity, estimation accuracy, turnaround time): best day and time of day, completion rate by category, average time to complete, trends vs. last month. Extend your existing stats page.

---

## 8. Integrations and platform

- **Public REST API and API tokens**, plus **webhooks**.
- **Zapier / Make / IFTTT** connector (Zapier gets you hundreds of integrations at once).
- **Slack and Discord bot**: `/todo buy milk`, daily digest to DM.
- **Import from competitors**: Todoist CSV/backup, TickTick backup, Google Tasks, Microsoft To Do, Apple Reminders. Removes the biggest switching barrier.
- **Widgets**: a PWA badge count, plus native iOS/Android widgets if you go to Capacitor or React Native.
- **Native apps** (Capacitor wrapper around your existing React code is the quickest route) for reliable push notifications and widgets.
- **Apple Watch / Wear OS quick-add and complete**.
- **Siri / Google Assistant shortcuts**.
- **GitHub / Linear / Jira issue sync** for developers.
- **MCP server** (done): expose tasks to AI assistants (Claude, ChatGPT). A timely differentiator that costs little.

---

## 9. Reliability, performance and trust

- **Offline-first**: local IndexedDB cache with a queued-mutation sync. You already have TanStack Query and a PWA, so this is a natural extension. "Works on the subway" is a big selling point.
- **Conflict resolution** for multi-device edits (last-write-wins per field is fine to start).
- **Two-factor authentication** and OAuth sign-in (Google, Apple, GitHub).
- **Account data export and deletion** (GDPR) from settings.
- **End-to-end encrypted notes** as a premium privacy tier.
- **Accessibility pass**: full keyboard navigation, screen-reader labels, reduced-motion support, high-contrast theme.
- **Localisation** (i18n) and per-user week-start day and date formats.

---

## 10. Product and business

- **Onboarding that reaches a "first win" in under 60 seconds**: pre-filled example tasks, a "type your first task" prompt, a template picker.
- **Free vs. Pro tiers**: free covers core tasks and limited AI calls; Pro covers unlimited AI, calendar sync, attachments, reminders and sharing (Todoist and TickTick both use this model). You already have an AI quota, so billing is the missing piece.
- **Public roadmap and in-app feedback** (you have a contact feature).
- **Shareable demo links and a landing page** with comparison tables ("TaskFlow vs. Todoist"), to capture search traffic.
- **Template gallery** where users publish and clone project templates, giving community-driven growth.

---

## Suggested roadmap

**Phase 1: close the basics (about 4–6 weeks).** Priority, user projects and labels, persistent subtasks, Today/Upcoming/Inbox views, snooze, undo, trash, deterministic natural-language parsing, export, Cmd+K.

**Phase 2: lean into what you do best (about 6–8 weeks).** Time blocking with estimates, AI auto-scheduling, weekly review assistant, habit tracking and streaks, an iCal feed, then Google Calendar sync, and the Eisenhower and Kanban views.

**Phase 3: grow (ongoing).** Shared projects with comments, offline-first sync, competitor importers, API and webhooks, Zapier, native wrapper, Pro tier billing, and an MCP server.

### Highest leverage picks

If you only do five things: **(1)** projects, labels and priority, **(2)** persistent subtasks fed by the AI breakdown, **(3)** time blocking with AI auto-scheduling, **(4)** habits with streaks built on your recurrence engine, **(5)** competitor importers. Together they close the biggest gaps and showcase the two things you already do better than most: recurrence and AI planning.

---

## Review for a single user (29 Dec 2026)

TaskFlow has one user, so this list was re-ranked for daily personal use rather than competition.

**Planned next**

1. **Quick-add parsing without AI** (S–M, done on `feat/quick-add-parsing`). Quick capture saves only a title today. Parsing `tomorrow 9am p1 #work` locally is instant and spends no AI quota.
2. **Weekly review** (M, done on `feat/weekly-review`). Pairs with the daily brief and bulk snooze: what slipped, what to drop, and one click to move the rest to next week.
3. **A more useful daily brief** (done on `feat/actionable-brief`). Suggested one-click actions on the brief, richer input for the model, and an evening brief that plans tomorrow instead of a late-morning summary of today.

**Worth adding soon**

- **Keyboard shortcuts and Cmd+K** (S–M): `n` new task, `/` search, `e` edit, `x` complete, `s` snooze.
- **Undo for complete, snooze and move** (S): reuses the delete undo toast.
- **iCal feed** (S): timed tasks in the phone's calendar, secured with the existing API tokens.
- **Pomodoro time saved to the server** (S–M): real actuals for the estimation-accuracy chart, and most of time tracking for free.

**Only if useful**

- Habits on repeating tasks, if routines are tracked.
- JSON backup, if Neon snapshots are not enough.
- Paste a list or the PWA share target, for heavy capture on the phone.
- A "This week" group or filter, if the removed view is missed.

**Skip for a single user**

All of collaboration (section 5), points, levels and badges, free and Pro tiers, onboarding, landing pages, competitor importers, a public REST API, webhooks or Zapier (the MCP server covers it), localisation, 2FA, offline-first sync, and AI auto-scheduling (it needs two-way calendar sync first).
