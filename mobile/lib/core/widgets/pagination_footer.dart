import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_spacing.dart';

/// Accessible pagination controls matching backend `PaginatedResponse<T>`.
class PaginationFooter extends StatelessWidget {
  const PaginationFooter({
    super.key,
    required this.page,
    required this.totalPages,
    required this.totalItems,
    required this.onPageChanged,
    this.isLoading = false,
  });

  final int page;
  final int totalPages;
  final int totalItems;
  final ValueChanged<int> onPageChanged;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    if (totalPages <= 1) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            'Page $page of $totalPages ($totalItems total)',
            style: Theme.of(context).textTheme.bodySmall,
          ),
          Row(
            children: [
              IconButton(
                tooltip: 'Previous page',
                onPressed: (!isLoading && page > 1)
                    ? () => onPageChanged(page - 1)
                    : null,
                icon: const Icon(Icons.chevron_left_rounded),
                color: AppColors.ink,
              ),
              IconButton(
                tooltip: 'Next page',
                onPressed: (!isLoading && page < totalPages)
                    ? () => onPageChanged(page + 1)
                    : null,
                icon: const Icon(Icons.chevron_right_rounded),
                color: AppColors.ink,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
