/// Centralized API v1 endpoint paths mirroring the FastAPI routers.
abstract final class ApiEndpoints {
  // Health
  static const healthLive = '/health/live';
  static const healthReady = '/health/ready';

  // Auth
  static const register = '/auth/register';
  static const login = '/auth/login';
  static const refresh = '/auth/refresh';
  static const logout = '/auth/logout';
  static const verifyEmail = '/auth/verify-email';
  static const resendVerification = '/auth/verify-email/resend';
  static const passwordResetRequest = '/auth/password-reset/request';
  static const passwordResetConfirm = '/auth/password-reset/confirm';
  static const sessions = '/auth/sessions';
  static String session(String id) => '/auth/sessions/$id';

  // Users
  static const me = '/users/me';

  // Organizations
  static const organizations = '/organizations';
  static String organization(String id) => '/organizations/$id';
  static const acceptInvitation = '/organizations/invitations/accept';
  static String memberships(String orgId) =>
      '/organizations/$orgId/memberships';
  static String membership(String orgId, String membershipId) =>
      '/organizations/$orgId/memberships/$membershipId';
  static String invitations(String orgId) =>
      '/organizations/$orgId/invitations';
  static String invitation(String orgId, String invitationId) =>
      '/organizations/$orgId/invitations/$invitationId';

  // Projects (X-Organization-Id header required)
  static const projects = '/projects';
  static String project(String id) => '/projects/$id';

  // Websites (X-Organization-Id header required)
  static const websites = '/websites';
  static String website(String id) => '/websites/$id';
  static String confirmWebsiteAuth(String id) =>
      '/websites/$id/confirm-authorization';
  static String revokeWebsiteAuth(String id) =>
      '/websites/$id/revoke-authorization';
  static String validateWebsiteTarget(String id) =>
      '/websites/$id/validate-target';

  // Audits, Crawl Jobs & Findings (X-Organization-Id header required)
  static const audits = '/audits';
  static String audit(String id) => '/audits/$id';
  static String auditPages(String id) => '/audits/$id/pages';
  static String cancelAudit(String id) => '/audits/$id/cancel';

  static const crawlJobs = '/crawl-jobs';
  static String crawlJob(String id) => '/crawl-jobs/$id';

  static const findings = '/findings';
  static String finding(String id) => '/findings/$id';

  // API Keys (X-Organization-Id header required)
  static const apiKeys = '/api-keys';
  static String apiKey(String id) => '/api-keys/$id';
}
