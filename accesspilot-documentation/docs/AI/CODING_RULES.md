# Coding Rules

## General
- Prefer clarity over cleverness.
- Use descriptive names and small cohesive functions.
- Avoid hidden global state and service-locator patterns.
- Keep business rules in domain/service layers.
- Make side effects explicit.
- Handle errors at the appropriate boundary.

## Python
- Add type hints.
- Validate external data with Pydantic.
- Use dependency injection for request-scoped resources.
- Avoid blocking operations in async request handlers.
- Use structured logging.
- Keep secrets out of exceptions and logs.
- Follow the formatter and linter selected by the repository.

## TypeScript
- Enable strict type checking.
- Avoid `any`; use `unknown` and narrow safely.
- Keep API types aligned with generated or documented schemas.
- Handle loading, empty, error, and success states.
- Prefer semantic native controls.

## Database
- Use explicit constraints and relationships.
- Avoid N+1 query patterns.
- Paginate collection endpoints.
- Add indexes based on query evidence.
- Use migrations for schema changes.

## Tests
- Test externally observable behavior.
- Include authorization-denied and cross-tenant cases.
- Avoid tests that depend on execution order or real external services.
