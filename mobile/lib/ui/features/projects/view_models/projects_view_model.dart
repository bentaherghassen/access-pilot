import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_error.dart';
import '../../../../data/repositories/project_repository.dart';
import '../../../../domain/models/project.dart';

class ProjectsViewModel extends ChangeNotifier {
  ProjectsViewModel(this._repository);

  final ProjectRepository _repository;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  bool _isSubmitting = false;
  bool get isSubmitting => _isSubmitting;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  List<Project> _projects = const [];
  List<Project> get projects => _projects;

  int _page = 1;
  int get page => _page;
  int _totalPages = 0;
  int get totalPages => _totalPages;
  int _total = 0;
  int get total => _total;

  bool _includeArchived = false;
  bool get includeArchived => _includeArchived;

  Future<void> load({int page = 1, bool? includeArchived}) async {
    _page = page;
    if (includeArchived != null) {
      _includeArchived = includeArchived;
    }
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await _repository.list(
        page: _page,
        pageSize: 20,
        includeArchived: _includeArchived,
      );
      _projects = result.items;
      _total = result.total;
      _totalPages = result.totalPages;
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } catch (_) {
      _errorMessage = 'Unable to load projects.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<String?> create({
    required String name,
    String? slug,
    String? description,
  }) async {
    _isSubmitting = true;
    notifyListeners();
    try {
      await _repository.create(
        name: name,
        slug: slug,
        description: description,
      );
      await load(page: 1);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  Future<String?> toggleArchive(Project project) async {
    try {
      await _repository.update(project.id, isArchived: !project.isArchived);
      await load(page: _page);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<String?> delete(String projectId) async {
    try {
      await _repository.delete(projectId);
      await load(page: _page);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }
}
