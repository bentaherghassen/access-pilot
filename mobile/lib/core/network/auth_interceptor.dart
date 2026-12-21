import 'dart:async';

import 'package:dio/dio.dart';
import 'package:uuid/uuid.dart';

import '../../domain/models/auth_session.dart';
import '../config/app_env.dart';
import '../errors/api_error.dart';
import '../storage/secure_session_storage.dart';
import 'api_endpoints.dart';

/// Callback triggered when token refresh fails and the user must sign in again.
typedef SessionExpiredCallback = void Function();

/// Dio interceptor enforcing:
/// - `X-Request-ID` correlation headers on every request
/// - `Authorization: Bearer <access_token>` for authenticated routes
/// - `X-Organization-Id` for tenant-scoped routes
/// - Single-flight refresh-token rotation on `401` (respecting backend reuse detection)
class AuthInterceptor extends Interceptor {
  AuthInterceptor({
    required this._storage,
    required this._dio,
    this._onSessionExpired,
    Uuid? uuid,
  }) : _uuid = uuid ?? const Uuid();

  final SecureSessionStorage _storage;
  final Dio _dio;
  SessionExpiredCallback? _onSessionExpired;
  final Uuid _uuid;

  Completer<TokenPair>? _refreshCompleter;

  set onSessionExpired(SessionExpiredCallback? callback) {
    _onSessionExpired = callback;
  }

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    options.headers.putIfAbsent('X-Request-ID', () => _uuid.v4());

    final requiresAuth = options.extra['auth'] as bool? ?? true;
    final orgScoped = options.extra['orgScoped'] as bool? ?? false;
    final explicitOrgId = options.extra['organizationId'] as String?;

    if (requiresAuth) {
      final token = _storage.tokens?.accessToken;
      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    }

    if (orgScoped) {
      final orgId = explicitOrgId ?? _storage.activeOrganizationId;
      if (orgId != null && orgId.isNotEmpty) {
        options.headers['X-Organization-Id'] = orgId;
      }
    }

    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final requestOptions = err.requestOptions;
    final statusCode = err.response?.statusCode;
    final requiresAuth = requestOptions.extra['auth'] as bool? ?? true;
    final retryAllowed =
        requestOptions.extra['retryOnUnauthorized'] as bool? ?? true;
    final hasRefreshToken =
        _storage.tokens?.refreshToken.isNotEmpty == true;

    if (statusCode == 401 &&
        requiresAuth &&
        retryAllowed &&
        hasRefreshToken) {
      try {
        final refreshed = await _refreshSingleFlight();
        requestOptions.extra['retryOnUnauthorized'] = false;
        requestOptions.headers['Authorization'] =
            'Bearer ${refreshed.accessToken}';

        final retryResponse = await _dio.fetch<dynamic>(requestOptions);
        handler.resolve(retryResponse);
        return;
      } catch (_) {
        // Fall through to report the original 401 error after clearing session.
      }
    }

    handler.next(err);
  }

  Future<TokenPair> _refreshSingleFlight() async {
    final existing = _refreshCompleter;
    if (existing != null) {
      return existing.future;
    }

    final completer = Completer<TokenPair>();
    _refreshCompleter = completer;

    try {
      final refreshToken = _storage.tokens?.refreshToken;
      if (refreshToken == null || refreshToken.isEmpty) {
        throw const ApiError(
          statusCode: 401,
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Session expired. Please sign in again.',
        );
      }

      // Use a dedicated bare Dio client so refresh never re-enters this interceptor.
      final refreshDio = Dio(
        BaseOptions(
          baseUrl: AppEnv.instance.apiUrl,
          connectTimeout: AppEnv.instance.requestTimeout,
          receiveTimeout: AppEnv.instance.requestTimeout,
          sendTimeout: AppEnv.instance.requestTimeout,
          headers: {
            'Content-Type': 'application/json',
            'X-Request-ID': _uuid.v4(),
          },
        ),
      );

      final response = await refreshDio.post<Map<String, dynamic>>(
        ApiEndpoints.refresh,
        data: {'refresh_token': refreshToken},
      );

      final data = response.data;
      if (data == null) {
        throw const ApiError(
          statusCode: 401,
          code: 'INVALID_REFRESH_RESPONSE',
          message: 'Unable to refresh session. Please sign in again.',
        );
      }

      final nextTokens = TokenPair.fromJson(data);
      await _storage.saveTokens(nextTokens);
      completer.complete(nextTokens);
      return nextTokens;
    } catch (error) {
      await _storage.saveTokens(null);
      _onSessionExpired?.call();
      completer.completeError(error);
      rethrow;
    } finally {
      _refreshCompleter = null;
    }
  }
}
