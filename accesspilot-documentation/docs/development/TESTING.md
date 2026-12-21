# Testing Strategy

## Backend
Unit tests for domain logic; integration tests for database, API, queues, and authorization.

## Frontend
Component tests for interaction and states; end-to-end tests for critical user journeys.

## Accessibility
Automated checks plus manual keyboard and screen-reader testing. Automated checks are not treated as complete conformance evidence.

## Security
Tenant-isolation, authorization, authentication lifecycle, input validation, crawler policy, and secret-redaction tests.

## Reliability
Retry/idempotency, worker crash recovery, timeouts, queue saturation, and database restore exercises.

## CI
Run formatting, linting, type checks, unit tests, integration tests, and security/dependency checks appropriate to the changed code. Keep external services mocked or isolated.
