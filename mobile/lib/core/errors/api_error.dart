/// Field-level validation detail returned in the backend error envelope.
class ApiErrorDetail {
  const ApiErrorDetail({required this.field, required this.message});

  final String field;
  final String message;

  factory ApiErrorDetail.fromJson(Map<String, dynamic> json) {
    return ApiErrorDetail(
      field: (json['field'] ?? '').toString(),
      message: (json['message'] ?? 'Invalid value').toString(),
    );
  }
}

/// Structured exception mirroring the FastAPI `{"error": {...}}` response envelope.
class ApiError implements Exception {
  const ApiError({
    required this.statusCode,
    required this.code,
    required this.message,
    this.details = const [],
    this.requestId,
  });

  final int statusCode;
  final String code;
  final String message;
  final List<ApiErrorDetail> details;
  final String? requestId;

  bool get isUnauthorized => statusCode == 401;
  bool get isForbidden => statusCode == 403;
  bool get isNotFound => statusCode == 404;
  bool get isRateLimited => statusCode == 429;
  bool get isNetworkError => statusCode == 0;

  /// Parses an HTTP response payload into an [ApiError].
  factory ApiError.fromResponse({
    required int statusCode,
    dynamic data,
    String? fallbackMessage,
    String? requestId,
  }) {
    if (data is Map<String, dynamic> && data['error'] is Map<String, dynamic>) {
      final error = data['error'] as Map<String, dynamic>;
      final rawDetails = error['details'];
      final parsedDetails = rawDetails is List
          ? rawDetails
                .whereType<Map<String, dynamic>>()
                .map(ApiErrorDetail.fromJson)
                .toList()
          : const <ApiErrorDetail>[];

      return ApiError(
        statusCode: statusCode,
        code: (error['code'] ?? 'HTTP_$statusCode').toString(),
        message: (error['message'] ?? fallbackMessage ?? 'Request failed.')
            .toString(),
        details: parsedDetails,
        requestId: (error['request_id'] ?? requestId)?.toString(),
      );
    }

    return ApiError(
      statusCode: statusCode,
      code: 'HTTP_$statusCode',
      message: fallbackMessage ?? 'Unexpected server response.',
      requestId: requestId,
    );
  }

  /// User-friendly message combining field details when present.
  String get displayMessage {
    if (details.isEmpty) return message;
    final detailText = details
        .map((d) => d.field.isNotEmpty ? '${d.field}: ${d.message}' : d.message)
        .join('\n');
    return '$message\n$detailText';
  }

  @override
  String toString() => 'ApiError($statusCode, $code): $message';
}
