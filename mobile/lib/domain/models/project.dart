class Project {
  const Project({
    required this.id,
    required this.organizationId,
    required this.name,
    required this.slug,
    required this.isArchived,
    required this.createdAt,
    required this.updatedAt,
    this.description,
  });

  final String id;
  final String organizationId;
  final String name;
  final String slug;
  final String? description;
  final bool isArchived;
  final DateTime createdAt;
  final DateTime updatedAt;

  factory Project.fromJson(Map<String, dynamic> json) {
    return Project(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organization_id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      slug: (json['slug'] ?? '').toString(),
      description: json['description']?.toString(),
      isArchived: json['is_archived'] as bool? ?? false,
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      updatedAt:
          DateTime.tryParse((json['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }
}
