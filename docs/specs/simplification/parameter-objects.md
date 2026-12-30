# Parameter objects

Functions with 6+ parameters (AST scan): `get_all_tasks` (12), `build_task_filters` (7).

- `TaskQuery` frozen dataclass: category, search, duration, is_completed, start_date, end_date, sort_by, order, limit, page, project_repeating.
- `get_all_tasks(user_id, query=TaskQuery())`, `build_task_filters(user_id, query)`.
- Callers: `task_routes.list_tasks`, `ai_service.generate_daily_brief`, tests.
- Done when: no function in `app/` has 6+ parameters; suite green.
