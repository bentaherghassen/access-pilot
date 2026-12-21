# AccessPilot

**Make every digital experience accessible.**

AccessPilot is a planned multi-tenant SaaS platform for authorized website accessibility audits, evidence-based issue management, remediation workflows, and continuous monitoring.

> Automated scans identify many issues, but they do not prove full accessibility or legal compliance. Manual keyboard, assistive-technology, and expert review remain necessary.

## Project status
Early planning/documentation baseline. Features described here are intended scope, not claims that they are already implemented.

## Documentation
- [Agent instructions](AGENTS.md)
- [Master project prompt](PROMPT.md)
- [Product requirements](docs/product/PRODUCT_REQUIREMENTS.md)
- [Roadmap](docs/product/ROADMAP.md)
- [System architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [Security architecture](docs/security/SECURITY_ARCHITECTURE.md)
- [Development setup](docs/development/DEVELOPMENT_SETUP.md)

## Intended technology
FastAPI, Python, React, TypeScript, PostgreSQL, SQLAlchemy, Alembic, Redis, Celery, Playwright, axe-core, Docker, and GitHub Actions. Exact versions will be pinned during implementation.

## Planned repository layout
See the repository structure proposal in the project documentation. The implementation may evolve through documented architecture decisions.

## Security
Website crawling is restricted to customer-authorized targets and must run in isolated workers with strict egress controls. Never put secrets in source control. See [SECURITY.md](SECURITY.md).

## Contributing
Read `AGENTS.md` and `CONTRIBUTING.md` before making changes. All contributions require appropriate tests and documentation.

## License
To be selected before public distribution. Do not assume this project is open source until a license is added.
