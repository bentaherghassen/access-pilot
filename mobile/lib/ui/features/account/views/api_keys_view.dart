import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_text_field.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../domain/models/api_key.dart';
import '../view_models/account_view_model.dart';

class ApiKeysView extends StatefulWidget {
  const ApiKeysView({super.key});

  @override
  State<ApiKeysView> createState() => _ApiKeysViewState();
}

class _ApiKeysViewState extends State<ApiKeysView> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<AccountViewModel>().loadApiKeys();
    });
  }

  Future<void> _showCreateKeySheet() async {
    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final selectedScopes = <String>{'audits:read', 'findings:read'};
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
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Create API key',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      if (error != null) ...[
                        AppErrorBanner(message: error!),
                        const SizedBox(height: AppSpacing.sm),
                      ],
                      AppTextField(
                        label: 'Key name',
                        controller: nameCtrl,
                        hintText: 'CI Pipeline',
                        validator: (v) => Validators.requiredText(
                          v,
                          label: 'Key name',
                          minLength: 2,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      Text(
                        'Scopes',
                        style: Theme.of(context).textTheme.labelLarge,
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          for (final scope in allowedApiKeyScopes)
                            FilterChip(
                              label: Text(scope),
                              selected: selectedScopes.contains(scope),
                              onSelected: (selected) {
                                setModalState(() {
                                  if (selected) {
                                    selectedScopes.add(scope);
                                  } else {
                                    selectedScopes.remove(scope);
                                  }
                                });
                              },
                            ),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppButton(
                        label: 'Generate API key',
                        expand: true,
                        onPressed: () async {
                          if (!formKey.currentState!.validate()) return;
                          if (selectedScopes.isEmpty) {
                            setModalState(
                              () => error = 'Select at least one scope.',
                            );
                            return;
                          }
                          final (created, err) = await context
                              .read<AccountViewModel>()
                              .createApiKey(
                                name: nameCtrl.text.trim(),
                                scopes: selectedScopes.toList(),
                              );
                          if (!sheetCtx.mounted) return;
                          if (err != null) {
                            setModalState(() => error = err);
                          } else if (created != null) {
                            Navigator.of(sheetCtx).pop();
                            _showPlaintextKeyDialog(created);
                          }
                        },
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _showPlaintextKeyDialog(ApiKeyCreated created) async {
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Copy your API key'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'This secret is shown only once. Store it securely in your secret manager.',
            ),
            const SizedBox(height: AppSpacing.sm),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AppSpacing.sm),
              decoration: BoxDecoration(
                color: AppColors.surfaceSubtle,
                borderRadius: BorderRadius.circular(AppSpacing.radiusSm),
              ),
              child: SelectableText(
                created.plaintextKey,
                style: AppTheme.mono(fontSize: 12),
              ),
            ),
          ],
        ),
        actions: [
          TextButton.icon(
            onPressed: () {
              Clipboard.setData(ClipboardData(text: created.plaintextKey));
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('API key copied.')),
              );
            },
            icon: const Icon(Icons.copy_rounded, size: 18),
            label: const Text('Copy'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogCtx).pop(),
            child: const Text('Done'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final vm = context.watch<AccountViewModel>();

    return Scaffold(
      appBar: AppBar(title: const Text('API keys')),
      body: vm.isLoading && vm.apiKeys.isEmpty
          ? const AppLoadingView(message: 'Loading API keys…')
          : vm.errorMessage != null
          ? AppErrorView(message: vm.errorMessage!, onRetry: vm.loadApiKeys)
          : vm.apiKeys.isEmpty
          ? AppEmptyView(
              icon: Icons.vpn_key_outlined,
              title: 'No API keys yet',
              message: 'Generate a scoped key for CI/CD integrations.',
              actionLabel: 'Create API key',
              onAction: _showCreateKeySheet,
            )
          : ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                for (final key in vm.apiKeys) ...[
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                key.name,
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                            ),
                            AppBadge(
                              label: key.statusLabel,
                              tone: key.statusLabel == 'Active'
                                  ? AppBadgeTone.success
                                  : AppBadgeTone.danger,
                            ),
                            if (!key.isRevoked)
                              IconButton(
                                tooltip: 'Revoke API key',
                                icon: const Icon(
                                  Icons.delete_outline,
                                  color: AppColors.danger,
                                ),
                                onPressed: () async {
                                  final err = await vm.revokeApiKey(key.id);
                                  if (err != null && context.mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text(err)),
                                    );
                                  }
                                },
                              ),
                          ],
                        ),
                        Text(
                          '${key.keyPrefix}••••••••',
                          style: AppTheme.mono(
                            fontSize: 12,
                            color: AppColors.inkMuted,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: [
                            for (final scope in key.scopes)
                              AppBadge(
                                label: scope,
                                tone: AppBadgeTone.neutral,
                              ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Created ${Formatters.date(key.createdAt)}',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                ],
              ],
            ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showCreateKeySheet,
        backgroundColor: AppColors.accent,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_rounded),
        label: const Text('New key'),
      ),
    );
  }
}
