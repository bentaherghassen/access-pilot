# Backend Agent Instructions

Follow the root `AGENTS.md` and `PROMPT.md`.

## Backend-specific rules
- Keep FastAPI routers thin.
- Put use cases in services and persistence access in repositories or clearly defined data-access modules.
- Use Pydantic schemas for external contracts.
- Use SQLAlchemy 2.x patterns consistently.
- Use Alembic for all schema changes.
- Define transaction boundaries explicitly.
- Derive organization context from authenticated server-side membership.
- Scope every tenant-owned query.
- Re-check scope in background jobs.
- Add cross-tenant negative tests for every new tenant-owned resource.
- Do not perform browser navigation in API request workers.
- Keep crawler execution in isolated worker infrastructure.
- Avoid blocking I/O in async endpoints.
- Do not log secrets, tokens, full sensitive HTML, or authorization headers.
- Update API and architecture documentation when contracts or module boundaries change.
