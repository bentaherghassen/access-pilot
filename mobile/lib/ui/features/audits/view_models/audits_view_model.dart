import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../../../core/config/app_env.dart';
import '../../../../core/errors/api_error.dart';
import '../../../../data/repositories/audit_repository.dart';
import '../../../../data/repositories/website_repository.dart';
import '../../../../domain/models/audit.dart';
import '../../../../domain/models/enums.dart';
import '../../../../domain/models/website.dart';

class AuditsViewModel extends ChangeNotifier {
  AuditsViewModel({
    required this._auditRepository,
    required this._websiteRepository,
  });

  final AuditRepository _auditRepository;
  final WebsiteRepository _websiteRepository;

  Timer? _pollTimer;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  bool _isStarting = false;
  bool get isStarting => _isStarting;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  List<Audit> _audits = const [];
  List<Audit> get audits => _audits;

  List<Website> _authorizedWebsites = const [];
  List<Website> get authorizedWebsites => _authorizedWebsites;

  AuditStatus? _statusFilter;
  AuditStatus? get statusFilter => _statusFilter;

  int _page = 1;
  int get page => _page;
  int _totalPages = 0;
  int get totalPages => _totalPages;
  int _total = 0;
  int get total => _total;

  Future<void> load({int page = 1, AuditStatus? status}) async {
    _page = page;
    _statusFilter = status;
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final results = await Future.wait([
        _auditRepository.list(status: _statusFilter, page: _page, pageSize: 20),
        _websiteRepository.list(page: 1, pageSize: 100),
      ]);

      final auditPage = results[0];
      _audits = auditPage.items.cast<Audit>();
      _total = auditPage.total;
      _totalPages = auditPage.totalPages;

      final allWebsites = results[1].items.cast<Website>();
      _authorizedWebsites = allWebsites
          .where((w) => w.isAuthorized)
          .toList(growable: false);

      _schedulePollingIfNeeded();
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } catch (_) {
      _errorMessage = 'Unable to load audits.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<(Audit?, String?)> startAudit({
    required String websiteId,
    String wcagVersion = 'WCAG 2.2 AA',
  }) async {
    _isStarting = true;
    notifyListeners();

    try {
      final created = await _auditRepository.start(
        websiteId: websiteId,
        wcagVersion: wcagVersion,
      );
      await load(page: 1, status: _statusFilter);
      return (created, null);
    } on ApiError catch (err) {
      return (null, err.displayMessage);
    } finally {
      _isStarting = false;
      notifyListeners();
    }
  }

  Future<String?> cancelAudit(String auditId) async {
    try {
      await _auditRepository.cancel(auditId);
      await load(page: _page, status: _statusFilter);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<Audit> fetchAudit(String auditId) => _auditRepository.get(auditId);

  Future<List<AuditPage>> fetchAuditPages(String auditId) async {
    final result = await _auditRepository.listPages(auditId, pageSize: 50);
    return result.items;
  }

  void _schedulePollingIfNeeded() {
    _pollTimer?.cancel();
    final hasActive = _audits.any((a) => a.isActive);
    if (!hasActive) return;

    _pollTimer = Timer(AppEnv.instance.auditPollInterval, () async {
      try {
        final refreshed = await _auditRepository.list(
          status: _statusFilter,
          page: _page,
          pageSize: 20,
        );
        _audits = refreshed.items;
        _total = refreshed.total;
        _totalPages = refreshed.totalPages;
        notifyListeners();
        _schedulePollingIfNeeded();
      } catch (_) {
        // Silently ignore transient polling failures.
      }
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }
}
