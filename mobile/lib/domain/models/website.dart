import 'enums.dart';

class CrawlPolicy {
  const CrawlPolicy({
    this.maxPages = 25,
    this.maxDepth = 2,
    this.maxConcurrency = 2,
    this.requestTimeoutSeconds = 15,
    this.maxDurationSeconds = 300,
    this.allowedPathPrefixes = const [],
    this.excludedPathPrefixes = const [],
    this.respectRobotsTxt = true,
  });

  final int maxPages;
  final int maxDepth;
  final int maxConcurrency;
  final int requestTimeoutSeconds;
  final int maxDurationSeconds;
  final List<String> allowedPathPrefixes;
  final List<String> excludedPathPrefixes;
  final bool respectRobotsTxt;

  Map<String, dynamic> toJson() => {
    'max_pages': maxPages,
    'max_depth': maxDepth,
    'max_concurrency': maxConcurrency,
    'request_timeout_seconds': requestTimeoutSeconds,
    'max_duration_seconds': maxDurationSeconds,
    'allowed_path_prefixes': allowedPathPrefixes,
    'excluded_path_prefixes': excludedPathPrefixes,
    'respect_robots_txt': respectRobotsTxt,
  };
}

class TargetValidationResult {
  const TargetValidationResult({
    required this.normalizedUrl,
    required this.host,
    required this.port,
    required this.path,
    required this.resolvedIps,
  });

  final String normalizedUrl;
  final String host;
  final int port;
  final String path;
  final List<String> resolvedIps;

  factory TargetValidationResult.fromJson(Map<String, dynamic> json) {
    final ips = json['resolved_ips'] as List<dynamic>? ?? const [];
    return TargetValidationResult(
      normalizedUrl: (json['normalized_url'] ?? '').toString(),
      host: (json['host'] ?? '').toString(),
      port: (json['port'] as num?)?.toInt() ?? 443,
      path: (json['path'] ?? '/').toString(),
      resolvedIps: ips.map((e) => e.toString()).toList(),
    );
  }
}

class Website {
  const Website({
    required this.id,
    required this.organizationId,
    required this.projectId,
    required this.name,
    required this.baseUrl,
    required this.canonicalHost,
    required this.authorizationStatus,
    required this.verificationToken,
    required this.maxPages,
    required this.maxDepth,
    required this.maxConcurrency,
    required this.requestTimeoutSeconds,
    required this.maxDurationSeconds,
    required this.allowedPathPrefixes,
    required this.excludedPathPrefixes,
    required this.respectRobotsTxt,
    required this.createdAt,
    required this.updatedAt,
    this.verificationMethod,
    this.authorizedByUserId,
    this.authorizedAt,
    this.authorizationNote,
  });

  final String id;
  final String organizationId;
  final String projectId;
  final String name;
  final String baseUrl;
  final String canonicalHost;
  final AuthorizationStatus authorizationStatus;
  final VerificationMethod? verificationMethod;
  final String verificationToken;
  final String? authorizedByUserId;
  final DateTime? authorizedAt;
  final String? authorizationNote;
  final int maxPages;
  final int maxDepth;
  final int maxConcurrency;
  final int requestTimeoutSeconds;
  final int maxDurationSeconds;
  final List<String> allowedPathPrefixes;
  final List<String> excludedPathPrefixes;
  final bool respectRobotsTxt;
  final DateTime createdAt;
  final DateTime updatedAt;

  bool get isAuthorized =>
      authorizationStatus == AuthorizationStatus.confirmed;

  factory Website.fromJson(Map<String, dynamic> json) {
    List<String> stringList(dynamic value) {
      if (value is List) return value.map((e) => e.toString()).toList();
      return const [];
    }

    return Website(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      projectId: (json['project_id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      baseUrl: (json['base_url'] ?? '').toString(),
      canonicalHost: (json['canonical_host'] ?? '').toString(),
      authorizationStatus: AuthorizationStatus.fromValue(
        json['authorization_status']?.toString(),
      ),
      verificationMethod: VerificationMethod.fromValue(
        json['verification_method']?.toString(),
      ),
      verificationToken: (json['verification_token'] ?? '').toString(),
      authorizedByUserId: json['authorized_by_user_id']?.toString(),
      authorizedAt: json['authorized_at'] != null
          ? DateTime.tryParse(json['authorized_at'].toString())
          : null,
      authorizationNote: json['authorization_note']?.toString(),
      maxPages: (json['max_pages'] as num?)?.toInt() ?? 25,
      maxDepth: (json['max_depth'] as num?)?.toInt() ?? 2,
      maxConcurrency: (json['max_concurrency'] as num?)?.toInt() ?? 2,
      requestTimeoutSeconds:
          (json['request_timeout_seconds'] as num?)?.toInt() ?? 15,
      maxDurationSeconds:
          (json['max_duration_seconds'] as num?)?.toInt() ?? 300,
      allowedPathPrefixes: stringList(json['allowed_path_prefixes']),
      excludedPathPrefixes: stringList(json['excluded_path_prefixes']),
      respectRobotsTxt: json['respect_robots_txt'] as bool? ?? true,
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}
