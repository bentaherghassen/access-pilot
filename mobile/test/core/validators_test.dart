import 'package:accesspilot_mobile/core/utils/validators.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Validators', () {
    test('email rejects invalid and accepts valid addresses', () {
      expect(Validators.email(''), isNotNull);
      expect(Validators.email('not-an-email'), isNotNull);
      expect(Validators.email('alex@example.com'), isNull);
    });

    test('strongPassword mirrors backend rule (10+ chars, letter + digit)', () {
      expect(Validators.strongPassword('short1A'), isNotNull);
      expect(Validators.strongPassword('onlyletterslong'), isNotNull);
      expect(Validators.strongPassword('123456789012'), isNotNull);
      expect(Validators.strongPassword('AccessPilot2026'), isNull);
    });

    test('optionalSlug allows empty or valid kebab-case', () {
      expect(Validators.optionalSlug(''), isNull);
      expect(Validators.optionalSlug('my-project-1'), isNull);
      expect(Validators.optionalSlug('Bad Slug!'), isNotNull);
    });

    test('httpUrl requires http or https scheme', () {
      expect(Validators.httpUrl('ftp://example.com'), isNotNull);
      expect(Validators.httpUrl('https://example.com'), isNull);
    });
  });
}
