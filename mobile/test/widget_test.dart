import 'package:accesspilot_mobile/core/theme/app_theme.dart';
import 'package:accesspilot_mobile/core/widgets/wcag_disclaimer_banner.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('WcagDisclaimerBanner renders automated scan notice', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: const Scaffold(body: WcagDisclaimerBanner()),
      ),
    );

    expect(find.textContaining('WCAG 2.2 AA'), findsOneWidget);
    expect(find.byIcon(Icons.info_outline_rounded), findsOneWidget);
  });
}
