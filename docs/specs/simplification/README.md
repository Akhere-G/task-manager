# Backend simplification

Source of truth: the approved plan (`~/.claude/plans/groovy-doodling-harp.md`). Kept out of git via `.git/info/exclude`.

| Spec | Summary |
|---|---|
| parameter-objects.md | `TaskQuery` dataclass replaces 12- and 7-parameter functions |
| limiter-quota.md | Flask-Limiter replaces `app/utils/quota.py` |
| schemas.md | marshmallow schemas replace `app/utils/validators.py` and ad hoc AI output checks |
| test-suite.md | unit tests (models, schemas, services) + functional route tests |

Order: parameter objects, limiter quota (PR A); schemas (PR B); tests (PR C). Suite stays green at every commit.
