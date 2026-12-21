import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_spacing.dart';

/// Coverage limitation disclaimer aligned with AccessPilot's WCAG policy.
class WcagDisclaimerBanner extends StatelessWidget {
  const WcagDisclaimerBanner({
    super.key,
    this.text =
        'Automated scans identify many WCAG 2.2 AA issues, but do not prove full '
        'accessibility or legal compliance. Manual keyboard, assistive-technology, '
        'and expert review remain necessary.',
  });

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.sm),
      decoration: BoxDecoration(
        color: AppColors.accentSoft.withValues(alpha: 0.6),
        borderRadius: BorderRadius.circular(AppSpacing.radiusSm),
        border: Border.all(color: AppColors.accent.withValues(alpha: 0.25)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.info_outline_rounded,
            size: 18,
            color: AppColors.accentStrong,
          ),
          const SizedBox(width: AppSpacing.xs),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(
                fontSize: 12,
                color: AppColors.inkMuted,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
