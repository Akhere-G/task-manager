# Flask-Limiter replaces custom quota

- `extensions.py`: `user_key()` (JWT identity) and `ai_daily_limit()` ("60 per day" demo, "30 per day" otherwise, from `config`).
- `ai_routes.py`: `@limiter.limit(ai_daily_limit, key_func=user_key, scope="ai-daily")` replaces `@ai_quota`; per-IP 10/hour kept.
- Delete `app/utils/quota.py`, `reset_memory_counts`, the 503 path.
- Behaviour changes: fixed window from first call (not UTC midnight); Redis outage fails open to per-instance memory instead of 503. Provider spend caps and Cloud Run max-instances are the backstop.
- Check the 429 body against the frontend `getRateLimitMessage`.
