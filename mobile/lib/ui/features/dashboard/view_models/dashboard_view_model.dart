import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_error.dart';
import '../../../../data/repositories/audit_repository.dart';
import '../../../../data/repositories/finding_repository.dart';
import '../../../../data/repositories/project_repository.dart';
import '../../../../data/repositories/website_repository.dart';
import '../../../../domain/models/audit.dart';
import '../../../../domain/models/finding.dart';

class DashboardViewModel extends ChangeNotifier {
  DashboardViewModel({
    required this._projectRepository,
    required this._websiteRepository,
    required this._auditRepository,
    required this._findingRepository,
  });

  final ProjectRepository _projectRepository;
  final WebsiteRepository _websiteRepository;
  final AuditRepository _auditRepository;
  final FindingRepository _findingRepository;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  int projectCount = 0;
  int websiteCount = 0;
  int auditCount = 0;
  int findingCount = 0;

  List<Audit> recentAudits = const [];
  List<Finding> recentFindings = const [];

  Future<void> load() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final results = await Future.wait([
        _projectRepository.list(page: 1, pageSize: 1),
        _websiteRepository.list(page: 1, pageSize: 1),
        _auditRepository.list(page: 1, pageSize: 5),
        _findingRepository.list(page: 1, pageSize: 5),
      ]);

      projectCount = results[0].total;
      websiteCount = results[1].total;
      auditCount = results[2].total;
      findingCount = results[3].total;
      recentAudits = results[2].items.cast<Audit>();
      recentFindings = results[3].items.cast<Finding>();
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } catch (_) {
      _errorMessage = 'Unable to load dashboard summary.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
}
