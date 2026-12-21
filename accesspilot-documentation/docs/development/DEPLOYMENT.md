# Deployment

## Environments
Maintain separate local, staging, and production environments with separate credentials and data.

## Production components
- Frontend static hosting or managed web hosting
- FastAPI application
- PostgreSQL
- Redis
- General Celery workers
- Isolated browser worker pool
- Object storage
- Reverse proxy/load balancer
- Observability stack

## Release requirements
- CI checks pass.
- Database migrations reviewed.
- Secrets configured in a secret manager.
- Backups and restoration process verified.
- Browser worker egress policy tested.
- Health/readiness checks configured.
- Rollback procedure documented.
- Monitoring and alerting enabled.

Do not deploy from an AI agent session unless explicitly authorized.
