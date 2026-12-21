import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../../core/config/app_env.dart';
import '../../../../core/router/route_paths.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_text_field.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/account_view_model.dart';

class AccountView extends StatefulWidget {
  const AccountView({super.key});

  @override
  State<AccountView> createState() => _AccountViewState();
}

class _AccountViewState extends State<AccountView> {
  final _nameCtrl = TextEditingController();
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _nameCtrl.text = context.read<AuthViewModel>().user?.fullName ?? '';
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveProfile() async {
    final errMsg = Validators.requiredText(_nameCtrl.text, label: 'Full name');
    if (errMsg != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(errMsg)),
      );
      return;
    }

    setState(() => _saving = true);
    final (updated, err) = await context
        .read<AccountViewModel>()
        .updateProfile(_nameCtrl.text.trim());
    if (!mounted) return;
    setState(() => _saving = false);

    if (err != null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
    } else if (updated != null) {
      context.read<AuthViewModel>().updateUser(updated);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile updated.')),
      );
    }
  }

  Future<void> _showCreateOrgDialog() async {
    final nameCtrl = TextEditingController();
    final created = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Create organization'),
        content: AppTextField(
          label: 'Organization name',
          controller: nameCtrl,
          hintText: 'Acme Accessibility',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: const Text('Create'),
          ),
        ],
      ),
    );
    if (created == true && nameCtrl.text.trim().length >= 2 && mounted) {
      await context.read<AuthViewModel>().createOrganization(
        name: nameCtrl.text.trim(),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthViewModel>();
    final user = auth.user;
    final canManageKeys = auth.activeRole.canManageApiKeys;

    return Scaffold(
      appBar: AppBar(title: const Text('Account & settings')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          if (user != null)
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      CircleAvatar(
                        radius: 24,
                        backgroundColor: AppColors.accentSoft,
                        child: Text(
                          user.initials,
                          style: const TextStyle(
                            color: AppColors.accentStrong,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user.fullName,
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                            Text(
                              user.email,
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                      AppBadge(
                        label: user.isEmailVerified ? 'Verified' : 'Unverified',
                        tone: user.isEmailVerified
                            ? AppBadgeTone.success
                            : AppBadgeTone.warning,
                      ),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.md),
                  AppTextField(label: 'Full name', controller: _nameCtrl),
                  const SizedBox(height: AppSpacing.sm),
                  AppButton(
                    label: 'Save profile',
                    isLoading: _saving,
                    onPressed: _saveProfile,
                  ),
                  if (!user.isEmailVerified) ...[
                    const SizedBox(height: AppSpacing.xs),
                    TextButton(
                      onPressed: () async {
                        final (msg, err) = await context
                            .read<AccountViewModel>()
                            .resendVerification();
                        if (!context.mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(msg ?? err ?? 'Done'),
                          ),
                        );
                      },
                      child: const Text('Resend verification email'),
                    ),
                  ],
                ],
              ),
            ),
          const SizedBox(height: AppSpacing.md),
          AppCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.devices_outlined),
                  title: const Text('Active sessions'),
                  subtitle: const Text('Inspect and revoke signed-in devices'),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: () => context.push(RoutePaths.sessions),
                ),
                const Divider(height: 1),
                if (canManageKeys) ...[
                  ListTile(
                    leading: const Icon(Icons.vpn_key_outlined),
                    title: const Text('API keys'),
                    subtitle: const Text('Manage scoped integration tokens'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push(RoutePaths.apiKeys),
                  ),
                  const Divider(height: 1),
                ],
                ListTile(
                  leading: const Icon(Icons.add_business_outlined),
                  title: const Text('Create organization'),
                  subtitle: Text(
                    'Current role: ${Formatters.humanize(auth.activeRole.value)}',
                  ),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: _showCreateOrgDialog,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Environment',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 4),
                Text(
                  'Env: ${AppEnv.instance.appEnv} • API: ${AppEnv.instance.apiUrl}',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          AppButton(
            label: 'Sign out',
            variant: AppButtonVariant.danger,
            icon: Icons.logout_rounded,
            expand: true,
            isLoading: auth.isBusy,
            onPressed: () => auth.logout(),
          ),
        ],
      ),
    );
  }
}
