import 'enums.dart';

class Organization {
  const Organization({
    required this.id,
    required this.name,
    required this.slug,
    required this.role,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String name;
  final String slug;
  final OrganizationRole role;
  final DateTime createdAt;
  final DateTime updatedAt;

  factory Organization.fromJson(Map<String, dynamic> json) {
    return Organization(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      slug: (json['slug'] ?? '').toString(),
      role: OrganizationRole.fromValue(json['role']?.toString()),
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}

class Membership {
  const Membership({
    required this.id,
    required this.organizationId,
    required this.userId,
    required this.userEmail,
    required this.userFullName,
    required this.role,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String organizationId;
  final String userId;
  final String userEmail;
  final String userFullName;
  final OrganizationRole role;
  final DateTime createdAt;
  final DateTime updatedAt;

  factory Membership.fromJson(Map<String, dynamic> json) {
    return Membership(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      userId: (json['user_id'] ?? '').toString(),
      userEmail: (json['user_email'] ?? '').toString(),
      userFullName: (json['user_full_name'] ?? '').toString(),
      role: OrganizationRole.fromValue(json['role']?.toString()),
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}

class Invitation {
  const Invitation({
    required this.id,
    required this.organizationId,
    required this.email,
    required this.role,
    required this.expiresAt,
    required this.createdAt,
    this.invitedByUserId,
    this.acceptedAt,
    this.revokedAt,
  });

  final String id;
  final String organizationId;
  final String email;
  final OrganizationRole role;
  final String? invitedByUserId;
  final DateTime expiresAt;
  final DateTime? acceptedAt;
  final DateTime? revokedAt;
  final DateTime createdAt;

  String get statusLabel {
    if (acceptedAt != null) return 'Accepted';
    if (revokedAt != null) return 'Revoked';
    if (expiresAt.isBefore(DateTime.now())) return 'Expired';
    return 'Pending';
  }

  factory Invitation.fromJson(Map<String, dynamic> json) {
    return Invitation(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      role: OrganizationRole.fromValue(json['role']?.toString()),
      invitedByUserId: json['invited_by_user_id']?.toString(),
      expiresAt:
          DateTime.tryParse((json['expires_at'] ?? '').toString()) ??
          DateTime.now(),
      acceptedAt: json['accepted_at'] != null
          ? DateTime.tryParse(json['accepted_at'].toString())
          : null,
      revokedAt: json['revoked_at'] != null
          ? DateTime.tryParse(json['revoked_at'].toString())
          : null,
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}
