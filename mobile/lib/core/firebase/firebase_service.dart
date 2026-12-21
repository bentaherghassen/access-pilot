import 'dart:async';

import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:firebase_auth/firebase_auth.dart' as fb_auth;
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_crashlytics/firebase_crashlytics.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'env_firebase_options.dart';

/// Top-level FCM background message handler (must remain a top-level function).
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  final options = EnvFirebaseOptions.currentPlatform;
  if (options != null && Firebase.apps.isEmpty) {
    await Firebase.initializeApp(options: options);
  }
}

/// Centralized Firebase service encapsulating Core, Crashlytics, Analytics,
/// Cloud Messaging (FCM), and Firebase Auth integration.
///
/// Safely no-ops when `FIREBASE_ENABLED=false` or `.env` Firebase keys are
/// not yet populated, keeping local development and unit tests unblocked.
class FirebaseService {
  FirebaseService._();

  static final FirebaseService instance = FirebaseService._();

  bool _initialized = false;
  bool get isInitialized => _initialized;

  FirebaseAnalytics? _analytics;
  FirebaseAnalytics? get analytics => _analytics;

  fb_auth.FirebaseAuth? _auth;
  fb_auth.FirebaseAuth? get auth => _auth;

  FirebaseMessaging? _messaging;
  FirebaseMessaging? get messaging => _messaging;

  /// Initializes Firebase using `.env` options and wires Crashlytics hooks.
  Future<bool> initialize() async {
    if (_initialized) return true;

    final options = EnvFirebaseOptions.currentPlatform;
    if (options == null) {
      debugPrint(
        'FirebaseService: skipped (FIREBASE_ENABLED=false or missing .env keys).',
      );
      return false;
    }

    try {
      await Firebase.initializeApp(options: options);
      _initialized = true;

      _analytics = FirebaseAnalytics.instance;
      _auth = FirebaseAuthAccess.safeInstance();
      _messaging = FirebaseMessaging.instance;

      if (!kIsWeb) {
        FirebaseMessaging.onBackgroundMessage(
          firebaseMessagingBackgroundHandler,
        );
        await _configureCrashlytics();
      }

      await _configureMessaging();
      return true;
    } catch (err, stack) {
      debugPrint('FirebaseService initialization failed: $err\n$stack');
      return false;
    }
  }

  Future<void> _configureCrashlytics() async {
    final crashlytics = FirebaseCrashlytics.instance;
    await crashlytics.setCrashlyticsCollectionEnabled(!kDebugMode);

    FlutterError.onError = (errorDetails) {
      crashlytics.recordFlutterFatalError(errorDetails);
    };
    PlatformDispatcher.instance.onError = (error, stack) {
      crashlytics.recordError(error, stack, fatal: true);
      return true;
    };
  }

  Future<void> _configureMessaging() async {
    final fcm = _messaging;
    if (fcm == null) return;

    await fcm.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );

    await fcm.setForegroundNotificationPresentationOptions(
      alert: true,
      badge: true,
      sound: true,
    );
  }

  /// Returns the current FCM device token when Firebase Messaging is active.
  Future<String?> getFcmToken() async {
    if (!_initialized || _messaging == null) return null;
    try {
      return await _messaging!.getToken();
    } catch (_) {
      return null;
    }
  }

  /// Associates non-PII user and organization identifiers with Crashlytics/Analytics.
  Future<void> setUserContext({
    required String userId,
    String? organizationId,
    String? role,
  }) async {
    if (!_initialized) return;
    await _analytics?.setUserId(id: userId);
    if (organizationId != null) {
      await _analytics?.setUserProperty(
        name: 'organization_id',
        value: organizationId,
      );
    }
    if (role != null) {
      await _analytics?.setUserProperty(name: 'org_role', value: role);
    }
    if (!kIsWeb) {
      await FirebaseCrashlytics.instance.setUserIdentifier(userId);
      if (organizationId != null) {
        await FirebaseCrashlytics.instance.setCustomKey(
          'organization_id',
          organizationId,
        );
      }
      if (role != null) {
        await FirebaseCrashlytics.instance.setCustomKey('org_role', role);
      }
    }
  }

  /// Clears user context on sign-out.
  Future<void> clearUserContext() async {
    if (!_initialized) return;
    await _analytics?.setUserId(id: null);
    if (!kIsWeb) {
      await FirebaseCrashlytics.instance.setUserIdentifier('');
    }
  }

  /// Logs a structured Analytics event when initialized.
  Future<void> logEvent(
    String name, {
    Map<String, Object>? parameters,
  }) async {
    if (!_initialized || _analytics == null) return;
    await _analytics!.logEvent(name: name, parameters: parameters);
  }

  /// Records a non-fatal error in Crashlytics on mobile platforms.
  Future<void> recordError(
    Object error,
    StackTrace? stack, {
    String? reason,
  }) async {
    if (!_initialized || kIsWeb) return;
    await FirebaseCrashlytics.instance.recordError(
      error,
      stack,
      reason: reason,
    );
  }
}

/// Safe wrapper to obtain `FirebaseAuth.instance`.
class FirebaseAuthAccess {
  const FirebaseAuthAccess._();

  static fb_auth.FirebaseAuth? safeInstance() {
    try {
      return fb_auth.FirebaseAuth.instance;
    } catch (_) {
      return null;
    }
  }
}
