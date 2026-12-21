/// Centralized route path constants for `go_router`.
abstract final class RoutePaths {
  // Public auth routes
  static const login = '/login';
  static const register = '/register';
  static const passwordReset = '/password-reset';

  // Shell tabs
  static const dashboard = '/dashboard';
  static const projects = '/projects';
  static const websites = '/websites';
  static String websiteDetail(String id) => '/websites/$id';
  static const audits = '/audits';
  static String auditDetail(String id) => '/audits/$id';
  static const findings = '/findings';
  static String findingDetail(String id) => '/findings/$id';

  // Secondary routes
  static const team = '/team';
  static const account = '/account';
  static const sessions = '/account/sessions';
  static const apiKeys = '/account/api-keys';
}
