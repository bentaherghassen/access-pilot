import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Builds [FirebaseOptions] strictly from `.env` values with zero hardcoded keys.
class EnvFirebaseOptions {
  const EnvFirebaseOptions._();

  /// Whether Firebase initialization is enabled in `.env`.
  static bool get isEnabled =>
      (dotenv.env['FIREBASE_ENABLED'] ?? 'false').trim().toLowerCase() ==
      'true';

  /// Returns platform-appropriate [FirebaseOptions], or `null` if required
  /// `.env` keys are not yet populated.
  static FirebaseOptions? get currentPlatform {
    if (!isEnabled) return null;

    if (kIsWeb) return _web();
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => _android(),
      TargetPlatform.iOS => _ios(),
      _ => null,
    };
  }

  static FirebaseOptions? _android() {
    final apiKey = _get('FIREBASE_ANDROID_API_KEY');
    final appId = _get('FIREBASE_ANDROID_APP_ID');
    final senderId = _get('FIREBASE_MESSAGING_SENDER_ID');
    final projectId = _get('FIREBASE_PROJECT_ID');
    if (apiKey == null ||
        appId == null ||
        senderId == null ||
        projectId == null) {
      return null;
    }
    return FirebaseOptions(
      apiKey: apiKey,
      appId: appId,
      messagingSenderId: senderId,
      projectId: projectId,
      storageBucket: _get('FIREBASE_STORAGE_BUCKET'),
    );
  }

  static FirebaseOptions? _ios() {
    final apiKey = _get('FIREBASE_IOS_API_KEY');
    final appId = _get('FIREBASE_IOS_APP_ID');
    final senderId = _get('FIREBASE_MESSAGING_SENDER_ID');
    final projectId = _get('FIREBASE_PROJECT_ID');
    if (apiKey == null ||
        appId == null ||
        senderId == null ||
        projectId == null) {
      return null;
    }
    return FirebaseOptions(
      apiKey: apiKey,
      appId: appId,
      messagingSenderId: senderId,
      projectId: projectId,
      storageBucket: _get('FIREBASE_STORAGE_BUCKET'),
      iosBundleId: _get('FIREBASE_IOS_BUNDLE_ID'),
    );
  }

  static FirebaseOptions? _web() {
    final apiKey = _get('FIREBASE_WEB_API_KEY');
    final appId = _get('FIREBASE_WEB_APP_ID');
    final senderId = _get('FIREBASE_MESSAGING_SENDER_ID');
    final projectId = _get('FIREBASE_PROJECT_ID');
    if (apiKey == null ||
        appId == null ||
        senderId == null ||
        projectId == null) {
      return null;
    }
    return FirebaseOptions(
      apiKey: apiKey,
      appId: appId,
      messagingSenderId: senderId,
      projectId: projectId,
      authDomain: _get('FIREBASE_WEB_AUTH_DOMAIN'),
      storageBucket: _get('FIREBASE_STORAGE_BUCKET'),
      measurementId: _get('FIREBASE_WEB_MEASUREMENT_ID'),
    );
  }

  static String? _get(String key) {
    final value = dotenv.env[key]?.trim();
    return (value != null && value.isNotEmpty) ? value : null;
  }
}
