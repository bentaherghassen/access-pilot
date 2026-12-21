/// Supported API key scopes mirroring `ALLOWED_API_KEY_SCOPES`.
const List<String> allowedApiKeyScopes = [
  'projects:read',
  'projects:write',
  'websites:read',
  'websites:write',
  'audits:read',
  'audits:write',
  'findings:read',
  'findings:write',
  'reports:export',
];

class ApiKey {
  const ApiKey({
    required this.id,
    required this.organizationId,
    required this.name,
    required this.keyPrefix,
    required this.scopes,
    required this.createdAt,
    required this.updatedAt,
    this.createdByUserId,
    this.lastUsedAt,
    this.expiresAt,
    this.revokedAt,
  });

  final String id;
  final String organizationId;
  final String? createdByUserId;
  final String name;
  final String keyPrefix;
  final List<String> scopes;
  final DateTime? lastUsedAt;
  final DateTime? expiresAt;
  final DateTime? revokedAt;
  final DateTime createdAt;
  final DateTime updatedAt;

  bool get isRevoked => revokedAt != null;
  bool get isExpired =>
      expiresAt != null && expiresAt!.isBefore(DateTime.now());
  String get statusLabel {
    if (isRevoked) return 'Revoked';
    if (isExpired) return 'Expired';
    return 'Active';
  }

  factory ApiKey.fromJson(Map<String, dynamic> json) {
    final rawScopes = json['scopes'] as List<dynamic>? ?? const [];
    return ApiKey(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      createdByUserId: json['created_by_user_id']?.toString(),
      name: (json['name'] ?? '').toString(),
      keyPrefix: (json['key_prefix'] ?? '').toString(),
      scopes: rawScopes.map((e) => e.toString()).toList(),
      lastUsedAt: json['last_used_at'] != null
          ? DateTime.tryParse(json['last_used_at'].toString())
          : null,
      expiresAt: json['expires_at'] != null
          ? DateTime.tryParse(json['expires_at'].toString())
          : null,
      revokedAt: json['revoked_at'] != null
          ? DateTime.tryParse(json['revoked_at'].toString())
          : null,
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}

class ApiKeyCreated extends ApiKey {
  const ApiKeyCreated({
    required super.id,
    required super.organizationId,
    required super.name,
    required super.keyPrefix,
    required super.scopes,
    required super.createdAt,
    required super.updatedAt,
    required this.plaintextKey,
    super.createdByUserId,
    super.lastUsedAt,
    super.expiresAt,
    super.revokedAt,
  });

  /// Returned only once at creation time.
  final String plaintextKey;

  factory ApiKeyCreated.fromJson(Map<String, dynamic> json) {
    final base = ApiKey.fromJson(json);
    return ApiKeyCreated(
      id: base.id,
      organizationId: base.organizationId,
      createdByUserId: base.createdByUserId,
      name: base.name,
      keyPrefix: base.keyPrefix,
      scopes: base.scopes,
      lastUsedAt: base.lastUsedAt,
      expiresAt: base.expiresAt,
      revokedAt: base.revokedAt,
      createdAt: base.createdAt,
      updatedAt: base.updatedAt,
      plaintextKey: (json['plaintext_key'] ?? '').toString(),
    );
  }
}
