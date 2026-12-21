import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../../core/router/route_paths.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_text_field.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../core/widgets/pagination_footer.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/websites_view_model.dart';

class WebsitesView extends StatefulWidget {
  const WebsitesView({super.key});

  @override
  State<WebsitesView> createState() => _WebsitesViewState();
}

class _WebsitesViewState extends State<WebsitesView> {
  String? _loadedOrgId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final orgId = context.watch<AuthViewModel>().activeOrganization?.id;
    if (orgId != null && orgId != _loadedOrgId) {
      _loadedOrgId = orgId;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.read<WebsitesViewModel>().load();
      });
    }
  }

  Future<void> _showCreateSheet() async {
    final vm = context.read<WebsitesViewModel>();
    if (vm.projects.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Create a project first before registering a website.'),
        ),
      );
      return;
    }

    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final urlCtrl = TextEditingController();
    final maxPagesCtrl = TextEditingController(text: '25');
    final maxDepthCtrl = TextEditingController(text: '2');
    String selectedProjectId = vm.projects.first.id;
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
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Register website',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      if (error != null) ...[
                        AppErrorBanner(message: error!),
                        const SizedBox(height: AppSpacing.sm),
                      ],
                      DropdownButtonFormField<String>(
                        initialValue: selectedProjectId,
                        decoration: const InputDecoration(labelText: 'Project'),
                        items: [
                          for (final project in vm.projects)
                            DropdownMenuItem(
                              value: project.id,
                              child: Text(project.name),
                            ),
                        ],
                        onChanged: (value) {
                          if (value != null) {
                            setModalState(() => selectedProjectId = value);
                          }
                        },
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      AppTextField(
                        label: 'Website name',
                        controller: nameCtrl,
                        hintText: 'Company Marketing',
                        validator: (v) => Validators.requiredText(
                          v,
                          label: 'Website name',
                          minLength: 2,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      AppTextField(
                        label: 'Base URL',
                        controller: urlCtrl,
                        hintText: 'https://example.com',
                        keyboardType: TextInputType.url,
                        validator: Validators.httpUrl,
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Row(
                        children: [
                          Expanded(
                            child: AppTextField(
                              label: 'Max pages',
                              controller: maxPagesCtrl,
                              keyboardType: TextInputType.number,
                            ),
                          ),
                          const SizedBox(width: AppSpacing.sm),
                          Expanded(
                            child: AppTextField(
                              label: 'Max depth',
                              controller: maxDepthCtrl,
                              keyboardType: TextInputType.number,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppButton(
                        label: 'Register website',
                        expand: true,
                        onPressed: () async {
                          if (!formKey.currentState!.validate()) return;
                          final maxPages =
                              int.tryParse(maxPagesCtrl.text) ?? 25;
                          final maxDepth = int.tryParse(maxDepthCtrl.text) ?? 2;
                          final err = await vm.create(
                            projectId: selectedProjectId,
                            name: nameCtrl.text.trim(),
                            baseUrl: urlCtrl.text.trim(),
                            maxPages: maxPages.clamp(1, 500),
                            maxDepth: maxDepth.clamp(0, 5),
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
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final vm = context.watch<WebsitesViewModel>();
    final canWrite = context.watch<AuthViewModel>().activeRole.canWriteWebsites;

    return Scaffold(
      body: RefreshIndicator(
        color: AppColors.accent,
        onRefresh: () => vm.load(page: vm.page, projectId: vm.selectedProjectId),
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.md),
          children: [
            Text('Websites', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: AppSpacing.sm),
            if (vm.isLoading && vm.websites.isEmpty)
              const AppLoadingView(message: 'Loading websites…')
            else if (vm.errorMessage != null)
              AppErrorView(message: vm.errorMessage!, onRetry: vm.load)
            else if (vm.websites.isEmpty)
              AppEmptyView(
                icon: Icons.language_outlined,
                title: 'No websites registered',
                message:
                    'Register an authorized target website to start running WCAG audits.',
                actionLabel: canWrite ? 'Register website' : null,
                onAction: canWrite ? _showCreateSheet : null,
              )
            else ...[
              for (final site in vm.websites) ...[
                AppCard(
                  onTap: () => context.push(RoutePaths.websiteDetail(site.id)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              site.name,
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                          ),
                          AppBadge.authorization(site.authorizationStatus),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        site.baseUrl,
                        style: AppTheme.mono(
                          fontSize: 12,
                          color: AppColors.inkMuted,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Policy: max ${site.maxPages} pages • depth ${site.maxDepth} • robots.txt ${site.respectRobotsTxt ? 'on' : 'off'}',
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
                onPageChanged: (p) =>
                    vm.load(page: p, projectId: vm.selectedProjectId),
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
              label: const Text('Add website'),
            )
          : null,
    );
  }
}
