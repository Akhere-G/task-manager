# Test suite

Unit: models, schemas (no DB), task utils, services (auth, task, ai, notification, reminders, stats). Functional: auth, task, ai, contact, notification routes, isolation, one rate-limit test. Drop tests of headers, migrations, setup, 503 quota path. Keep the `_test` DB guard, pinned proxy/Redis env, limiter reset.
