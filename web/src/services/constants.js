export const ORGANIZATION_ROLES = ['owner', 'admin', 'member', 'viewer'];

export const PERMISSIONS = {
  ORG_READ: 'org:read',
  ORG_UPDATE: 'org:update',
  ORG_DELETE: 'org:delete',
  MEMBERSHIP_READ: 'membership:read',
  MEMBERSHIP_MANAGE: 'membership:manage',
  INVITATION_READ: 'invitation:read',
  INVITATION_MANAGE: 'invitation:manage',
  PROJECT_READ: 'project:read',
  PROJECT_WRITE: 'project:write',
  WEBSITE_READ: 'website:read',
  WEBSITE_WRITE: 'website:write',
  AUDIT_READ: 'audit:read',
  AUDIT_RUN: 'audit:run',
  FINDING_READ: 'finding:read',
  FINDING_WRITE: 'finding:write',
  REPORT_EXPORT: 'report:export',
  API_KEY_READ: 'api_key:read',
  API_KEY_MANAGE: 'api_key:manage',
  EMAIL_TEMPLATE_READ: 'email_template:read',
  EMAIL_TEMPLATE_MANAGE: 'email_template:manage',
};

export const ROLE_PERMISSIONS = {
  owner: new Set(Object.values(PERMISSIONS)),
  admin: new Set([
    PERMISSIONS.ORG_READ,
    PERMISSIONS.ORG_UPDATE,
    PERMISSIONS.MEMBERSHIP_READ,
    PERMISSIONS.MEMBERSHIP_MANAGE,
    PERMISSIONS.INVITATION_READ,
    PERMISSIONS.INVITATION_MANAGE,
    PERMISSIONS.PROJECT_READ,
    PERMISSIONS.PROJECT_WRITE,
    PERMISSIONS.WEBSITE_READ,
    PERMISSIONS.WEBSITE_WRITE,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.AUDIT_RUN,
    PERMISSIONS.FINDING_READ,
    PERMISSIONS.FINDING_WRITE,
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.API_KEY_READ,
    PERMISSIONS.API_KEY_MANAGE,
    PERMISSIONS.EMAIL_TEMPLATE_READ,
    PERMISSIONS.EMAIL_TEMPLATE_MANAGE,
  ]),
  member: new Set([
    PERMISSIONS.ORG_READ,
    PERMISSIONS.MEMBERSHIP_READ,
    PERMISSIONS.PROJECT_READ,
    PERMISSIONS.PROJECT_WRITE,
    PERMISSIONS.WEBSITE_READ,
    PERMISSIONS.WEBSITE_WRITE,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.AUDIT_RUN,
    PERMISSIONS.FINDING_READ,
    PERMISSIONS.FINDING_WRITE,
    PERMISSIONS.REPORT_EXPORT,
  ]),
  viewer: new Set([
    PERMISSIONS.ORG_READ,
    PERMISSIONS.MEMBERSHIP_READ,
    PERMISSIONS.PROJECT_READ,
    PERMISSIONS.WEBSITE_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.FINDING_READ,
    PERMISSIONS.REPORT_EXPORT,
  ]),
};

export function hasRolePermission(role, permission) {
  if (!role || !ROLE_PERMISSIONS[role]) return false;
  return ROLE_PERMISSIONS[role].has(permission);
}

export const AUTHORIZATION_STATUS_LABELS = {
  pending: 'Pending confirmation',
  confirmed: 'Authorized',
  revoked: 'Revoked',
};

export const VERIFICATION_METHODS = [
  { value: 'attestation', label: 'Written attestation' },
  { value: 'dns_txt', label: 'DNS TXT record' },
  { value: 'meta_tag', label: 'HTML meta tag' },
  { value: 'well_known_file', label: 'Well-known verification file' },
];

export const AUDIT_STATUSES = ['queued', 'running', 'completed', 'partial', 'failed', 'cancelled'];

export const FINDING_IMPACTS = ['critical', 'serious', 'moderate', 'minor', 'unknown'];

export const WCAG_CRITERIA_LEVELS = [
  { value: 'A', label: 'Level A' },
  { value: 'AA', label: 'Level AA' },
  { value: 'AAA', label: 'Level AAA' },
];

export const FINDING_REVIEW_STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'triaged', label: 'Triaged' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'wont_fix', label: "Won't fix" },
  { value: 'false_positive', label: 'False positive' },
  { value: 'verified', label: 'Verified' },
];

export const FINDING_CATEGORY_LABELS = {
  automated_violation: 'Automated violation',
  needs_review: 'Needs manual review',
  automated_pass: 'Automated pass',
  not_applicable: 'Not applicable',
  human_verified: 'Human verified',
};

export const DEFAULT_COVERAGE_DISCLAIMER =
  'Automated accessibility checks identify common WCAG 2.2 Level A and AA rule failures in rendered DOM states, but do not prove full accessibility or legal compliance. Dynamic flows, authentication-gated pages, keyboard navigation, focus order, and assistive-technology usability require manual expert review.';

export const API_KEY_SCOPES = [
  {
    value: 'projects:read',
    group: 'Projects',
    description: 'List and inspect projects in this organization.',
  },
  {
    value: 'projects:write',
    group: 'Projects',
    description: 'Create, update, and archive projects.',
  },
  {
    value: 'websites:read',
    group: 'Websites',
    description: 'Read registered websites and target policies.',
  },
  {
    value: 'websites:write',
    group: 'Websites',
    description: 'Register and update website target policies.',
  },
  {
    value: 'audits:read',
    group: 'Audits',
    description: 'Read audit runs, crawl job progress, and summaries.',
  },
  {
    value: 'audits:write',
    group: 'Audits',
    description: 'Trigger and cancel accessibility audits.',
  },
  {
    value: 'findings:read',
    group: 'Findings & Reports',
    description: 'Read WCAG findings and evidence payloads.',
  },
  {
    value: 'findings:write',
    group: 'Findings & Reports',
    description: 'Update finding triage status and assignments.',
  },
  {
    value: 'reports:export',
    group: 'Findings & Reports',
    description: 'Read and export audit compliance summaries.',
  },
];

export const API_KEY_SCOPE_PRESETS = [
  {
    id: 'read_only',
    label: 'Read-only integration',
    scopes: ['projects:read', 'websites:read', 'audits:read', 'findings:read', 'reports:export'],
  },
  {
    id: 'ci_runner',
    label: 'CI/CD audit runner',
    scopes: ['websites:read', 'audits:read', 'audits:write', 'findings:read'],
  },
  {
    id: 'triage_sync',
    label: 'Issue tracker sync',
    scopes: ['audits:read', 'findings:read', 'findings:write'],
  },
];

export const API_KEY_EXPIRATIONS = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '365', label: '1 year' },
  { value: 'custom', label: 'Custom expiration date' },
  { value: 'never', label: 'No expiration' },
];
