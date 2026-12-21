import 'enums.dart';

class Evidence {
  const Evidence({
    required this.id,
    this.htmlSnippet,
    this.failureSummary,
    this.screenshotStorageKey,
    this.retentionExpiresAt,
  });

  final String id;
  final String? htmlSnippet;
  final String? failureSummary;
  final String? screenshotStorageKey;
  final DateTime? retentionExpiresAt;

  factory Evidence.fromJson(Map<String, dynamic> json) {
    return Evidence(
      id: (json['id'] ?? '').toString(),
      htmlSnippet: json['html_snippet']?.toString(),
      failureSummary: json['failure_summary']?.toString(),
      screenshotStorageKey: json['screenshot_storage_key']?.toString(),
      retentionExpiresAt: json['retention_expires_at'] != null
          ? DateTime.tryParse(json['retention_expires_at'].toString())
          : null,
    );
  }
}

class Finding {
  const Finding({
    required this.id,
    required this.organizationId,
    required this.auditId,
    required this.auditPageId,
    required this.websiteId,
    required this.fingerprint,
    required this.ruleId,
    required this.ruleVersion,
    required this.resultCategory,
    required this.impact,
    required this.description,
    required this.helpText,
    required this.wcagTags,
    required this.pageUrl,
    required this.affectedNodesCount,
    required this.reviewStatus,
    required this.firstSeenAt,
    required this.lastSeenAt,
    required this.createdAt,
    required this.updatedAt,
    this.helpUrl,
    this.targetSelector,
    this.assignedToUserId,
    this.evidence = const [],
  });

  final String id;
  final String organizationId;
  final String auditId;
  final String auditPageId;
  final String websiteId;
  final String fingerprint;
  final String ruleId;
  final String ruleVersion;
  final FindingCategory resultCategory;
  final FindingImpact impact;
  final String description;
  final String helpText;
  final String? helpUrl;
  final List<String> wcagTags;
  final String pageUrl;
  final String? targetSelector;
  final int affectedNodesCount;
  final FindingReviewStatus reviewStatus;
  final String? assignedToUserId;
  final DateTime firstSeenAt;
  final DateTime lastSeenAt;
  final DateTime createdAt;
  final DateTime updatedAt;
  final List<Evidence> evidence;

  factory Finding.fromJson(Map<String, dynamic> json) {
    final rawTags = json['wcag_tags'] as List<dynamic>? ?? const [];
    final rawEvidence = json['evidence'] as List<dynamic>? ?? const [];
    return Finding(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      auditId: (json['audit_id'] ?? '').toString(),
      auditPageId: (json['audit_page_id'] ?? '').toString(),
      websiteId: (json['website_id'] ?? '').toString(),
      fingerprint: (json['fingerprint'] ?? '').toString(),
      ruleId: (json['rule_id'] ?? '').toString(),
      ruleVersion: (json['rule_version'] ?? '').toString(),
      resultCategory: FindingCategory.fromValue(
        json['result_category']?.toString(),
      ),
      impact: FindingImpact.fromValue(json['impact']?.toString()),
      description: (json['description'] ?? '').toString(),
      helpText: (json['help_text'] ?? '').toString(),
      helpUrl: json['help_url']?.toString(),
      wcagTags: rawTags.map((e) => e.toString()).toList(),
      pageUrl: (json['page_url'] ?? '').toString(),
      targetSelector: json['target_selector']?.toString(),
      affectedNodesCount: (json['affected_nodes_count'] as num?)?.toInt() ?? 1,
      reviewStatus: FindingReviewStatus.fromValue(
        json['review_status']?.toString(),
      ),
      assignedToUserId: json['assigned_to_user_id']?.toString(),
      firstSeenAt:
          DateTime.tryParse((json['first_seen_at'] ?? '').toString()) ??
          DateTime.now(),
      lastSeenAt:
          DateTime.tryParse((json['last_seen_at'] ?? '').toString()) ??
          DateTime.now(),
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
      evidence: rawEvidence
          .whereType<Map<String, dynamic>>()
          .map(Evidence.fromJson)
          .toList(),
    );
  }
}
