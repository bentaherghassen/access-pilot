import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_text_field.dart';
import '../../../../core/widgets/async_state_views.dart';
import '../view_models/auth_view_model.dart';

class PasswordResetView extends StatefulWidget {
  const PasswordResetView({super.key});

  @override
  State<PasswordResetView> createState() => _PasswordResetViewState();
}

class _PasswordResetViewState extends State<PasswordResetView> {
  final _requestFormKey = GlobalKey<FormState>();
  final _confirmFormKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _tokenController = TextEditingController();
  final _newPasswordController = TextEditingController();
  String? _successMessage;
  bool _showConfirmStep = false;

  @override
  void dispose() {
    _emailController.dispose();
    _tokenController.dispose();
    _newPasswordController.dispose();
    super.dispose();
  }

  Future<void> _sendRequest() async {
    if (!_requestFormKey.currentState!.validate()) return;
    final msg = await context.read<AuthViewModel>().requestPasswordReset(
      _emailController.text.trim(),
    );
    if (msg != null && mounted) {
      setState(() {
        _successMessage = msg;
        _showConfirmStep = true;
      });
    }
  }

  Future<void> _confirmReset() async {
    if (!_confirmFormKey.currentState!.validate()) return;
    final msg = await context.read<AuthViewModel>().confirmPasswordReset(
      token: _tokenController.text.trim(),
      newPassword: _newPasswordController.text,
    );
    if (msg != null && mounted) {
      setState(() => _successMessage = msg);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthViewModel>();
    return Scaffold(
      appBar: AppBar(title: const Text('Reset password')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (auth.errorMessage != null) ...[
              AppErrorBanner(message: auth.errorMessage!),
              const SizedBox(height: AppSpacing.md),
            ],
            if (_successMessage != null) ...[
              Container(
                padding: const EdgeInsets.all(AppSpacing.sm),
                decoration: BoxDecoration(
                  color: AppColors.successSoft,
                  borderRadius: BorderRadius.circular(AppSpacing.radiusSm),
                ),
                child: Text(
                  _successMessage!,
                  style: const TextStyle(color: AppColors.success),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
            ],
            if (!_showConfirmStep)
              AppCard(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Form(
                  key: _requestFormKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Request recovery token',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      Text(
                        'Enter your account email and we will send reset instructions.',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppTextField(
                        label: 'Email',
                        controller: _emailController,
                        keyboardType: TextInputType.emailAddress,
                        validator: Validators.email,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppButton(
                        label: 'Send reset instructions',
                        expand: true,
                        isLoading: auth.isBusy,
                        onPressed: _sendRequest,
                      ),
                      TextButton(
                        onPressed: () =>
                            setState(() => _showConfirmStep = true),
                        child: const Text('Already have a reset token?'),
                      ),
                    ],
                  ),
                ),
              )
            else
              AppCard(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Form(
                  key: _confirmFormKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Set new password',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppTextField(
                        label: 'Reset token',
                        controller: _tokenController,
                        validator: (v) => Validators.requiredText(
                          v,
                          label: 'Reset token',
                          minLength: 16,
                          maxLength: 512,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppTextField(
                        label: 'New password',
                        controller: _newPasswordController,
                        obscureText: true,
                        helperText:
                            'At least 10 characters with one letter and one digit.',
                        validator: Validators.strongPassword,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppButton(
                        label: 'Update password',
                        expand: true,
                        isLoading: auth.isBusy,
                        onPressed: _confirmReset,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
