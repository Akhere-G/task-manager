# Repository guidelines

Monorepo: `task-manager-backend/` (Flask, Python) and `task-manager-frontend/` (React, TypeScript).
The backend also has its own `task-manager-backend/AGENTS.md` (layering, vocabulary); it stays authoritative for backend structure.

## Principles (all code)

- **KISS.** Choose the simplest design that satisfies the requirement. No speculative options, flags or layers.
- **SOLID.** One reason to change per module or function. Extend by adding code, not by editing unrelated code. Depend on small interfaces (types, protocols), not concrete details.
- **DRY.** Search for an existing function, hook, component, schema or constant before writing one. Reuse and extend it. Extract shared logic once it has two users.
- **No comments.** Variable, function and type names carry the meaning. Do not add comments or docstrings to code. Remove stale ones in files you touch.
- **No overprotective code.** No speculative guards, no errors for duplicate or no-op requests (succeed instead), no checks repeated on both sides. The frontend disables a control while its request is pending, and that is the duplicate-submit protection. Overprotective backend checks have repeatedly blocked legitimate updates.
- **Lean tests.** Do not add trivial or redundant tests to the suite. Do not pin styles, class names or markup that are easy to change and check by eye. Add a test only for behaviour that could silently break, and extend an existing test before writing a new one.
- **Small, logical commits.** Conventional Commits with a lowercase scope. Never mention AI or Claude in commits, branches or PRs.

## Python (backend)

- Target the Python version in `ruff.toml` and CI; use its modern syntax: built-in generics (`list[str]`), `X | None`, `match` where it clarifies, `StrEnum`, `dataclass(slots=True, frozen=True)` for value objects, `collections.abc` for abstract types, f-strings, `pathlib`.
- Never `Optional`, `Union`, `List`, `Dict`, `Tuple`.
- Type hints on every signature.
- SQLAlchemy 2.0 `select()` only; routes stay HTTP-only, logic lives in services.
- Must pass `ruff check` and `ruff format` using `task-manager-backend/ruff.toml`. Fix findings; do not add `noqa` to silence them.
- Run from `task-manager-backend/`: `venv/bin/ruff check app tests`, `venv/bin/ruff format app tests`, `venv/bin/pytest`.

## TypeScript (frontend)

- Strict TypeScript. No `any`; use `unknown` and narrow. No non-null `!` assertions or unsafe casts.
- Prefer `type`/`interface` with unions over enums (`erasableSyntaxOnly` is on); `as const` objects for constants; `satisfies` to check literals; `import type` for types (`verbatimModuleSyntax`).
- Function components and hooks only; derive state instead of mirroring it in `useState`/`useEffect`; keep hook rules and React Compiler lint rules clean.
- Server state through TanStack Query; reuse existing hooks and services in `src/features/*`.
- Named exports, small files, one component per file.
- Must pass `npm run lint` (flat config, `tseslint.configs.strict`), `npm run typecheck`, `npm test` and `npm run build`. Do not disable lint rules to silence them.
