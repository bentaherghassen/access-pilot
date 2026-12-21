"""Explicit organization roles and permission matrix."""

from enum import StrEnum


class OrganizationRole(StrEnum):
    """Organization-scoped membership roles."""

    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"
    VIEWER = "viewer"


class Permission(StrEnum):
    """Granular authorization permissions within an organization."""

    ORG_READ = "org:read"
    ORG_UPDATE = "org:update"
    ORG_DELETE = "org:delete"
    MEMBERSHIP_READ = "membership:read"
    MEMBERSHIP_MANAGE = "membership:manage"
    INVITATION_READ = "invitation:read"
    INVITATION_MANAGE = "invitation:manage"
    PROJECT_READ = "project:read"
    PROJECT_WRITE = "project:write"
    WEBSITE_READ = "website:read"
    WEBSITE_WRITE = "website:write"
    AUDIT_READ = "audit:read"
    AUDIT_RUN = "audit:run"
    FINDING_READ = "finding:read"
    FINDING_WRITE = "finding:write"
    REPORT_EXPORT = "report:export"
    API_KEY_READ = "api_key:read"
    API_KEY_MANAGE = "api_key:manage"
    EMAIL_TEMPLATE_READ = "email_template:read"
    EMAIL_TEMPLATE_MANAGE = "email_template:manage"


ROLE_PERMISSIONS: dict[OrganizationRole, frozenset[Permission]] = {
    OrganizationRole.OWNER: frozenset(Permission),
    OrganizationRole.ADMIN: frozenset(
        {
            Permission.ORG_READ,
            Permission.ORG_UPDATE,
            Permission.MEMBERSHIP_READ,
            Permission.MEMBERSHIP_MANAGE,
            Permission.INVITATION_READ,
            Permission.INVITATION_MANAGE,
            Permission.PROJECT_READ,
            Permission.PROJECT_WRITE,
            Permission.WEBSITE_READ,
            Permission.WEBSITE_WRITE,
            Permission.AUDIT_READ,
            Permission.AUDIT_RUN,
            Permission.FINDING_READ,
            Permission.FINDING_WRITE,
            Permission.REPORT_EXPORT,
            Permission.API_KEY_READ,
            Permission.API_KEY_MANAGE,
            Permission.EMAIL_TEMPLATE_READ,
            Permission.EMAIL_TEMPLATE_MANAGE,
        }
    ),
    OrganizationRole.MEMBER: frozenset(
        {
            Permission.ORG_READ,
            Permission.MEMBERSHIP_READ,
            Permission.PROJECT_READ,
            Permission.PROJECT_WRITE,
            Permission.WEBSITE_READ,
            Permission.WEBSITE_WRITE,
            Permission.AUDIT_READ,
            Permission.AUDIT_RUN,
            Permission.FINDING_READ,
            Permission.FINDING_WRITE,
            Permission.REPORT_EXPORT,
        }
    ),
    OrganizationRole.VIEWER: frozenset(
        {
            Permission.ORG_READ,
            Permission.MEMBERSHIP_READ,
            Permission.PROJECT_READ,
            Permission.WEBSITE_READ,
            Permission.AUDIT_READ,
            Permission.FINDING_READ,
            Permission.REPORT_EXPORT,
        }
    ),
}

API_KEY_SCOPE_PERMISSIONS: dict[str, frozenset[Permission]] = {
    "projects:read": frozenset({Permission.PROJECT_READ, Permission.ORG_READ}),
    "projects:write": frozenset(
        {Permission.PROJECT_WRITE, Permission.PROJECT_READ, Permission.ORG_READ}
    ),
    "websites:read": frozenset({Permission.WEBSITE_READ, Permission.PROJECT_READ}),
    "websites:write": frozenset(
        {Permission.WEBSITE_WRITE, Permission.WEBSITE_READ, Permission.PROJECT_READ}
    ),
    "audits:read": frozenset(
        {Permission.AUDIT_READ, Permission.PROJECT_READ, Permission.ORG_READ}
    ),
    "audits:write": frozenset(
        {
            Permission.AUDIT_RUN,
            Permission.AUDIT_READ,
            Permission.WEBSITE_READ,
            Permission.PROJECT_READ,
        }
    ),
    "findings:read": frozenset({Permission.FINDING_READ}),
    "findings:write": frozenset({Permission.FINDING_WRITE, Permission.FINDING_READ}),
    "reports:export": frozenset(
        {Permission.REPORT_EXPORT, Permission.AUDIT_READ, Permission.FINDING_READ}
    ),
}


def permissions_for_role(role: OrganizationRole) -> frozenset[Permission]:
    """Return the immutable permission set granted to a role."""
    return ROLE_PERMISSIONS[role]


def permissions_for_api_key_scopes(scopes: list[str]) -> frozenset[Permission]:
    """Resolve the least-privilege Permission set granted by API key scopes."""
    granted: set[Permission] = set()
    for scope in scopes:
        granted.update(API_KEY_SCOPE_PERMISSIONS.get(scope, frozenset()))
    return frozenset(granted)
