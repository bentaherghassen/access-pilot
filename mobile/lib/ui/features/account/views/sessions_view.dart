import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../view_models/account_view_model.dart';

class SessionsView extends StatefulWidget {
  const SessionsView({super.key});

  @override
  State<SessionsView> createState() => _SessionsViewState();
}

class _SessionsViewState extends State<SessionsView> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<AccountViewModel>().loadSessions();
    });
  }

  @override
  Widget build(BuildContext context) {
    final vm = context.watch<AccountViewModel>();

    return Scaffold(
      appBar: AppBar(title: const Text('Active sessions')),
      body: vm.isLoading && vm.sessions.isEmpty
          ? const AppLoadingView(message: 'Loading sessions…')
          : vm.errorMessage != null
          ? AppErrorView(message: vm.errorMessage!, onRetry: vm.loadSessions)
          : vm.sessions.isEmpty
          ? const AppEmptyView(
              icon: Icons.devices_outlined,
              title: 'No active sessions',
              message: 'No refresh-token sessions were returned.',
            )
          : ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                for (final session in vm.sessions) ...[
                  AppCard(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          Icons.devices_rounded,
                          color: AppColors.accent,
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                session.userAgent?.isNotEmpty == true
                                    ? session.userAgent!
                                    : 'Unknown device',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'IP: ${session.ipAddress ?? '—'}',
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                              Text(
                                'Started ${Formatters.relativeTime(session.createdAt)} • Expires ${Formatters.date(session.expiresAt)}',
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Revoke session',
                          icon: const Icon(
                            Icons.delete_outline,
                            color: AppColors.danger,
                          ),
                          onPressed: () async {
                            final err = await vm.revokeSession(session.id);
                            if (err != null && context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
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
            ),
    );
  }
}
