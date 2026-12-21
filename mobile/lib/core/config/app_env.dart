import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Typed environment configuration loaded exclusively from `.env`.
///
/// No sensitive backend secrets or hardcoded API URLs exist in source code.
/// Calling [AppEnv.load] is required during app bootstrap before accessing [AppEnv.instance].
class AppEnv {
  const AppEnv._({
    required this.appName,
    required this.appEnv,
    required this.apiBaseUrl,
    required this.apiV1Prefix,
    required this.requestTimeoutMs,
    required this.auditPollIntervalMs,
    required this.storagePrefix,
  });

  /// Display name for the mobile application.
  final String appName;

  /// Runtime environment identifier (`local`, `staging`, `production`).
  final String appEnv;

  /// Backend origin without trailing slash (e.g. `https://api.example.com`).
  final String apiBaseUrl;

  /// Versioned API prefix matching FastAPI's `API_V1_PREFIX`.
  final String apiV1Prefix;

  /// HTTP request timeout in milliseconds.
  final int requestTimeoutMs;

  /// Polling interval in milliseconds for queued/running audits.
  final int auditPollIntervalMs;

  /// Namespace prefix for hardware-backed secure storage keys.
  final String storagePrefix;

  /// Full base URL combining [apiBaseUrl] and [apiV1Prefix].
  String get apiUrl => '$apiBaseUrl$apiV1Prefix';

  /// Request timeout as a [Duration].
  Duration get requestTimeout => Duration(milliseconds: requestTimeoutMs);

  /// Audit status polling interval as a [Duration].
  Duration get auditPollInterval => Duration(milliseconds: auditPollIntervalMs);

  /// Whether the app is running in local development mode.
  bool get isLocal => appEnv == 'local';

  /// Whether the app is running in production mode.
  bool get isProduction => appEnv == 'production';

  static AppEnv? _instance;

  /// Global loaded environment instance.
  static AppEnv get instance {
    final current = _instance;
    if (current == null) {
      throw StateError(
        'AppEnv has not been initialized. Call AppEnv.load() in main() first.',
      );
    }
    return current;
  }

  /// Loads and validates `.env` values via `flutter_dotenv`.
  static Future<AppEnv> load({String fileName = '.env'}) async {
    await dotenv.load(fileName: fileName);
    final env = fromMap(dotenv.env);
    _instance = env;
    return env;
  }

  /// Parses configuration from a key/value map (also used by unit tests).
  static AppEnv fromMap(Map<String, String> values) {
    final rawBaseUrl = _requireNonEmpty(values, 'API_BASE_URL');
    final normalizedBaseUrl = rawBaseUrl.endsWith('/')
        ? rawBaseUrl.substring(0, rawBaseUrl.length - 1)
        : rawBaseUrl;

    final rawPrefix = _requireNonEmpty(values, 'API_V1_PREFIX');
    final normalizedPrefix = rawPrefix.startsWith('/')
        ? rawPrefix
        : '/$rawPrefix';

    final env = AppEnv._(
      appName: _requireNonEmpty(values, 'APP_NAME'),
      appEnv: _requireNonEmpty(values, 'APP_ENV').toLowerCase(),
      apiBaseUrl: normalizedBaseUrl,
      apiV1Prefix: normalizedPrefix.endsWith('/')
          ? normalizedPrefix.substring(0, normalizedPrefix.length - 1)
          : normalizedPrefix,
      requestTimeoutMs: _requirePositiveInt(values, 'REQUEST_TIMEOUT_MS'),
      auditPollIntervalMs: _requirePositiveInt(values, 'AUDIT_POLL_INTERVAL_MS'),
      storagePrefix: _requireNonEmpty(values, 'STORAGE_PREFIX'),
    );
    _instance = env;
    return env;
  }

  /// Allows tests to reset the cached instance.
  static void resetForTest() {
    _instance = null;
  }

  static String _requireNonEmpty(Map<String, String> values, String key) {
    final raw = values[key]?.trim();
    if (raw == null || raw.isEmpty) {
      throw FormatException(
        'Missing required environment variable "$key" in .env.',
      );
    }
    return raw;
  }

  static int _requirePositiveInt(Map<String, String> values, String key) {
    final raw = _requireNonEmpty(values, key);
    final parsed = int.tryParse(raw);
    if (parsed == null || parsed <= 0) {
      throw FormatException(
        'Environment variable "$key" must be a positive integer (got "$raw").',
      );
    }
    return parsed;
  }
}
