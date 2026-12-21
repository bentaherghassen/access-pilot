import 'enums.dart';

class CrawlJob {
  const CrawlJob({
    required this.id,
    required this.organizationId,
    required this.websiteId,
    required this.status,
    required this.pagesDiscovered,
    required this.pagesCrawled,
    required this.pagesFailed,
    required this.maxPagesSnapshot,
    required this.maxDepthSnapshot,
    required this.createdAt,
    required this.updatedAt,
    this.startedAt,
    this.completedAt,
    this.errorSummary,
  });

  final String id;
  final String organizationId;
  final String websiteId;
  final CrawlJobStatus status;
  final int pagesDiscovered;
  final int pagesCrawled;
  final int pagesFailed;
  final int maxPagesSnapshot;
  final int maxDepthSnapshot;
  final DateTime? startedAt;
  final DateTime? completedAt;
  final String? errorSummary;
  final DateTime createdAt;
  final DateTime updatedAt;

  factory CrawlJob.fromJson(Map<String, dynamic> json) {
    return CrawlJob(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      websiteId: (json['website_id'] ?? '').toString(),
      status: CrawlJobStatus.fromValue(json['status']?.toString()),
      pagesDiscovered: (json['pages_discovered'] as num?)?.toInt() ?? 0,
      pagesCrawled: (json['pages_crawled'] as num?)?.toInt() ?? 0,
      pagesFailed: (json['pages_failed'] as num?)?.toInt() ?? 0,
      maxPagesSnapshot: (json['max_pages_snapshot'] as num?)?.toInt() ?? 0,
      maxDepthSnapshot: (json['max_depth_snapshot'] as num?)?.toInt() ?? 0,
      startedAt: json['started_at'] != null
          ? DateTime.tryParse(json['started_at'].toString())
          : null,
      completedAt: json['completed_at'] != null
          ? DateTime.tryParse(json['completed_at'].toString())
          : null,
      errorSummary: json['error_summary']?.toString(),
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}

class Audit {
  const Audit({
    required this.id,
    required this.organizationId,
    required this.projectId,
    required this.websiteId,
    required this.crawlJobId,
    required this.status,
    required this.wcagVersion,
    required this.engineName,
    required this.engineVersion,
    required this.browserName,
    required this.viewportWidth,
    required this.viewportHeight,
    required this.coverageLimitations,
    required this.totalPagesScanned,
    required this.totalFindings,
    required this.criticalCount,
    required this.seriousCount,
    required this.moderateCount,
    required this.minorCount,
    required this.passedRulesCount,
    required this.incompleteRulesCount,
    required this.createdAt,
    required this.updatedAt,
    this.triggeredByUserId,
    this.browserVersion,
    this.startedAt,
    this.completedAt,
    this.errorSummary,
  });

  final String id;
  final String organizationId;
  final String projectId;
  final String websiteId;
  final String crawlJobId;
  final String? triggeredByUserId;
  final AuditStatus status;
  final String wcagVersion;
  final String engineName;
  final String engineVersion;
  final String browserName;
  final String? browserVersion;
  final int viewportWidth;
  final int viewportHeight;
  final String coverageLimitations;
  final int totalPagesScanned;
  final int totalFindings;
  final int criticalCount;
  final int seriousCount;
  final int moderateCount;
  final int minorCount;
  final int passedRulesCount;
  final int incompleteRulesCount;
  final DateTime? startedAt;
  final DateTime? completedAt;
  final String? errorSummary;
  final DateTime createdAt;
  final DateTime updatedAt;

  bool get isActive => status.isActive;

  factory Audit.fromJson(Map<String, dynamic> json) {
    return Audit(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      projectId: (json['project_id'] ?? '').toString(),
      websiteId: (json['website_id'] ?? '').toString(),
      crawlJobId: (json['crawl_job_id'] ?? '').toString(),
      triggeredByUserId: json['triggered_by_user_id']?.toString(),
      status: AuditStatus.fromValue(json['status']?.toString()),
      wcagVersion: (json['wcag_version'] ?? 'WCAG 2.2 AA').toString(),
      engineName: (json['engine_name'] ?? 'playwright+axe-core').toString(),
      engineVersion: (json['engine_version'] ?? '').toString(),
      browserName: (json['browser_name'] ?? 'chromium').toString(),
      browserVersion: json['browser_version']?.toString(),
      viewportWidth: (json['viewport_width'] as num?)?.toInt() ?? 1280,
      viewportHeight: (json['viewport_height'] as num?)?.toInt() ?? 720,
      coverageLimitations: (json['coverage_limitations'] ?? '').toString(),
      totalPagesScanned: (json['total_pages_scanned'] as num?)?.toInt() ?? 0,
      totalFindings: (json['total_findings'] as num?)?.toInt() ?? 0,
      criticalCount: (json['critical_count'] as num?)?.toInt() ?? 0,
      seriousCount: (json['serious_count'] as num?)?.toInt() ?? 0,
      moderateCount: (json['moderate_count'] as num?)?.toInt() ?? 0,
      minorCount: (json['minor_count'] as num?)?.toInt() ?? 0,
      passedRulesCount: (json['passed_rules_count'] as num?)?.toInt() ?? 0,
      incompleteRulesCount:
          (json['incomplete_rules_count'] as num?)?.toInt() ?? 0,
      startedAt: json['started_at'] != null
          ? DateTime.tryParse(json['started_at'].toString())
          : null,
      completedAt: json['completed_at'] != null
          ? DateTime.tryParse(json['completed_at'].toString())
          : null,
      errorSummary: json['error_summary']?.toString(),
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}

class AuditPage {
  const AuditPage({
    required this.id,
    required this.organizationId,
    required this.auditId,
    required this.url,
    required this.depth,
    required this.scanStatus,
    required this.findingsCount,
    required this.createdAt,
    this.httpStatus,
    this.pageTitle,
    this.errorMessage,
    this.scannedAt,
  });

  final String id;
  final String organizationId;
  final String auditId;
  final String url;
  final int depth;
  final int? httpStatus;
  final String? pageTitle;
  final AuditPageStatus scanStatus;
  final int findingsCount;
  final String? errorMessage;
  final DateTime? scannedAt;
  final DateTime createdAt;

  factory AuditPage.fromJson(Map<String, dynamic> json) {
    return AuditPage(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      auditId: (json['audit_id'] ?? '').toString(),
      url: (json['url'] ?? '').toString(),
      depth: (json['depth'] as num?)?.toInt() ?? 0,
      httpStatus: (json['http_status'] as num?)?.toInt(),
      pageTitle: json['page_title']?.toString(),
      scanStatus: AuditPageStatus.fromValue(json['scan_status']?.toString()),
      findingsCount: (json['findings_count'] as num?)?.toInt() ?? 0,
      errorMessage: json['error_message']?.toString(),
      scannedAt: json['scanned_at'] != null
          ? DateTime.tryParse(json['scanned_at'].toString())
          : null,
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}
