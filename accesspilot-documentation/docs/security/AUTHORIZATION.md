# Authorization

## Roles
Initial organization roles may include Owner, Admin, Member, and Viewer. Define permissions explicitly rather than relying on role-name comparisons scattered through code.

## Rules
- Authenticate the actor.
- Resolve active organization membership on the server.
- Check the required permission for the requested resource/action.
- Verify the resource belongs to the active organization.
- Apply the same checks to exports, downloads, background tasks, and integrations.
- Keep platform-admin permissions separate and highly restricted.

## Tests
For each resource type, test allowed access, denied access, cross-tenant access, removed membership, and role changes.
