import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../core/widgets/wcag_disclaimer_banner.dart';
import '../../../../domain/models/audit.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/audits_view_model.dart';

class AuditDetailView extends StatefulWidget {
  const AuditDetailView({super.key, required this.auditId});

  final String auditId;

  @override
  State<AuditDetailView> createState() => _AuditDetailViewState();
}

class _AuditDetailViewState extends State<AuditDetailView> {
  Audit? _audit;
  List<AuditPage> _pages = const [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final vm = context.read<AuditsViewModel>();
      final audit = await vm.fetchAudit(widget.auditId);
      final pages = await vm.fetchAuditPages(widget.auditId);
      if (mounted) {
        setState(() {
          _audit = audit;
          _pages = pages;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canRun = context.watch<AuthViewModel>().activeRole.canRunAudits;

    return Scaffold(
      appBar: AppBar(title: const Text('Audit details')),
      body: _isLoading
          ? const AppLoadingView()
          : _error != null || _audit == null
          ? AppErrorView(
              message: _error ?? 'Audit not found.',
              onRetry: _load,
            )
          : RefreshIndicator(
              color: AppColors.accent,
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(AppSpacing.md),
                children: [
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              _audit!.wcagVersion,
                              style: Theme.of(context).textTheme.titleLarge,
                            ),
                            AppBadge.auditStatus(_audit!.status),
                          ],
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Text(
                          '${_audit!.engineName} (${_audit!.engineVersion}) • ${_audit!.browserName}',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                        Text(
                          'Viewport: ${_audit!.viewportWidth}x${_audit!.viewportHeight}',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                        Text(
                          'Created: ${Formatters.dateTime(_audit!.createdAt)}',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                        if (_audit!.errorSummary != null) ...[
                          const SizedBox(height: AppSpacing.sm),
                          AppErrorBanner(message: _audit!.errorSummary!),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  if (canRun && _audit!.isActive) ...[
                    AppButton(
                      label: 'Cancel audit',
                      variant: AppButtonVariant.danger,
                      icon: Icons.stop_circle_outlined,
                      expand: true,
                      onPressed: () async {
                        final err = await context
                            .read<AuditsViewModel>()
                            .cancelAudit(_audit!.id);
                        if (!context.mounted) return;
                        if (err != null) {
                          ScaffoldMessenger.of(
                            context,
                          ).showSnackBar(SnackBar(content: Text(err)));
                        } else {
                          await _load();
                        }
                      },
                    ),
                    const SizedBox(height: AppSpacing.sm),
                  ],
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Findings breakdown',
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        const SizedBox(height: AppSpacing.sm),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            AppBadge(
                              label: 'Total: ${_audit!.totalFindings}',
                              tone: AppBadgeTone.neutral,
                            ),
                            AppBadge(
                              label: 'Critical: ${_audit!.criticalCount}',
                              tone: AppBadgeTone.critical,
                            ),
                            AppBadge(
                              label: 'Serious: ${_audit!.seriousCount}',
                              tone: AppBadgeTone.serious,
                            ),
                            AppBadge(
                              label: 'Moderate: ${_audit!.moderateCount}',
                              tone: AppBadgeTone.warning,
                            ),
                            AppBadge(
                              label: 'Minor: ${_audit!.minorCount}',
                              tone: AppBadgeTone.accent,
                            ),
                            AppBadge(
                              label: 'Passed rules: ${_audit!.passedRulesCount}',
                              tone: AppBadgeTone.success,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  WcagDisclaimerBanner(
                    text: _audit!.coverageLimitations.isNotEmpty
                        ? _audit!.coverageLimitations
                        : 'Automated scans identify common WCAG 2.2 AA issues but do not prove full accessibility compliance.',
                  ),
                  const SizedBox(height: AppSpacing.md),
                  Text(
                    'Evaluated pages (${_pages.length})',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  if (_pages.isEmpty)
                    const AppCard(child: Text('No pages scanned yet.'))
                  else
                    for (final page in _pages) ...[
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    page.pageTitle?.isNotEmpty == true
                                        ? page.pageTitle!
                                        : 'Untitled page',
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleMedium,
                                  ),
                                ),
                                AppBadge(
                                  label: Formatters.humanize(
                                    page.scanStatus.value,
                                  ),
                                  tone: AppBadgeTone.neutral,
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              page.url,
                              style: AppTheme.mono(
                                fontSize: 12,
                                color: AppColors.inkMuted,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Depth ${page.depth} • HTTP ${page.httpStatus ?? '—'} • ${page.findingsCount} findings',
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                    ],
                ],
              ),
            ),
    );
  }
}
