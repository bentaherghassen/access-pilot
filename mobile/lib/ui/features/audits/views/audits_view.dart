import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../../core/router/route_paths.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../core/widgets/pagination_footer.dart';
import '../../../../domain/models/enums.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/audits_view_model.dart';

class AuditsView extends StatefulWidget {
  const AuditsView({super.key});

  @override
  State<AuditsView> createState() => _AuditsViewState();
}

class _AuditsViewState extends State<AuditsView> {
  String? _loadedOrgId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final orgId = context.watch<AuthViewModel>().activeOrganization?.id;
    if (orgId != null && orgId != _loadedOrgId) {
      _loadedOrgId = orgId;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.read<AuditsViewModel>().load();
      });
    }
  }

  Future<void> _showStartAuditSheet() async {
    final vm = context.read<AuditsViewModel>();
    if (vm.authorizedWebsites.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'No authorized websites yet. Confirm authorization on a website first.',
          ),
        ),
      );
      return;
    }

    String selectedWebsiteId = vm.authorizedWebsites.first.id;
    String wcagVersion = 'WCAG 2.2 AA';
    String? error;

    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.md,
                  0,
                  AppSpacing.md,
                  AppSpacing.md,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Start accessibility audit',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: AppSpacing.md),
                    if (error != null) ...[
                      AppErrorBanner(message: error!),
                      const SizedBox(height: AppSpacing.sm),
                    ],
                    DropdownButtonFormField<String>(
                      initialValue: selectedWebsiteId,
                      decoration: const InputDecoration(
                        labelText: 'Authorized website',
                      ),
                      items: [
                        for (final site in vm.authorizedWebsites)
                          DropdownMenuItem(
                            value: site.id,
                            child: Text(site.name),
                          ),
                      ],
                      onChanged: (v) {
                        if (v != null) {
                          setModalState(() => selectedWebsiteId = v);
                        }
                      },
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    DropdownButtonFormField<String>(
                      initialValue: wcagVersion,
                      decoration: const InputDecoration(labelText: 'Standard'),
                      items: const [
                        DropdownMenuItem(
                          value: 'WCAG 2.2 AA',
                          child: Text('WCAG 2.2 AA'),
                        ),
                        DropdownMenuItem(
                          value: 'WCAG 2.1 AA',
                          child: Text('WCAG 2.1 AA'),
                        ),
                      ],
                      onChanged: (v) {
                        if (v != null) setModalState(() => wcagVersion = v);
                      },
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AppButton(
                      label: 'Queue audit',
                      icon: Icons.play_arrow_rounded,
                      expand: true,
                      onPressed: () async {
                        final (audit, err) = await vm.startAudit(
                          websiteId: selectedWebsiteId,
                          wcagVersion: wcagVersion,
                        );
                        if (!sheetCtx.mounted) return;
                        if (err != null) {
                          setModalState(() => error = err);
                        } else {
                          Navigator.of(sheetCtx).pop();
                          if (audit != null && mounted) {
                            context.push(RoutePaths.auditDetail(audit.id));
                          }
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
    final vm = context.watch<AuditsViewModel>();
    final canRun = context.watch<AuthViewModel>().activeRole.canRunAudits;

    return Scaffold(
      body: RefreshIndicator(
        color: AppColors.accent,
        onRefresh: () => vm.load(page: vm.page, status: vm.statusFilter),
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.md),
          children: [
            Text('Audits', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: AppSpacing.xs),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  ChoiceChip(
                    label: const Text('All'),
                    selected: vm.statusFilter == null,
                    onSelected: (_) => vm.load(page: 1, status: null),
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  for (final status in AuditStatus.values) ...[
                    ChoiceChip(
                      label: Text(Formatters.humanize(status.value)),
                      selected: vm.statusFilter == status,
                      onSelected: (_) => vm.load(page: 1, status: status),
                    ),
                    const SizedBox(width: AppSpacing.xs),
                  ],
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            if (vm.isLoading && vm.audits.isEmpty)
              const AppLoadingView(message: 'Loading audits…')
            else if (vm.errorMessage != null)
              AppErrorView(message: vm.errorMessage!, onRetry: vm.load)
            else if (vm.audits.isEmpty)
              AppEmptyView(
                icon: Icons.radar_outlined,
                title: 'No audits found',
                message: 'Run an accessibility audit on any authorized website.',
                actionLabel: canRun ? 'Start audit' : null,
                onAction: canRun ? _showStartAuditSheet : null,
              )
            else ...[
              for (final audit in vm.audits) ...[
                AppCard(
                  onTap: () => context.push(RoutePaths.auditDetail(audit.id)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              audit.wcagVersion,
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                          ),
                          AppBadge.auditStatus(audit.status),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${audit.engineName} • ${audit.totalPagesScanned} pages • ${audit.totalFindings} findings',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          AppBadge(
                            label: 'Critical: ${audit.criticalCount}',
                            tone: audit.criticalCount > 0
                                ? AppBadgeTone.critical
                                : AppBadgeTone.neutral,
                          ),
                          AppBadge(
                            label: 'Serious: ${audit.seriousCount}',
                            tone: audit.seriousCount > 0
                                ? AppBadgeTone.serious
                                : AppBadgeTone.neutral,
                          ),
                          AppBadge(
                            label: 'Moderate: ${audit.moderateCount}',
                            tone: AppBadgeTone.neutral,
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Created ${Formatters.relativeTime(audit.createdAt)}',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
              ],
              PaginationFooter(
                page: vm.page,
                totalPages: vm.totalPages,
                totalItems: vm.total,
                isLoading: vm.isLoading,
                onPageChanged: (p) => vm.load(page: p, status: vm.statusFilter),
              ),
            ],
          ],
        ),
      ),
      floatingActionButton: canRun
          ? FloatingActionButton.extended(
              onPressed: _showStartAuditSheet,
              backgroundColor: AppColors.accent,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.play_arrow_rounded),
              label: const Text('Start audit'),
            )
          : null,
    );
  }
}
