import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../domain/models/enums.dart';
import '../../../../domain/models/finding.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/findings_view_model.dart';

class FindingDetailView extends StatefulWidget {
  const FindingDetailView({super.key, required this.findingId});

  final String findingId;

  @override
  State<FindingDetailView> createState() => _FindingDetailViewState();
}

class _FindingDetailViewState extends State<FindingDetailView> {
  Finding? _finding;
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
      final finding = await context.read<FindingsViewModel>().fetchDetail(
        widget.findingId,
      );
      if (mounted) setState(() => _finding = finding);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canTriage = context
        .watch<AuthViewModel>()
        .activeRole
        .canTriageFindings;

    return Scaffold(
      appBar: AppBar(title: const Text('Finding details')),
      body: _isLoading
          ? const AppLoadingView()
          : _error != null || _finding == null
          ? AppErrorView(
              message: _error ?? 'Finding not found.',
              onRetry: _load,
            )
          : ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          AppBadge.impact(_finding!.impact),
                          AppBadge.reviewStatus(_finding!.reviewStatus),
                          AppBadge(
                            label: Formatters.humanize(
                              _finding!.resultCategory.value,
                            ),
                            tone: AppBadgeTone.neutral,
                          ),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Text(
                        _finding!.helpText,
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _finding!.description,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Text(
                        'Rule: ${_finding!.ruleId} (${_finding!.ruleVersion})',
                        style: AppTheme.mono(
                          fontSize: 12,
                          color: AppColors.accentStrong,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Page: ${_finding!.pageUrl}',
                        style: AppTheme.mono(
                          fontSize: 12,
                          color: AppColors.inkMuted,
                        ),
                      ),
                      if (_finding!.targetSelector != null) ...[
                        const SizedBox(height: 4),
                        Text(
                          'Selector: ${_finding!.targetSelector}',
                          style: AppTheme.mono(
                            fontSize: 12,
                            color: AppColors.inkMuted,
                          ),
                        ),
                      ],
                      if (_finding!.wcagTags.isNotEmpty) ...[
                        const SizedBox(height: AppSpacing.sm),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: [
                            for (final tag in _finding!.wcagTags)
                              AppBadge(label: tag, tone: AppBadgeTone.accent),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                if (canTriage) ...[
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Triage status',
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        const SizedBox(height: AppSpacing.sm),
                        DropdownButtonFormField<FindingReviewStatus>(
                          initialValue: _finding!.reviewStatus,
                          decoration: const InputDecoration(
                            labelText: 'Review status',
                          ),
                          items: [
                            for (final status in FindingReviewStatus.values)
                              DropdownMenuItem(
                                value: status,
                                child: Text(Formatters.humanize(status.value)),
                              ),
                          ],
                          onChanged: (next) async {
                            if (next == null || next == _finding!.reviewStatus) {
                              return;
                            }
                            final (updated, err) = await context
                                .read<FindingsViewModel>()
                                .updateStatus(_finding!.id, next);
                            if (!context.mounted) return;
                            if (err != null) {
                              ScaffoldMessenger.of(
                                context,
                              ).showSnackBar(SnackBar(content: Text(err)));
                            } else if (updated != null) {
                              setState(() => _finding = updated);
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'Status updated to ${Formatters.humanize(next.value)}.',
                                  ),
                                ),
                              );
                            }
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                ],
                Text(
                  'Evidence (${_finding!.evidence.length})',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: AppSpacing.xs),
                if (_finding!.evidence.isEmpty)
                  const AppCard(child: Text('No evidence snippets attached.'))
                else
                  for (final ev in _finding!.evidence) ...[
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (ev.failureSummary != null &&
                              ev.failureSummary!.isNotEmpty) ...[
                            Text(
                              ev.failureSummary!,
                              style: Theme.of(context).textTheme.bodyMedium,
                            ),
                            const SizedBox(height: AppSpacing.xs),
                          ],
                          if (ev.htmlSnippet != null &&
                              ev.htmlSnippet!.isNotEmpty)
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(AppSpacing.sm),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceSubtle,
                                borderRadius: BorderRadius.circular(
                                  AppSpacing.radiusSm,
                                ),
                              ),
                              child: SelectableText(
                                ev.htmlSnippet!,
                                style: AppTheme.mono(fontSize: 12),
                              ),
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
