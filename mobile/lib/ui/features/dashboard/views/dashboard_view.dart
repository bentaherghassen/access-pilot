import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../../core/router/route_paths.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../core/widgets/wcag_disclaimer_banner.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/dashboard_view_model.dart';

class DashboardView extends StatefulWidget {
  const DashboardView({super.key});

  @override
  State<DashboardView> createState() => _DashboardViewState();
}

class _DashboardViewState extends State<DashboardView> {
  String? _loadedOrgId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final orgId = context.watch<AuthViewModel>().activeOrganization?.id;
    if (orgId != null && orgId != _loadedOrgId) {
      _loadedOrgId = orgId;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.read<DashboardViewModel>().load();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthViewModel>();
    final vm = context.watch<DashboardViewModel>();

    if (auth.activeOrganization == null) {
      return const AppEmptyView(
        icon: Icons.business_outlined,
        title: 'No organization yet',
        message: 'Create an organization in Account settings to start auditing.',
      );
    }

    if (vm.isLoading && vm.recentAudits.isEmpty && vm.projectCount == 0) {
      return const AppLoadingView(message: 'Loading overview…');
    }

    if (vm.errorMessage != null) {
      return AppErrorView(
        message: vm.errorMessage!,
        onRetry: () => vm.load(),
      );
    }

    return RefreshIndicator(
      color: AppColors.accent,
      onRefresh: vm.load,
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          Text(
            'Welcome back, ${auth.user?.fullName.split(' ').first ?? ''}',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 4),
          Text(
            'Accessibility posture for ${auth.activeOrganization!.name}',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: AppSpacing.md),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: AppSpacing.sm,
            crossAxisSpacing: AppSpacing.sm,
            childAspectRatio: 1.5,
            children: [
              _MetricCard(
                label: 'Projects',
                value: Formatters.count(vm.projectCount),
                icon: Icons.folder_outlined,
                onTap: () => context.go(RoutePaths.projects),
              ),
              _MetricCard(
                label: 'Websites',
                value: Formatters.count(vm.websiteCount),
                icon: Icons.language_outlined,
                onTap: () => context.go(RoutePaths.websites),
              ),
              _MetricCard(
                label: 'Audits',
                value: Formatters.count(vm.auditCount),
                icon: Icons.radar_outlined,
                onTap: () => context.go(RoutePaths.audits),
              ),
              _MetricCard(
                label: 'Findings',
                value: Formatters.count(vm.findingCount),
                icon: Icons.bug_report_outlined,
                onTap: () => context.go(RoutePaths.findings),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          const WcagDisclaimerBanner(),
          const SizedBox(height: AppSpacing.lg),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Recent audits',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              TextButton(
                onPressed: () => context.go(RoutePaths.audits),
                child: const Text('View all'),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          if (vm.recentAudits.isEmpty)
            const AppCard(
              child: Text(
                'No audits run yet. Add and authorize a website to run your first WCAG 2.2 AA audit.',
              ),
            )
          else
            for (final audit in vm.recentAudits) ...[
              AppCard(
                onTap: () => context.push(RoutePaths.auditDetail(audit.id)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          audit.wcagVersion,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        AppBadge.auditStatus(audit.status),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '${audit.totalPagesScanned} pages • ${audit.totalFindings} findings • ${Formatters.relativeTime(audit.createdAt)}',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.xs),
            ],
          const SizedBox(height: AppSpacing.md),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Recent findings',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              TextButton(
                onPressed: () => context.go(RoutePaths.findings),
                child: const Text('View all'),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          if (vm.recentFindings.isEmpty)
            const AppCard(
              child: Text('No accessibility findings recorded yet.'),
            )
          else
            for (final finding in vm.recentFindings) ...[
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
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      finding.ruleId,
                      style: Theme.of(context).textTheme.bodySmall,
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

class _MetricCard extends StatelessWidget {
  const _MetricCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.onTap,
  });

  final String label;
  final String value;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(label, style: Theme.of(context).textTheme.bodyMedium),
              Icon(icon, size: 18, color: AppColors.accent),
            ],
          ),
          Text(
            value,
            style: Theme.of(context).textTheme.headlineMedium?.copyWith(
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
