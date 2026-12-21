import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_error.dart';
import '../../../../core/firebase/firebase_service.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../../../../data/repositories/organization_repository.dart';
import '../../../../domain/models/enums.dart';
import '../../../../domain/models/organization.dart';
import '../../../../domain/models/user.dart';

/// Root authentication & active-organization state shared across the app.
class AuthViewModel extends ChangeNotifier {
  AuthViewModel({
    required this._authRepository,
    required this._organizationRepository,
  });

  final AuthRepository _authRepository;
  final OrganizationRepository _organizationRepository;

  bool _isBootstrapping = true;
  bool get isBootstrapping => _isBootstrapping;

  bool _isBusy = false;
  bool get isBusy => _isBusy;

  User? _user;
  User? get user => _user;

  bool get isAuthenticated => _user != null;

  List<Organization> _organizations = const [];
  List<Organization> get organizations => _organizations;

  Organization? _activeOrganization;
  Organization? get activeOrganization => _activeOrganization;

  OrganizationRole get activeRole =>
      _activeOrganization?.role ?? OrganizationRole.viewer;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  void clearError() {
    if (_errorMessage != null) {
      _errorMessage = null;
      notifyListeners();
    }
  }

  /// Hydrates secure token storage and restores session if valid.
  Future<void> bootstrap() async {
    _isBootstrapping = true;
    notifyListeners();

    try {
      await _authRepository.hydrateStorage();
      if (_authRepository.hasStoredTokens) {
        _user = await _authRepository.fetchMe();
        await _loadOrganizations();
      }
    } catch (_) {
      await _authRepository.clearLocalSession();
      _user = null;
      _organizations = const [];
      _activeOrganization = null;
    } finally {
      _isBootstrapping = false;
      notifyListeners();
    }
  }

  Future<bool> login({required String email, required String password}) async {
    _isBusy = true;
    _errorMessage = null;
    notifyListeners();

    try {
      _user = await _authRepository.login(email: email, password: password);
      await _loadOrganizations();
      return true;
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
      return false;
    } catch (_) {
      _errorMessage = 'Unable to sign in. Please try again.';
      return false;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<bool> register({
    required String email,
    required String password,
    required String fullName,
  }) async {
    _isBusy = true;
    _errorMessage = null;
    notifyListeners();

    try {
      _user = await _authRepository.register(
        email: email,
        password: password,
        fullName: fullName,
      );
      await _loadOrganizations();
      return true;
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
      return false;
    } catch (_) {
      _errorMessage = 'Unable to create account. Please try again.';
      return false;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<String?> requestPasswordReset(String email) async {
    _isBusy = true;
    _errorMessage = null;
    notifyListeners();

    try {
      return await _authRepository.requestPasswordReset(email);
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
      return null;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<String?> confirmPasswordReset({
    required String token,
    required String newPassword,
  }) async {
    _isBusy = true;
    _errorMessage = null;
    notifyListeners();

    try {
      return await _authRepository.confirmPasswordReset(
        token: token,
        newPassword: newPassword,
      );
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
      return null;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> refreshOrganizations() async {
    await _loadOrganizations();
    notifyListeners();
  }

  Future<Organization?> createOrganization({
    required String name,
    String? slug,
  }) async {
    _isBusy = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final org = await _organizationRepository.create(name: name, slug: slug);
      await _loadOrganizations(preferredOrgId: org.id);
      return org;
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
      return null;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> selectOrganization(Organization org) async {
    if (_activeOrganization?.id == org.id) return;
    _activeOrganization = org;
    await _authRepository.saveActiveOrganizationId(org.id);
    notifyListeners();
  }

  void updateUser(User updated) {
    _user = updated;
    notifyListeners();
  }

  Future<void> logout({bool allSessions = false}) async {
    _isBusy = true;
    notifyListeners();

    try {
      await _authRepository.logout(allSessions: allSessions);
    } catch (_) {
      await _authRepository.clearLocalSession();
    } finally {
      await FirebaseService.instance.clearUserContext();
      _user = null;
      _organizations = const [];
      _activeOrganization = null;
      _errorMessage = null;
      _isBusy = false;
      notifyListeners();
    }
  }

  /// Called by [AuthInterceptor] when refresh token rotation fails.
  void handleSessionExpired() {
    FirebaseService.instance.clearUserContext();
    _user = null;
    _organizations = const [];
    _activeOrganization = null;
    _errorMessage = 'Your session expired. Please sign in again.';
    notifyListeners();
  }

  Future<void> _loadOrganizations({String? preferredOrgId}) async {
    final page = await _organizationRepository.list(page: 1, pageSize: 50);
    _organizations = page.items;

    final targetId = preferredOrgId ?? _authRepository.storedOrganizationId;
    if (_organizations.isEmpty) {
      _activeOrganization = null;
      await _authRepository.saveActiveOrganizationId(null);
      if (_user != null) {
        await FirebaseService.instance.setUserContext(userId: _user!.id);
      }
      return;
    }

    _activeOrganization = _organizations.firstWhere(
      (org) => org.id == targetId,
      orElse: () => _organizations.first,
    );
    await _authRepository.saveActiveOrganizationId(_activeOrganization!.id);
    if (_user != null) {
      await FirebaseService.instance.setUserContext(
        userId: _user!.id,
        organizationId: _activeOrganization!.id,
        role: _activeOrganization!.role.value,
      );
    }
  }
}
