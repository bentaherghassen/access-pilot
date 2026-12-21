# Backend Architecture

## Module structure
Each domain module may contain:
- `models.py`: persistence models
- `schemas.py`: request/response contracts
- `repository.py`: persistence queries
- `service.py`: business use cases
- `router.py`: HTTP endpoints
- `dependencies.py`: module-specific dependencies
- `tasks.py`: background task definitions where relevant
- `tests/`: focused tests

Use only the files needed; do not create empty boilerplate for every module.

## Dependency direction
API routes depend on application services. Services depend on domain abstractions and repositories. Infrastructure implements persistence, queues, storage, and external clients. Domain logic should not depend on FastAPI request objects.

## Transactions
Define transaction ownership clearly. Prefer one transaction boundary per use case. Avoid hidden commits in repositories.

## API
Use versioned routes under `/api/v1`. Validate inputs, paginate collections, return stable error structures, and avoid exposing internal exception details.

## Background work
Enqueue durable task identifiers and minimal required context. Re-check authorization/scope at execution time. Make tasks idempotent, bounded, observable, and safe to retry.
