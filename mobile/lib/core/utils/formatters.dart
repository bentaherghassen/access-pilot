import 'package:intl/intl.dart';

/// Shared date, number, and label formatting helpers.
abstract final class Formatters {
  static final _dateTime = DateFormat('MMM d, y • HH:mm');
  static final _dateOnly = DateFormat('MMM d, y');
  static final _number = NumberFormat.decimalPattern();

  static String dateTime(DateTime? value) {
    if (value == null) return '—';
    return _dateTime.format(value.toLocal());
  }

  static String date(DateTime? value) {
    if (value == null) return '—';
    return _dateOnly.format(value.toLocal());
  }

  static String relativeTime(DateTime? value) {
    if (value == null) return '—';
    final diff = DateTime.now().difference(value.toLocal());
    if (diff.inSeconds < 60) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return _dateOnly.format(value.toLocal());
  }

  static String count(int value) => _number.format(value);

  /// Converts `snake_case` enum values into readable Title Case.
  static String humanize(String value) {
    if (value.isEmpty) return value;
    return value
        .split('_')
        .where((part) => part.isNotEmpty)
        .map((part) => part[0].toUpperCase() + part.substring(1).toLowerCase())
        .join(' ');
  }
}
