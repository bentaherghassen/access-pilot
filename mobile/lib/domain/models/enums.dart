/// Mirrors backend StrEnum values across organizations, websites, and audits.
library;

enum OrganizationRole {
  owner('owner'),
  admin('admin'),
  member('member'),
  viewer('viewer');

  const OrganizationRole(this.value);
  final String value;

  static OrganizationRole fromValue(String? raw) {
    return OrganizationRole.values.firstWhere(
      (role) => role.value == raw,
      orElse: () => OrganizationRole.viewer,
    );
  }

  bool get canWriteProjects => this != OrganizationRole.viewer;
  bool get canWriteWebsites => this != OrganizationRole.viewer;
  bool get canRunAudits => this != OrganizationRole.viewer;
  bool get canTriageFindings => this != OrganizationRole.viewer;
  bool get canManageTeam =>
      this == OrganizationRole.owner || this == OrganizationRole.admin;
  bool get canManageApiKeys =>
      this == OrganizationRole.owner || this == OrganizationRole.admin;
}

enum AuthorizationStatus {
  pending('pending'),
  confirmed('confirmed'),
  revoked('revoked');

  const AuthorizationStatus(this.value);
  final String value;

  static AuthorizationStatus fromValue(String? raw) {
    return AuthorizationStatus.values.firstWhere(
      (status) => status.value == raw,
      orElse: () => AuthorizationStatus.pending,
    );
  }
}

enum VerificationMethod {
  attestation('attestation'),
  dnsTxt('dns_txt'),
  metaTag('meta_tag'),
  wellKnownFile('well_known_file');

  const VerificationMethod(this.value);
  final String value;

  static VerificationMethod? fromValue(String? raw) {
    if (raw == null) return null;
    for (final method in VerificationMethod.values) {
      if (method.value == raw) return method;
    }
    return null;
  }
}

enum AuditStatus {
  queued('queued'),
  running('running'),
  completed('completed'),
  partial('partial'),
  failed('failed'),
  cancelled('cancelled');

  const AuditStatus(this.value);
  final String value;

  bool get isActive => this == AuditStatus.queued || this == AuditStatus.running;

  static AuditStatus fromValue(String? raw) {
    return AuditStatus.values.firstWhere(
      (s) => s.value == raw,
      orElse: () => AuditStatus.queued,
    );
  }
}

enum CrawlJobStatus {
  queued('queued'),
  running('running'),
  completed('completed'),
  partial('partial'),
  failed('failed'),
  cancelled('cancelled');

  const CrawlJobStatus(this.value);
  final String value;

  static CrawlJobStatus fromValue(String? raw) {
    return CrawlJobStatus.values.firstWhere(
      (s) => s.value == raw,
      orElse: () => CrawlJobStatus.queued,
    );
  }
}

enum AuditPageStatus {
  pending('pending'),
  scanned('scanned'),
  skipped('skipped'),
  failed('failed');

  const AuditPageStatus(this.value);
  final String value;

  static AuditPageStatus fromValue(String? raw) {
    return AuditPageStatus.values.firstWhere(
      (s) => s.value == raw,
      orElse: () => AuditPageStatus.pending,
    );
  }
}

enum FindingCategory {
  automatedViolation('automated_violation'),
  needsReview('needs_review'),
  automatedPass('automated_pass'),
  notApplicable('not_applicable'),
  humanVerified('human_verified');

  const FindingCategory(this.value);
  final String value;

  static FindingCategory fromValue(String? raw) {
    return FindingCategory.values.firstWhere(
      (c) => c.value == raw,
      orElse: () => FindingCategory.automatedViolation,
    );
  }
}

enum FindingImpact {
  critical('critical'),
  serious('serious'),
  moderate('moderate'),
  minor('minor'),
  unknown('unknown');

  const FindingImpact(this.value);
  final String value;

  static FindingImpact fromValue(String? raw) {
    return FindingImpact.values.firstWhere(
      (i) => i.value == raw,
      orElse: () => FindingImpact.unknown,
    );
  }
}

enum FindingReviewStatus {
  open('open'),
  triaged('triaged'),
  inProgress('in_progress'),
  resolved('resolved'),
  wontFix('wont_fix'),
  falsePositive('false_positive'),
  verified('verified');

  const FindingReviewStatus(this.value);
  final String value;

  static FindingReviewStatus fromValue(String? raw) {
    return FindingReviewStatus.values.firstWhere(
      (s) => s.value == raw,
      orElse: () => FindingReviewStatus.open,
    );
  }
}
