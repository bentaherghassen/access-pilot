import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_error.dart';
import '../../../../data/repositories/project_repository.dart';
import '../../../../data/repositories/website_repository.dart';
import '../../../../domain/models/enums.dart';
import '../../../../domain/models/project.dart';
import '../../../../domain/models/website.dart';

class WebsitesViewModel extends ChangeNotifier {
  WebsitesViewModel({
    required this._websiteRepository,
    required this._projectRepository,
  });

  final WebsiteRepository _websiteRepository;
  final ProjectRepository _projectRepository;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  bool _isSubmitting = false;
  bool get isSubmitting => _isSubmitting;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  List<Website> _websites = const [];
  List<Website> get websites => _websites;

  List<Project> _projects = const [];
  List<Project> get projects => _projects;

  String? _selectedProjectId;
  String? get selectedProjectId => _selectedProjectId;

  int _page = 1;
  int get page => _page;
  int _totalPages = 0;
  int get totalPages => _totalPages;
  int _total = 0;
  int get total => _total;

  Future<void> load({int page = 1, String? projectId}) async {
    _page = page;
    _selectedProjectId = projectId;
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final results = await Future.wait([
        _websiteRepository.list(
          projectId: _selectedProjectId,
          page: _page,
          pageSize: 20,
        ),
        _projectRepository.list(page: 1, pageSize: 100),
      ]);

      final websitePage = results[0];
      _websites = websitePage.items.cast<Website>();
      _total = websitePage.total;
      _totalPages = websitePage.totalPages;
      _projects = results[1].items.cast<Project>();
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } catch (_) {
      _errorMessage = 'Unable to load websites.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<String?> create({
    required String projectId,
    required String name,
    required String baseUrl,
    required int maxPages,
    required int maxDepth,
  }) async {
    _isSubmitting = true;
    notifyListeners();

    try {
      await _websiteRepository.create(
        projectId: projectId,
        name: name,
        baseUrl: baseUrl,
        crawlPolicy: CrawlPolicy(maxPages: maxPages, maxDepth: maxDepth),
      );
      await load(page: 1, projectId: _selectedProjectId);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  Future<Website?> fetchDetail(String websiteId) =>
      _websiteRepository.get(websiteId);

  Future<String?> confirmAuthorization(
    String websiteId, {
    VerificationMethod method = VerificationMethod.attestation,
    String? note,
  }) async {
    try {
      await _websiteRepository.confirmAuthorization(
        websiteId,
        confirmedAuthorized: true,
        method: method,
        note: note,
      );
      await load(page: _page, projectId: _selectedProjectId);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<String?> revokeAuthorization(String websiteId) async {
    try {
      await _websiteRepository.revokeAuthorization(websiteId);
      await load(page: _page, projectId: _selectedProjectId);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<(TargetValidationResult?, String?)> validateTarget(
    String websiteId,
    String url,
  ) async {
    try {
      final result = await _websiteRepository.validateTarget(websiteId, url);
      return (result, null);
    } on ApiError catch (err) {
      return (null, err.displayMessage);
    }
  }

  Future<String?> delete(String websiteId) async {
    try {
      await _websiteRepository.delete(websiteId);
      await load(page: _page, projectId: _selectedProjectId);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }
}
