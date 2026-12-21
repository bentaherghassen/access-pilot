import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../../core/router/route_paths.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../core/widgets/pagination_footer.dart';
import '../../../../domain/models/enums.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/findings_view_model.dart';

class FindingsView extends StatefulWidget {
  const FindingsView({super.key});

  @override
  State<FindingsView> createState() => _FindingsViewState();
}

class _FindingsViewState extends State<FindingsView> {
  String? _loadedOrgId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final orgId = context.watch<AuthViewModel>().activeOrganization?.id;
    if (orgId != null && orgId != _loadedOrgId) {
      _loadedOrgId = orgId;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.read<FindingsViewModel>().load();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final vm = context.watch<FindingsViewModel>();

    return RefreshIndicator(
      color: AppColors.accent,
      onRefresh: () => vm.load(page: vm.page),
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          Text('Findings', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: AppSpacing.xs),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                ChoiceChip(
                  label: const Text('All impacts'),
                  selected: vm.impactFilter == null,
                  onSelected: (_) => vm.setImpactFilter(null),
                ),
                const SizedBox(width: AppSpacing.xs),
                for (final impact in const [
                  FindingImpact.critical,
                  FindingImpact.serious,
                  FindingImpact.moderate,
                  FindingImpact.minor,
                ]) ...[
                  ChoiceChip(
                    label: Text(Formatters.humanize(impact.value)),
                    selected: vm.impactFilter == impact,
                    onSelected: (_) => vm.setImpactFilter(impact),
                  ),
                  const SizedBox(width: AppSpacing.xs),
                ],
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (vm.isLoading && vm.findings.isEmpty)
            const AppLoadingView(message: 'Loading findings…')
          else if (vm.errorMessage != null)
            AppErrorView(message: vm.errorMessage!, onRetry: vm.load)
          else if (vm.findings.isEmpty)
            const AppEmptyView(
              icon: Icons.check_circle_outline_rounded,
              title: 'No findings match',
              message: 'Try adjusting filters or run an audit to discover issues.',
            )
          else ...[
            for (final finding in vm.findings) ...[
              AppCard(
                onTap: () => context.push(RoutePaths.findingDetail(finding.id)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        AppBadge.impact(finding.impact),
                        const SizedBox(width: AppSpacing.xs),
                        AppBadge.reviewStatus(finding.reviewStatus),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      finding.helpText,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      finding.ruleId,
                      style: AppTheme.mono(
                        fontSize: 12,
                        color: AppColors.accentStrong,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      finding.pageUrl,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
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
              onPageChanged: (p) => vm.load(page: p),
            ),
          ],
        ],
      ),
    );
  }
}
