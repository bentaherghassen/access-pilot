# Contributing

## Before starting
- Read `AGENTS.md` and `PROMPT.md`.
- Review the relevant product, architecture, and security documentation.
- Check open issues and existing implementation before creating duplicate work.
- Confirm the task is within the current milestone.

## Workflow
1. Create a focused branch from the agreed base branch.
2. Keep changes small and logically grouped.
3. Add tests for behavior and failure cases.
4. Update documentation and `.env.example` when needed.
5. Run formatting, linting, type checking, and tests available for the changed area.
6. Open a pull request with context, risk, and verification details.

## Pull request expectations
Include:
- Problem and motivation
- Summary of implementation
- Important design decisions
- Security and tenant-isolation impact
- Accessibility impact
- Tests run and results
- Migration or configuration notes
- Screenshots only when useful and free of sensitive data

## Do not
- Commit secrets, real customer data, or production credentials.
- Skip authorization checks.
- weaken crawler isolation.
- claim automated scans prove full compliance.
- introduce unrelated refactors into feature pull requests.
