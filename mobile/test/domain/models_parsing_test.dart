import 'package:accesspilot_mobile/core/errors/api_error.dart';
import 'package:accesspilot_mobile/data/models/paginated_response.dart';
import 'package:accesspilot_mobile/domain/models/audit.dart';
import 'package:accesspilot_mobile/domain/models/enums.dart';
import 'package:accesspilot_mobile/domain/models/finding.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('ApiError parses backend error envelope', () {
    final err = ApiError.fromResponse(
      statusCode: 422,
      data: {
        'error': {
          'code': 'VALIDATION_ERROR',
          'message': 'Request validation failed.',
          'request_id': 'req-123',
          'details': [
            {'field': 'body.email', 'message': 'Invalid email'},
          ],
        },
      },
    );

    expect(err.code, 'VALIDATION_ERROR');
    expect(err.requestId, 'req-123');
    expect(err.details.length, 1);
    expect(err.displayMessage, contains('body.email: Invalid email'));
  });

  test('PaginatedResponse parses items and pagination metadata', () {
    final page = PaginatedResponse<Audit>.fromJson(
      {
        'items': [
          {
            'id': 'audit-1',
            'organization_id': 'org-1',
            'project_id': 'proj-1',
            'website_id': 'site-1',
            'crawl_job_id': 'job-1',
            'status': 'completed',
            'wcag_version': 'WCAG 2.2 AA',
            'engine_name': 'playwright+axe-core',
            'engine_version': '4.10.0',
            'browser_name': 'chromium',
            'viewport_width': 1280,
            'viewport_height': 720,
            'coverage_limitations': 'Automated scan limitations.',
            'total_pages_scanned': 5,
            'total_findings': 3,
            'critical_count': 1,
            'serious_count': 2,
            'moderate_count': 0,
            'minor_count': 0,
            'passed_rules_count': 20,
            'incomplete_rules_count': 2,
            'created_at': '2026-12-21T00:00:00Z',
            'updated_at': '2026-12-21T00:05:00Z',
          },
        ],
        'total': 1,
        'page': 1,
        'page_size': 20,
        'total_pages': 1,
      },
      Audit.fromJson,
    );

    expect(page.total, 1);
    expect(page.items.first.status, AuditStatus.completed);
    expect(page.items.first.criticalCount, 1);
  });

  test('Finding parses nested evidence and enums', () {
    final finding = Finding.fromJson({
      'id': 'f-1',
      'organization_id': 'org-1',
      'audit_id': 'audit-1',
      'audit_page_id': 'page-1',
      'website_id': 'site-1',
      'fingerprint': 'abc123',
      'rule_id': 'color-contrast',
      'rule_version': '1.0',
      'result_category': 'automated_violation',
      'impact': 'serious',
      'description': 'Insufficient color contrast.',
      'help_text': 'Elements must meet minimum color contrast ratio.',
      'wcag_tags': ['wcag2aa', 'wcag143'],
      'page_url': 'https://example.com',
      'affected_nodes_count': 2,
      'review_status': 'in_progress',
      'first_seen_at': '2026-12-21T00:00:00Z',
      'last_seen_at': '2026-12-21T00:00:00Z',
      'created_at': '2026-12-21T00:00:00Z',
      'updated_at': '2026-12-21T00:00:00Z',
      'evidence': [
        {
          'id': 'ev-1',
          'html_snippet': '<p class="muted">Hello</p>',
          'failure_summary': 'Contrast ratio is 2.1:1',
        },
      ],
    });

    expect(finding.impact, FindingImpact.serious);
    expect(finding.reviewStatus, FindingReviewStatus.inProgress);
    expect(finding.evidence.single.htmlSnippet, '<p class="muted">Hello</p>');
  });
}
