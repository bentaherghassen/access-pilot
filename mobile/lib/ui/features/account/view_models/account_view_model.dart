import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_error.dart';
import '../../../../data/repositories/api_key_repository.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../../../../domain/models/api_key.dart';
import '../../../../domain/models/auth_session.dart';
import '../../../../domain/models/user.dart';

class AccountViewModel extends ChangeNotifier {
  AccountViewModel({
    required this._authRepository,
    required this._apiKeyRepository,
  });

  final AuthRepository _authRepository;
  final ApiKeyRepository _apiKeyRepository;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  List<UserSession> _sessions = const [];
  List<UserSession> get sessions => _sessions;

  List<ApiKey> _apiKeys = const [];
  List<ApiKey> get apiKeys => _apiKeys;

  Future<(User?, String?)> updateProfile(String fullName) async {
    try {
      final updated = await _authRepository.updateProfile(fullName: fullName);
      return (updated, null);
    } on ApiError catch (err) {
      return (null, err.displayMessage);
    }
  }

  Future<(String?, String?)> resendVerification() async {
    try {
      final message = await _authRepository.resendVerification();
      return (message, null);
    } on ApiError catch (err) {
      return (null, err.displayMessage);
    }
  }

  Future<void> loadSessions() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();
    try {
      _sessions = await _authRepository.listSessions();
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<String?> revokeSession(String sessionId) async {
    try {
      await _authRepository.revokeSession(sessionId);
      await loadSessions();
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<void> loadApiKeys() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();
    try {
      final page = await _apiKeyRepository.list(page: 1, pageSize: 50);
      _apiKeys = page.items;
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<(ApiKeyCreated?, String?)> createApiKey({
    required String name,
    required List<String> scopes,
    int? expiresInDays = 90,
  }) async {
    try {
      final created = await _apiKeyRepository.create(
        name: name,
        scopes: scopes,
        expiresInDays: expiresInDays,
      );
      await loadApiKeys();
      return (created, null);
    } on ApiError catch (err) {
      return (null, err.displayMessage);
    }
  }

  Future<String?> revokeApiKey(String apiKeyId) async {
    try {
      await _apiKeyRepository.revoke(apiKeyId);
      await loadApiKeys();
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }
}
