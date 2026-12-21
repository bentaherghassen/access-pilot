import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'core/config/app_env.dart';
import 'core/network/api_client.dart';
import 'core/router/app_router.dart';
import 'core/storage/secure_session_storage.dart';
import 'core/theme/app_theme.dart';
import 'data/repositories/api_key_repository.dart';
import 'data/repositories/audit_repository.dart';
import 'data/repositories/auth_repository.dart';
import 'data/repositories/finding_repository.dart';
import 'data/repositories/organization_repository.dart';
import 'data/repositories/project_repository.dart';
import 'data/repositories/website_repository.dart';
import 'data/services/api_key_service.dart';
import 'data/services/audit_service.dart';
import 'data/services/auth_service.dart';
import 'data/services/finding_service.dart';
import 'data/services/health_service.dart';
import 'data/services/organization_service.dart';
import 'data/services/project_service.dart';
import 'data/services/user_service.dart';
import 'data/services/website_service.dart';
import 'ui/features/account/view_models/account_view_model.dart';
import 'ui/features/audits/view_models/audits_view_model.dart';
import 'ui/features/auth/view_models/auth_view_model.dart';
import 'ui/features/dashboard/view_models/dashboard_view_model.dart';
import 'ui/features/findings/view_models/findings_view_model.dart';
import 'ui/features/organization/view_models/organization_view_model.dart';
import 'ui/features/projects/view_models/projects_view_model.dart';
import 'ui/features/websites/view_models/websites_view_model.dart';

/// Root widget wiring dependency injection, routing, and theme.
class AccessPilotApp extends StatefulWidget {
  const AccessPilotApp({super.key});

  @override
  State<AccessPilotApp> createState() => _AccessPilotAppState();
}

class _AccessPilotAppState extends State<AccessPilotApp> {
  late final SecureSessionStorage _storage;
  late final ApiClient _apiClient;

  late final HealthService _healthService;
  late final AuthRepository _authRepository;
  late final OrganizationRepository _organizationRepository;
  late final ProjectRepository _projectRepository;
  late final WebsiteRepository _websiteRepository;
  late final AuditRepository _auditRepository;
  late final FindingRepository _findingRepository;
  late final ApiKeyRepository _apiKeyRepository;

  late final AuthViewModel _authViewModel;
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();

    _storage = SecureSessionStorage();
    _apiClient = ApiClient(storage: _storage);

    _healthService = HealthService(_apiClient);
    _authRepository = AuthRepository(
      authService: AuthService(_apiClient),
      userService: UserService(_apiClient),
      storage: _storage,
    );
    _organizationRepository = OrganizationRepository(
      OrganizationService(_apiClient),
    );
    _projectRepository = ProjectRepository(ProjectService(_apiClient));
    _websiteRepository = WebsiteRepository(WebsiteService(_apiClient));
    _auditRepository = AuditRepository(AuditService(_apiClient));
    _findingRepository = FindingRepository(FindingService(_apiClient));
    _apiKeyRepository = ApiKeyRepository(ApiKeyService(_apiClient));

    _authViewModel = AuthViewModel(
      authRepository: _authRepository,
      organizationRepository: _organizationRepository,
    );

    _apiClient.onSessionExpired = _authViewModel.handleSessionExpired;
    _router = buildAppRouter(_authViewModel);

    _authViewModel.bootstrap();
  }

  @override
  void dispose() {
    _router.dispose();
    _authViewModel.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        Provider<HealthService>.value(value: _healthService),
        Provider<AuthRepository>.value(value: _authRepository),
        Provider<OrganizationRepository>.value(value: _organizationRepository),
        Provider<ProjectRepository>.value(value: _projectRepository),
        Provider<WebsiteRepository>.value(value: _websiteRepository),
        Provider<AuditRepository>.value(value: _auditRepository),
        Provider<FindingRepository>.value(value: _findingRepository),
        Provider<ApiKeyRepository>.value(value: _apiKeyRepository),
        ChangeNotifierProvider<AuthViewModel>.value(value: _authViewModel),
        ChangeNotifierProvider<DashboardViewModel>(
          create: (_) => DashboardViewModel(
            projectRepository: _projectRepository,
            websiteRepository: _websiteRepository,
            auditRepository: _auditRepository,
            findingRepository: _findingRepository,
          ),
        ),
        ChangeNotifierProvider<ProjectsViewModel>(
          create: (_) => ProjectsViewModel(_projectRepository),
        ),
        ChangeNotifierProvider<WebsitesViewModel>(
          create: (_) => WebsitesViewModel(
            websiteRepository: _websiteRepository,
            projectRepository: _projectRepository,
          ),
        ),
        ChangeNotifierProvider<AuditsViewModel>(
          create: (_) => AuditsViewModel(
            auditRepository: _auditRepository,
            websiteRepository: _websiteRepository,
          ),
        ),
        ChangeNotifierProvider<FindingsViewModel>(
          create: (_) => FindingsViewModel(_findingRepository),
        ),
        ChangeNotifierProvider<OrganizationViewModel>(
          create: (_) => OrganizationViewModel(_organizationRepository),
        ),
        ChangeNotifierProvider<AccountViewModel>(
          create: (_) => AccountViewModel(
            authRepository: _authRepository,
            apiKeyRepository: _apiKeyRepository,
          ),
        ),
      ],
      child: MaterialApp.router(
        title: AppEnv.instance.appName,
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        routerConfig: _router,
      ),
    );
  }
}
