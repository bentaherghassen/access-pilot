# Prompt Library

Use these as task templates. Replace bracketed context with verified repository details.

## Feature implementation
"Read AGENTS.md, PROMPT.md, and the relevant module documentation. Inspect the existing implementation before editing. Implement [feature] within the existing architecture. Include validation, authorization, tenant scoping, failure handling, tests, and documentation. Do not modify unrelated modules. Report files changed and commands actually run."

## Architecture review
"Review [area] against the documented architecture. Do not edit files. Identify concrete risks, dependency-boundary violations, missing tests, scalability concerns, and recommended changes. Cite file paths and symbols."

## Security review
"Threat-model [feature/flow]. Examine trust boundaries, authentication, authorization, tenant isolation, input validation, secrets, logging, SSRF if relevant, and abuse cases. Do not make changes. Prioritize findings by impact and explain evidence."

## Accessibility review
"Review [screen/flow] for semantic structure, keyboard operation, focus management, labels, names, status announcements, contrast, zoom/reflow, and screen-reader usability. Separate automated observations from issues requiring human testing."

## Database migration
"Design a safe Alembic migration for [change]. Inspect current models and migration history. Explain data impact, locking considerations, upgrade/downgrade behavior, and tests. Do not rewrite applied migrations."

## Pull request review
"Review this change for correctness, regressions, security, tenant isolation, accessibility, performance, test quality, and scope. Report only actionable findings with file/line evidence. Do not modify the code."
