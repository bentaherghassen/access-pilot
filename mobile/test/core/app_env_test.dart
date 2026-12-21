import 'package:accesspilot_mobile/core/config/app_env.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  tearDown(AppEnv.resetForTest);

  test('AppEnv.fromMap normalizes base URL and prefix', () {
    final env = AppEnv.fromMap({
      'APP_NAME': 'AccessPilot',
      'APP_ENV': 'Local',
      'API_BASE_URL': 'https://api.example.com/',
      'API_V1_PREFIX': 'api/v1/',
      'REQUEST_TIMEOUT_MS': '15000',
      'AUDIT_POLL_INTERVAL_MS': '5000',
      'STORAGE_PREFIX': 'accesspilot',
    });

    expect(env.appEnv, 'local');
    expect(env.isLocal, isTrue);
    expect(env.apiBaseUrl, 'https://api.example.com');
    expect(env.apiV1Prefix, '/api/v1');
    expect(env.apiUrl, 'https://api.example.com/api/v1');
    expect(env.requestTimeout, const Duration(milliseconds: 15000));
    expect(env.auditPollInterval, const Duration(milliseconds: 5000));
  });

  test('AppEnv.fromMap throws when required key is missing', () {
    expect(
      () => AppEnv.fromMap({'APP_NAME': 'AccessPilot'}),
      throwsA(isA<FormatException>()),
    );
  });

  test('AppEnv.fromMap throws on invalid timeout integer', () {
    expect(
      () => AppEnv.fromMap({
        'APP_NAME': 'AccessPilot',
        'APP_ENV': 'local',
        'API_BASE_URL': 'http://10.0.2.2:8000',
        'API_V1_PREFIX': '/api/v1',
        'REQUEST_TIMEOUT_MS': '0',
        'AUDIT_POLL_INTERVAL_MS': '5000',
        'STORAGE_PREFIX': 'accesspilot',
      }),
      throwsA(isA<FormatException>()),
    );
  });
}
