import 'package:dio/dio.dart';

import '../config/app_env.dart';
import '../errors/api_error.dart';
import '../storage/secure_session_storage.dart';
import 'auth_interceptor.dart';

/// Shared configured HTTP client for all AccessPilot backend calls.
class ApiClient {
  ApiClient({required SecureSessionStorage storage, Dio? dio})
    : _dio =
          dio ??
          Dio(
            BaseOptions(
              baseUrl: AppEnv.instance.apiUrl,
              connectTimeout: AppEnv.instance.requestTimeout,
              receiveTimeout: AppEnv.instance.requestTimeout,
              sendTimeout: AppEnv.instance.requestTimeout,
              headers: const {'Accept': 'application/json'},
            ),
          ) {
    _authInterceptor = AuthInterceptor(storage: storage, dio: _dio);
    _dio.interceptors.add(_authInterceptor);
  }

  final Dio _dio;
  late final AuthInterceptor _authInterceptor;

  set onSessionExpired(SessionExpiredCallback? callback) {
    _authInterceptor.onSessionExpired = callback;
  }

  /// Sends a GET request and returns decoded JSON.
  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? queryParameters,
    bool auth = true,
    bool orgScoped = false,
    String? organizationId,
  }) => _request(
    path,
    method: 'GET',
    queryParameters: queryParameters,
    auth: auth,
    orgScoped: orgScoped,
    organizationId: organizationId,
  );

  /// Sends a POST request and returns decoded JSON.
  Future<dynamic> post(
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    bool auth = true,
    bool orgScoped = false,
    String? organizationId,
    bool retryOnUnauthorized = true,
  }) => _request(
    path,
    method: 'POST',
    data: data,
    queryParameters: queryParameters,
    auth: auth,
    orgScoped: orgScoped,
    organizationId: organizationId,
    retryOnUnauthorized: retryOnUnauthorized,
  );

  /// Sends a PATCH request and returns decoded JSON.
  Future<dynamic> patch(
    String path, {
    Object? data,
    bool auth = true,
    bool orgScoped = false,
    String? organizationId,
  }) => _request(
    path,
    method: 'PATCH',
    data: data,
    auth: auth,
    orgScoped: orgScoped,
    organizationId: organizationId,
  );

  /// Sends a PUT request and returns decoded JSON.
  Future<dynamic> put(
    String path, {
    Object? data,
    bool auth = true,
    bool orgScoped = false,
    String? organizationId,
  }) => _request(
    path,
    method: 'PUT',
    data: data,
    auth: auth,
    orgScoped: orgScoped,
    organizationId: organizationId,
  );

  /// Sends a DELETE request and returns decoded JSON (or `null` for 204).
  Future<dynamic> delete(
    String path, {
    bool auth = true,
    bool orgScoped = false,
    String? organizationId,
  }) => _request(
    path,
    method: 'DELETE',
    auth: auth,
    orgScoped: orgScoped,
    organizationId: organizationId,
  );

  Future<dynamic> _request(
    String path, {
    required String method,
    Object? data,
    Map<String, dynamic>? queryParameters,
    bool auth = true,
    bool orgScoped = false,
    String? organizationId,
    bool retryOnUnauthorized = true,
  }) async {
    try {
      final cleanedQuery = _cleanQueryParameters(queryParameters);
      final response = await _dio.request<dynamic>(
        path,
        data: data,
        queryParameters: cleanedQuery,
        options: Options(
          method: method,
          contentType: data != null ? Headers.jsonContentType : null,
          extra: {
            'auth': auth,
            'orgScoped': orgScoped,
            'organizationId': organizationId,
            'retryOnUnauthorized': retryOnUnauthorized,
          },
        ),
      );

      if (response.statusCode == 204) return null;
      return response.data;
    } on DioException catch (err) {
      throw _mapDioException(err);
    }
  }

  Map<String, dynamic>? _cleanQueryParameters(Map<String, dynamic>? raw) {
    if (raw == null) return null;
    final cleaned = <String, dynamic>{};
    raw.forEach((key, value) {
      if (value != null && value.toString().isNotEmpty) {
        cleaned[key] = value;
      }
    });
    return cleaned.isEmpty ? null : cleaned;
  }

  ApiError _mapDioException(DioException err) {
    final requestId =
        err.response?.headers.value('x-request-id') ??
        err.requestOptions.headers['X-Request-ID']?.toString();

    if (err.type == DioExceptionType.connectionTimeout ||
        err.type == DioExceptionType.receiveTimeout ||
        err.type == DioExceptionType.sendTimeout) {
      return ApiError(
        statusCode: 408,
        code: 'REQUEST_TIMEOUT',
        message: 'The request timed out. Please try again.',
        requestId: requestId,
      );
    }

    if (err.response == null) {
      return ApiError(
        statusCode: 0,
        code: 'NETWORK_ERROR',
        message:
            'Unable to reach the AccessPilot API. Check your connection and API_BASE_URL in .env.',
        requestId: requestId,
      );
    }

    return ApiError.fromResponse(
      statusCode: err.response!.statusCode ?? 500,
      data: err.response!.data,
      fallbackMessage: err.response!.statusMessage,
      requestId: requestId,
    );
  }
}
