import 'package:flutter/material.dart';

import '../../domain/models/enums.dart';
import '../theme/app_colors.dart';
import '../theme/app_spacing.dart';
import '../utils/formatters.dart';

enum AppBadgeTone { neutral, accent, success, warning, danger, critical, serious }

/// Accessible pill badge for status, role, and WCAG impact indicators.
class AppBadge extends StatelessWidget {
  const AppBadge({
    super.key,
    required this.label,
    this.tone = AppBadgeTone.neutral,
    this.icon,
  });

  final String label;
  final AppBadgeTone tone;
  final IconData? icon;

  factory AppBadge.impact(FindingImpact impact) {
    final tone = switch (impact) {
      FindingImpact.critical => AppBadgeTone.critical,
      FindingImpact.serious => AppBadgeTone.serious,
      FindingImpact.moderate => AppBadgeTone.warning,
      FindingImpact.minor => AppBadgeTone.accent,
      FindingImpact.unknown => AppBadgeTone.neutral,
    };
    return AppBadge(label: Formatters.humanize(impact.value), tone: tone);
  }

  factory AppBadge.auditStatus(AuditStatus status) {
    final tone = switch (status) {
      AuditStatus.completed => AppBadgeTone.success,
      AuditStatus.running || AuditStatus.queued => AppBadgeTone.accent,
      AuditStatus.partial => AppBadgeTone.warning,
      AuditStatus.failed => AppBadgeTone.danger,
      AuditStatus.cancelled => AppBadgeTone.neutral,
    };
    return AppBadge(label: Formatters.humanize(status.value), tone: tone);
  }

  factory AppBadge.authorization(AuthorizationStatus status) {
    final (tone, label) = switch (status) {
      AuthorizationStatus.confirmed => (AppBadgeTone.success, 'Authorized'),
      AuthorizationStatus.pending => (AppBadgeTone.warning, 'Pending Auth'),
      AuthorizationStatus.revoked => (AppBadgeTone.danger, 'Revoked'),
    };
    return AppBadge(label: label, tone: tone);
  }

  factory AppBadge.reviewStatus(FindingReviewStatus status) {
    final tone = switch (status) {
      FindingReviewStatus.resolved ||
      FindingReviewStatus.verified => AppBadgeTone.success,
      FindingReviewStatus.inProgress ||
      FindingReviewStatus.triaged => AppBadgeTone.accent,
      FindingReviewStatus.open => AppBadgeTone.warning,
      FindingReviewStatus.wontFix ||
      FindingReviewStatus.falsePositive => AppBadgeTone.neutral,
    };
    return AppBadge(label: Formatters.humanize(status.value), tone: tone);
  }

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      AppBadgeTone.neutral => (AppColors.surfaceSubtle, AppColors.inkMuted),
      AppBadgeTone.accent => (AppColors.accentSoft, AppColors.accentStrong),
      AppBadgeTone.success => (AppColors.successSoft, AppColors.success),
      AppBadgeTone.warning => (AppColors.warningSoft, AppColors.warning),
      AppBadgeTone.danger => (AppColors.dangerSoft, AppColors.danger),
      AppBadgeTone.critical => (AppColors.criticalSoft, AppColors.critical),
      AppBadgeTone.serious => (AppColors.seriousSoft, AppColors.serious),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppSpacing.radiusFull),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: fg),
            const SizedBox(width: 4),
          ],
          Text(
            label,
            style: TextStyle(
              color: fg,
              fontSize: 12,
              fontWeight: FontWeight.w600,
              height: 1.2,
            ),
          ),
        ],
      ),
    );
  }
}
