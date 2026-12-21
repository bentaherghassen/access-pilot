import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_text_field.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../domain/models/enums.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/organization_view_model.dart';

class TeamView extends StatefulWidget {
  const TeamView({super.key});

  @override
  State<TeamView> createState() => _TeamViewState();
}

class _TeamViewState extends State<TeamView> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final auth = context.read<AuthViewModel>();
    final org = auth.activeOrganization;
    if (org == null) return;
    await context.read<OrganizationViewModel>().load(
      org.id,
      canManageTeam: org.role.canManageTeam,
    );
  }

  Future<void> _showInviteSheet() async {
    final auth = context.read<AuthViewModel>();
    final org = auth.activeOrganization;
    if (org == null) return;

    final formKey = GlobalKey<FormState>();
    final emailCtrl = TextEditingController();
    OrganizationRole role = OrganizationRole.member;
    String? error;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Padding(
              padding: EdgeInsets.fromLTRB(
                AppSpacing.md,
                0,
                AppSpacing.md,
                MediaQuery.of(context).viewInsets.bottom + AppSpacing.md,
              ),
              child: Form(
                key: formKey,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Invite team member',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: AppSpacing.md),
                    if (error != null) ...[
                      AppErrorBanner(message: error!),
                      const SizedBox(height: AppSpacing.sm),
                    ],
                    AppTextField(
                      label: 'Email address',
                      controller: emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      validator: Validators.email,
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    DropdownButtonFormField<OrganizationRole>(
                      initialValue: role,
                      decoration: const InputDecoration(labelText: 'Role'),
                      items: [
                        for (final r in const [
                          OrganizationRole.admin,
                          OrganizationRole.member,
                          OrganizationRole.viewer,
                        ])
                          DropdownMenuItem(
                            value: r,
                            child: Text(Formatters.humanize(r.value)),
                          ),
                      ],
                      onChanged: (next) {
                        if (next != null) setModalState(() => role = next);
                      },
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AppButton(
                      label: 'Send invitation',
                      expand: true,
                      onPressed: () async {
                        if (!formKey.currentState!.validate()) return;
                        final err = await context
                            .read<OrganizationViewModel>()
                            .inviteMember(
                              org.id,
                              email: emailCtrl.text.trim(),
                              role: role,
                              canManageTeam: org.role.canManageTeam,
                            );
                        if (!sheetCtx.mounted) return;
                        if (err != null) {
                          setModalState(() => error = err);
                        } else {
                          Navigator.of(sheetCtx).pop();
                        }
                      },
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthViewModel>();
    final org = auth.activeOrganization;
    final canManage = org?.role.canManageTeam ?? false;
    final vm = context.watch<OrganizationViewModel>();

    return Scaffold(
      appBar: AppBar(title: Text(org?.name ?? 'Team')),
      body: vm.isLoading && vm.memberships.isEmpty
          ? const AppLoadingView(message: 'Loading team…')
          : vm.errorMessage != null
          ? AppErrorView(message: vm.errorMessage!, onRetry: _load)
          : RefreshIndicator(
              color: AppColors.accent,
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(AppSpacing.md),
                children: [
                  Text(
                    'Members (${vm.memberships.length})',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  for (final member in vm.memberships) ...[
                    AppCard(
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  member.userFullName,
                                  style: Theme.of(context).textTheme.titleMedium,
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  member.userEmail,
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              ],
                            ),
                          ),
                          AppBadge(
                            label: Formatters.humanize(member.role.value),
                            tone: member.role == OrganizationRole.owner
                                ? AppBadgeTone.accent
                                : AppBadgeTone.neutral,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                  ],
                  if (canManage) ...[
                    const SizedBox(height: AppSpacing.md),
                    Text(
                      'Invitations (${vm.invitations.length})',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    if (vm.invitations.isEmpty)
                      const AppCard(child: Text('No pending invitations.'))
                    else
                      for (final invite in vm.invitations) ...[
                        AppCard(
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      invite.email,
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleMedium,
                                    ),
                                    Text(
                                      '${Formatters.humanize(invite.role.value)} • ${invite.statusLabel}',
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodySmall,
                                    ),
                                  ],
                                ),
                              ),
                              if (invite.statusLabel == 'Pending' && org != null)
                                IconButton(
                                  tooltip: 'Revoke invitation',
                                  icon: const Icon(
                                    Icons.delete_outline,
                                    color: AppColors.danger,
                                  ),
                                  onPressed: () async {
                                    final err = await vm.revokeInvitation(
                                      org.id,
                                      invite.id,
                                      canManageTeam: canManage,
                                    );
                                    if (err != null && context.mounted) {
                                      ScaffoldMessenger.of(
                                        context,
                                      ).showSnackBar(
                                        SnackBar(content: Text(err)),
                                      );
                                    }
                                  },
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(height: AppSpacing.xs),
                      ],
                  ],
                ],
              ),
            ),
      floatingActionButton: canManage
          ? FloatingActionButton.extended(
              onPressed: _showInviteSheet,
              backgroundColor: AppColors.accent,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.person_add_outlined),
              label: const Text('Invite'),
            )
          : null,
    );
  }
}
