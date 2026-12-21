# Development Setup

## Status
This is a setup plan. Exact commands must be finalized after manifests and Docker Compose are implemented.

## Prerequisites
- Git
- Docker Engine and Docker Compose
- Python version pinned by the backend project
- Node.js version pinned by the frontend project
- A code editor

## Local environment
1. Clone the repository.
2. Copy `.env.example` to `.env`.
3. Set local-only values; never use production credentials.
4. Start PostgreSQL and Redis using Docker Compose.
5. Install backend dependencies using the selected lockfile/package manager.
6. Run Alembic migrations.
7. Start FastAPI.
8. Install frontend dependencies using its lockfile/package manager.
9. Start the frontend development server.
10. Run tests and health checks.

## Configuration
Document every required environment variable in `.env.example` and a configuration reference. Use safe local defaults where possible. Do not commit `.env`.
