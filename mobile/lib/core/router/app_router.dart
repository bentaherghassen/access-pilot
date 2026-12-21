import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../ui/features/account/views/account_view.dart';
import '../../ui/features/account/views/api_keys_view.dart';
import '../../ui/features/account/views/sessions_view.dart';
import '../../ui/features/audits/views/audit_detail_view.dart';
import '../../ui/features/audits/views/audits_view.dart';
import '../../ui/features/auth/view_models/auth_view_model.dart';
import '../../ui/features/auth/views/login_view.dart';
import '../../ui/features/auth/views/password_reset_view.dart';
import '../../ui/features/auth/views/register_view.dart';
import '../../ui/features/dashboard/views/dashboard_view.dart';
import '../../ui/features/findings/views/finding_detail_view.dart';
import '../../ui/features/findings/views/findings_view.dart';
import '../../ui/features/organization/views/team_view.dart';
import '../../ui/features/projects/views/projects_view.dart';
import '../../ui/features/websites/views/website_detail_view.dart';
import '../../ui/features/websites/views/websites_view.dart';
import '../widgets/app_shell.dart';
import 'route_paths.dart';

/// Builds the application's declarative [GoRouter] with auth redirect guards.
GoRouter buildAppRouter(AuthViewModel authViewModel) {
  return GoRouter(
    initialLocation: RoutePaths.dashboard,
    refreshListenable: authViewModel,
    redirect: (context, state) {
      if (authViewModel.isBootstrapping) return null;

      final location = state.matchedLocation;
      final isPublicRoute =
          location == RoutePaths.login ||
          location == RoutePaths.register ||
          location == RoutePaths.passwordReset;

      if (!authViewModel.isAuthenticated) {
        return isPublicRoute ? null : RoutePaths.login;
      }

      if (isPublicRoute) {
        return RoutePaths.dashboard;
      }

      return null;
    },
    routes: [
      GoRoute(
        path: RoutePaths.login,
        builder: (context, state) => const LoginView(),
      ),
      GoRoute(
        path: RoutePaths.register,
        builder: (context, state) => const RegisterView(),
      ),
      GoRoute(
        path: RoutePaths.passwordReset,
        builder: (context, state) => const PasswordResetView(),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return AppShell(navigationShell: navigationShell);
        },
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: RoutePaths.dashboard,
                builder: (context, state) => const DashboardView(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: RoutePaths.projects,
                builder: (context, state) => const ProjectsView(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: RoutePaths.websites,
                builder: (context, state) => const WebsitesView(),
                routes: [
                  GoRoute(
                    path: ':websiteId',
                    builder: (context, state) => WebsiteDetailView(
                      websiteId: state.pathParameters['websiteId']!,
                    ),
                  ),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: RoutePaths.audits,
                builder: (context, state) => const AuditsView(),
                routes: [
                  GoRoute(
                    path: ':auditId',
                    builder: (context, state) => AuditDetailView(
                      auditId: state.pathParameters['auditId']!,
                    ),
                  ),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: RoutePaths.findings,
                builder: (context, state) => const FindingsView(),
                routes: [
                  GoRoute(
                    path: ':findingId',
                    builder: (context, state) => FindingDetailView(
                      findingId: state.pathParameters['findingId']!,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: RoutePaths.team,
        builder: (context, state) => const TeamView(),
      ),
      GoRoute(
        path: RoutePaths.account,
        builder: (context, state) => const AccountView(),
        routes: [
          GoRoute(
            path: 'sessions',
            builder: (context, state) => const SessionsView(),
          ),
          GoRoute(
            path: 'api-keys',
            builder: (context, state) => const ApiKeysView(),
          ),
        ],
      ),
    ],
    errorBuilder: (context, state) => Scaffold(
      appBar: AppBar(title: const Text('Page not found')),
      body: Center(
        child: TextButton(
          onPressed: () => context.go(RoutePaths.dashboard),
          child: const Text('Back to overview'),
        ),
      ),
    ),
  );
}
