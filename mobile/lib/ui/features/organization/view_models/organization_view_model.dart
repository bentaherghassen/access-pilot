import 'package:flutter/foundation.dart';

import '../../../../core/errors/api_error.dart';
import '../../../../data/repositories/organization_repository.dart';
import '../../../../domain/models/enums.dart';
import '../../../../domain/models/organization.dart';

class OrganizationViewModel extends ChangeNotifier {
  OrganizationViewModel(this._repository);

  final OrganizationRepository _repository;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  String? _errorMessage;
  String? get errorMessage => _errorMessage;

  List<Membership> _memberships = const [];
  List<Membership> get memberships => _memberships;

  List<Invitation> _invitations = const [];
  List<Invitation> get invitations => _invitations;

  Future<void> load(String orgId, {required bool canManageTeam}) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final membersPage = await _repository.listMemberships(
        orgId,
        page: 1,
        pageSize: 50,
      );
      _memberships = membersPage.items;

      if (canManageTeam) {
        final invitePage = await _repository.listInvitations(
          orgId,
          page: 1,
          pageSize: 50,
        );
        _invitations = invitePage.items;
      } else {
        _invitations = const [];
      }
    } on ApiError catch (err) {
      _errorMessage = err.displayMessage;
    } catch (_) {
      _errorMessage = 'Unable to load team members.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<String?> inviteMember(
    String orgId, {
    required String email,
    required OrganizationRole role,
    required bool canManageTeam,
  }) async {
    try {
      await _repository.createInvitation(orgId, email: email, role: role);
      await load(orgId, canManageTeam: canManageTeam);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<String?> revokeInvitation(
    String orgId,
    String invitationId, {
    required bool canManageTeam,
  }) async {
    try {
      await _repository.revokeInvitation(orgId, invitationId);
      await load(orgId, canManageTeam: canManageTeam);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<String?> updateRole(
    String orgId,
    String membershipId,
    OrganizationRole role, {
    required bool canManageTeam,
  }) async {
    try {
      await _repository.updateMembershipRole(orgId, membershipId, role);
      await load(orgId, canManageTeam: canManageTeam);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }

  Future<String?> removeMember(
    String orgId,
    String membershipId, {
    required bool canManageTeam,
  }) async {
    try {
      await _repository.removeMembership(orgId, membershipId);
      await load(orgId, canManageTeam: canManageTeam);
      return null;
    } on ApiError catch (err) {
      return err.displayMessage;
    }
  }
}
