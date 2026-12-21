# Database Migrations

## Policy
All schema changes must use Alembic. Review generated migration scripts before applying them.

## Safe migration checklist
- Confirm the current migration head.
- Check existing production data assumptions.
- Add nullable columns or tables before requiring new data where appropriate.
- Backfill in bounded batches for large tables.
- Avoid long blocking operations.
- Deploy compatible application code in a safe order.
- Verify indexes and constraints.
- Document rollback limitations.
- Test upgrade from a representative prior schema.

Never edit a migration that has already been applied in shared environments.
