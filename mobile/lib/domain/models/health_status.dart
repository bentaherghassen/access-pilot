class HealthStatus {
  const HealthStatus({
    required this.status,
    this.database,
    this.redis,
  });

  final String status;
  final String? database;
  final String? redis;

  bool get isHealthy => status == 'ok' || status == 'ready';

  factory HealthStatus.fromJson(Map<String, dynamic> json) {
    return HealthStatus(
      status: (json['status'] ?? 'unknown').toString(),
      database: json['database']?.toString(),
      redis: json['redis']?.toString(),
    );
  }
}
