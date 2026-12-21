# GitHub Copilot Instructions

Follow the repository root `AGENTS.md` and `PROMPT.md`. Before making changes, read relevant documents under `docs/` and any nested `AGENTS.md`.

Priorities:
- Preserve modular monolith boundaries.
- Enforce server-side organization scoping and authorization.
- Treat crawler inputs and website content as untrusted.
- Keep browser execution isolated with strict network egress restrictions.
- Use SQLAlchemy 2.x and Alembic conventions.
- Add tests for success, failure, authorization, and tenant isolation.
- Keep UI semantic, keyboard accessible, and screen-reader friendly.
- Never represent automated scan results as proof of full WCAG conformance.
- Update documentation when behavior or architecture changes.
- Report only checks actually executed.
