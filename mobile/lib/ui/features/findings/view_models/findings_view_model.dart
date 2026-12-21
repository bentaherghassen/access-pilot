import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_error.dart';
import '../../../../data/repositories/finding_repository.dart';
import '../../../../domain/models/enums.dart';
import '../../../../domain/models/finding.dart';

class FindingsViewModel extends ChangeNotifier {
  FindingsViewModel(this._repository);

  final FindingRepository _repository;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  List<Finding> _findings = const [];
  List<Finding> get findings => _findings;

  FindingImpact? _impactFilter;
  FindingImpact? get impactFilter => _impactFilter;

  FindingReviewStatus? _statusFilter;
  FindingReviewStatus? get statusFilter => _statusFilter;

  String? _auditFilterId;
  String? get auditFilterId => _auditFilterId;

  int _page = 1;
  int get page => _page;
  int _totalPages = 0;
  int get totalPages => _totalPages;
  int _total = 0;
  int get total => _total;

  Future<void> load({
    int page = 1,
    FindingImpact? impact,
    FindingReviewStatus? reviewStatus,
    String? auditId,
    bool resetFilters = false,
  }) async {
    _page = page;
    if (resetFilters) {
      _impactFilter = null;
      _statusFilter = null;
      _auditFilterId = null;
    } else {
      if (impact != null) _impactFilter = impact;
      if (reviewStatus != null) _statusFilter = reviewStatus;
      if (auditId != null) _auditFilterId = auditId;
    }

    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await _repository.list(
        auditId: _auditFilterId,
        impact: _impactFilter,
        reviewStatus: _statusFilter,
        page: _page,
        pageSize: 20,
      );
      _findings = result.items;
      _total = result.total;
      _totalPages = result.totalPages;
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } catch (_) {
      _errorMessage = 'Unable to load findings.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> setImpactFilter(FindingImpact? impact) {
    _impactFilter = impact;
    return load(page: 1);
  }

  Future<void> setStatusFilter(FindingReviewStatus? status) {
    _statusFilter = status;
    return load(page: 1);
  }

  Future<Finding> fetchDetail(String findingId) => _repository.get(findingId);

  Future<(Finding?, String?)> updateStatus(
    String findingId,
    FindingReviewStatus status,
  ) async {
    try {
      final updated = await _repository.update(
        findingId,
        reviewStatus: status,
      );
      _findings = _findings
          .map((item) => item.id == updated.id ? updated : item)
          .toList(growable: false);
      notifyListeners();
      return (updated, null);
    } on ApiError catch (err) {
      return (null, err.displayMessage);
    }
  }
}
