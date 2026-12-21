import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_text_field.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../core/widgets/pagination_footer.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/projects_view_model.dart';

class ProjectsView extends StatefulWidget {
  const ProjectsView({super.key});

  @override
  State<ProjectsView> createState() => _ProjectsViewState();
}

class _ProjectsViewState extends State<ProjectsView> {
  String? _loadedOrgId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final orgId = context.watch<AuthViewModel>().activeOrganization?.id;
    if (orgId != null && orgId != _loadedOrgId) {
      _loadedOrgId = orgId;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.read<ProjectsViewModel>().load();
      });
    }
  }

  Future<void> _showCreateSheet() async {
    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final slugCtrl = TextEditingController();
    final descCtrl = TextEditingController();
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
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'New project',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: AppSpacing.md),
                    if (error != null) ...[
                      AppErrorBanner(message: error!),
                      const SizedBox(height: AppSpacing.sm),
                    ],
                    AppTextField(
                      label: 'Project name',
                      controller: nameCtrl,
                      hintText: 'Marketing site',
                      validator: (v) => Validators.requiredText(
                        v,
                        label: 'Project name',
                        minLength: 2,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    AppTextField(
                      label: 'Slug (optional)',
                      controller: slugCtrl,
                      hintText: 'marketing-site',
                      validator: Validators.optionalSlug,
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    AppTextField(
                      label: 'Description (optional)',
                      controller: descCtrl,
                      maxLines: 2,
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AppButton(
                      label: 'Create project',
                      expand: true,
                      onPressed: () async {
                        if (!formKey.currentState!.validate()) return;
                        final err = await context
                            .read<ProjectsViewModel>()
                            .create(
                              name: nameCtrl.text.trim(),
                              slug: slugCtrl.text.trim(),
                              description: descCtrl.text.trim(),
                            );
                        if (!sheetCtx.mounted) return;
                        if (err != null) {
                          setModalState(() => error = err);
                        } else {
                          Navigator.of(sheetCtx).pop();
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
    final vm = context.watch<ProjectsViewModel>();
    final canWrite = context.watch<AuthViewModel>().activeRole.canWriteProjects;

    return Scaffold(
      body: RefreshIndicator(
        color: AppColors.accent,
        onRefresh: () => vm.load(page: vm.page),
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.md),
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Projects',
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
                FilterChip(
                  label: const Text('Show archived'),
                  selected: vm.includeArchived,
                  onSelected: (value) =>
                      vm.load(page: 1, includeArchived: value),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
            if (vm.isLoading && vm.projects.isEmpty)
              const AppLoadingView(message: 'Loading projects…')
            else if (vm.errorMessage != null)
              AppErrorView(message: vm.errorMessage!, onRetry: vm.load)
            else if (vm.projects.isEmpty)
              AppEmptyView(
                icon: Icons.folder_outlined,
                title: 'No projects yet',
                message: 'Organize your websites and audits inside projects.',
                actionLabel: canWrite ? 'Create project' : null,
                onAction: canWrite ? _showCreateSheet : null,
              )
            else ...[
              for (final project in vm.projects) ...[
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              project.name,
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                          ),
                          if (project.isArchived)
                            const AppBadge(
                              label: 'Archived',
                              tone: AppBadgeTone.neutral,
                            ),
                          if (canWrite)
                            PopupMenuButton<String>(
                              onSelected: (action) async {
                                String? err;
                                if (action == 'archive') {
                                  err = await vm.toggleArchive(project);
                                } else if (action == 'delete') {
                                  err = await vm.delete(project.id);
                                }
                                if (err != null && context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text(err)),
                                  );
                                }
                              },
                              itemBuilder: (_) => [
                                PopupMenuItem(
                                  value: 'archive',
                                  child: Text(
                                    project.isArchived
                                        ? 'Unarchive'
                                        : 'Archive',
                                  ),
                                ),
                                const PopupMenuItem(
                                  value: 'delete',
                                  child: Text('Delete'),
                                ),
                              ],
                            ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        project.slug,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      if (project.description != null &&
                          project.description!.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(project.description!),
                      ],
                      const SizedBox(height: 8),
                      Text(
                        'Updated ${Formatters.relativeTime(project.updatedAt)}',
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
      ),
      floatingActionButton: canWrite
          ? FloatingActionButton.extended(
              onPressed: _showCreateSheet,
              backgroundColor: AppColors.accent,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add_rounded),
              label: const Text('New project'),
            )
          : null,
    );
  }
}
