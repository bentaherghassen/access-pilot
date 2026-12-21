import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../../core/router/route_paths.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_badge.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_text_field.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../../../../domain/models/website.dart';
import '../../audits/view_models/audits_view_model.dart';
import '../../auth/view_models/auth_view_model.dart';
import '../view_models/websites_view_model.dart';

class WebsiteDetailView extends StatefulWidget {
  const WebsiteDetailView({super.key, required this.websiteId});

  final String websiteId;

  @override
  State<WebsiteDetailView> createState() => _WebsiteDetailViewState();
}

class _WebsiteDetailViewState extends State<WebsiteDetailView> {
  Website? _website;
  bool _isLoading = true;
  String? _error;
  final _targetUrlCtrl = TextEditingController();
  TargetValidationResult? _validationResult;
  String? _validationError;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _targetUrlCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final site = await context.read<WebsitesViewModel>().fetchDetail(
        widget.websiteId,
      );
      if (mounted) {
        setState(() {
          _website = site;
          if (site != null) {
            _targetUrlCtrl.text = site.baseUrl;
          }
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
    final canWrite = context.watch<AuthViewModel>().activeRole.canWriteWebsites;
    final canRunAudits = context.watch<AuthViewModel>().activeRole.canRunAudits;

    return Scaffold(
      appBar: AppBar(title: Text(_website?.name ?? 'Website')),
      body: _isLoading
          ? const AppLoadingView()
          : _error != null || _website == null
          ? AppErrorView(
              message: _error ?? 'Website not found.',
              onRetry: _load,
            )
          : ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              _website!.name,
                              style: Theme.of(context).textTheme.titleLarge,
                            ),
                          ),
                          AppBadge.authorization(_website!.authorizationStatus),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _website!.baseUrl,
                        style: AppTheme.mono(
                          fontSize: 13,
                          color: AppColors.accentStrong,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Text(
                        'Canonical host: ${_website!.canonicalHost}',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      Text(
                        'Max pages: ${_website!.maxPages} • Max depth: ${_website!.maxDepth} • Concurrency: ${_website!.maxConcurrency}',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      Text(
                        'Request timeout: ${_website!.requestTimeoutSeconds}s • Max duration: ${_website!.maxDurationSeconds}s',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      if (_website!.authorizedAt != null)
                        Text(
                          'Authorized: ${Formatters.dateTime(_website!.authorizedAt)}',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                if (canWrite) ...[
                  if (!_website!.isAuthorized)
                    AppButton(
                      label: 'Confirm target authorization',
                      icon: Icons.verified_user_outlined,
                      expand: true,
                      onPressed: () async {
                        final err = await context
                            .read<WebsitesViewModel>()
                            .confirmAuthorization(
                              _website!.id,
                              note: 'Confirmed from AccessPilot mobile app.',
                            );
                        if (!context.mounted) return;
                        if (err != null) {
                          ScaffoldMessenger.of(
                            context,
                          ).showSnackBar(SnackBar(content: Text(err)));
                        } else {
                          await _load();
                        }
                      },
                    )
                  else
                    AppButton(
                      label: 'Revoke authorization',
                      variant: AppButtonVariant.danger,
                      icon: Icons.block_outlined,
                      expand: true,
                      onPressed: () async {
                        final err = await context
                            .read<WebsitesViewModel>()
                            .revokeAuthorization(_website!.id);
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
                if (canRunAudits && _website!.isAuthorized) ...[
                  AppButton(
                    label: 'Start WCAG 2.2 AA audit',
                    icon: Icons.play_arrow_rounded,
                    expand: true,
                    onPressed: () async {
                      final (audit, err) = await context
                          .read<AuditsViewModel>()
                          .startAudit(websiteId: _website!.id);
                      if (!context.mounted) return;
                      if (err != null) {
                        ScaffoldMessenger.of(
                          context,
                        ).showSnackBar(SnackBar(content: Text(err)));
                      } else if (audit != null) {
                        context.push(RoutePaths.auditDetail(audit.id));
                      }
                    },
                  ),
                  const SizedBox(height: AppSpacing.md),
                ],
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'SSRF & scope target check',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      AppTextField(
                        label: 'Candidate URL',
                        controller: _targetUrlCtrl,
                        keyboardType: TextInputType.url,
                        validator: Validators.httpUrl,
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      AppButton(
                        label: 'Validate target URL',
                        variant: AppButtonVariant.secondary,
                        onPressed: () async {
                          final (res, err) = await context
                              .read<WebsitesViewModel>()
                              .validateTarget(
                                _website!.id,
                                _targetUrlCtrl.text.trim(),
                              );
                          if (!mounted) return;
                          setState(() {
                            _validationResult = res;
                            _validationError = err;
                          });
                        },
                      ),
                      if (_validationError != null) ...[
                        const SizedBox(height: AppSpacing.sm),
                        AppErrorBanner(message: _validationError!),
                      ],
                      if (_validationResult != null) ...[
                        const SizedBox(height: AppSpacing.sm),
                        Text(
                          'Allowed: ${_validationResult!.normalizedUrl}\n'
                          'Host: ${_validationResult!.host}:${_validationResult!.port}\n'
                          'Resolved IPs: ${_validationResult!.resolvedIps.join(', ')}',
                          style: AppTheme.mono(
                            fontSize: 12,
                            color: AppColors.success,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}
