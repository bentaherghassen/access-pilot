/// Client-side validators matching the backend Pydantic constraints.
abstract final class Validators {
  static final _emailRegex = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
  static final _slugRegex = RegExp(r'^[a-z0-9]+(?:-[a-z0-9]+)*$');
  static final _letterRegex = RegExp(r'[A-Za-z]');
  static final _digitRegex = RegExp(r'\d');

  static String? email(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) return 'Email is required.';
    if (!_emailRegex.hasMatch(trimmed)) return 'Enter a valid email address.';
    return null;
  }

  /// Mirrors backend `_validate_password_strength`: 10-128 chars, >=1 letter, >=1 digit.
  static String? strongPassword(String? value) {
    final raw = value ?? '';
    if (raw.length < 10) return 'Password must be at least 10 characters.';
    if (raw.length > 128) return 'Password must be at most 128 characters.';
    if (!_letterRegex.hasMatch(raw) || !_digitRegex.hasMatch(raw)) {
      return 'Include at least one letter and one digit.';
    }
    return null;
  }

  static String? nonEmptyPassword(String? value) {
    if (value == null || value.isEmpty) return 'Password is required.';
    if (value.length > 128) return 'Password is too long.';
    return null;
  }

  static String? requiredText(
    String? value, {
    required String label,
    int minLength = 1,
    int maxLength = 200,
  }) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) return '$label is required.';
    if (trimmed.length < minLength) {
      return '$label must be at least $minLength characters.';
    }
    if (trimmed.length > maxLength) {
      return '$label must be at most $maxLength characters.';
    }
    return null;
  }

  static String? optionalSlug(String? value) {
    final trimmed = value?.trim().toLowerCase() ?? '';
    if (trimmed.isEmpty) return null;
    if (trimmed.length < 2 || trimmed.length > 100) {
      return 'Slug must be 2–100 characters.';
    }
    if (!_slugRegex.hasMatch(trimmed)) {
      return 'Use lowercase letters, numbers, and single hyphens only.';
    }
    return null;
  }

  static String? httpUrl(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) return 'URL is required.';
    if (trimmed.length < 10) return 'Enter a full URL starting with https://.';
    final uri = Uri.tryParse(trimmed);
    if (uri == null ||
        !uri.hasAuthority ||
        (uri.scheme != 'http' && uri.scheme != 'https')) {
      return 'URL must start with http:// or https://.';
    }
    return null;
  }
}
