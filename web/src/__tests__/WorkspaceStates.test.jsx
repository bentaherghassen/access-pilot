import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { FindingsPage } from '../features/findings/FindingsPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { AuditsPage } from '../features/audits/AuditsPage';
import { ApiKeysPage } from '../features/settings/ApiKeysPage';
import { EmailTemplatesPage } from '../features/settings/EmailTemplatesPage';
import { ComplianceDonutCharts } from '../features/dashboard/ComplianceDonutCharts';
import { OverviewPage } from '../features/dashboard/OverviewPage';
import { WcagChecklist } from '../features/dashboard/WcagChecklist';
import { PERMISSIONS } from '../services/constants';
import { extractWcagLevels, matchesWcagLevel } from '../utils/wcag';
import {
  apiKeysApi,
  auditsApi,
  emailTemplatesApi,
  findingsApi,
  organizationsApi,
  projectsApi,
  websitesApi,
} from '../services/apiClient';

const mockUseAuth = vi.fn();

vi.mock('../app/providers/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

async function runAxe(container) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe('Workspace pages accessibility and states', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    mockUseAuth.mockReturnValue({
      activeOrgId: 'org-1',
      activeOrganization: { id: 'org-1', name: 'Acme Org', role: 'owner' },
      can: (perm) => Object.values(PERMISSIONS).includes(perm),
      announce: vi.fn(),
    });
  });

  it('renders FindingsPage empty state and error recovery cleanly with zero axe violations', async () => {
    vi.spyOn(findingsApi, 'list').mockResolvedValue({ items: [], total: 0, total_pages: 0 });
    vi.spyOn(websitesApi, 'list').mockResolvedValue({ items: [], total: 0, total_pages: 0 });
    vi.spyOn(organizationsApi, 'listMemberships').mockResolvedValue({ items: [], total: 0 });

    const { container } = render(
      <MemoryRouter>
        <FindingsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/no findings match the current filters/i)).toBeInTheDocument();
    });

    await runAxe(container);
  });

  it('filters FindingsPage by WCAG 2.2 criteria level (A, AA, AAA)', async () => {
    const user = userEvent.setup();
    expect(extractWcagLevels(['wcag22aa', 'wcag143', 'wcag2a'])).toEqual(['A', 'AA']);
    expect(matchesWcagLevel(['wcag22aaa'], 'AAA')).toBe(true);
    expect(matchesWcagLevel(['wcag22aa'], 'AAA')).toBe(false);

    vi.spyOn(findingsApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'finding-a',
          rule_id: 'image-alt',
          help_text: 'Images must have alternate text',
          page_url: 'https://example.com/',
          impact: 'critical',
          review_status: 'open',
          affected_nodes_count: 1,
          wcag_tags: ['wcag2a', 'wcag111'],
        },
        {
          id: 'finding-aa',
          rule_id: 'color-contrast',
          help_text: 'Elements must meet minimum color contrast',
          page_url: 'https://example.com/pricing',
          impact: 'serious',
          review_status: 'open',
          affected_nodes_count: 2,
          wcag_tags: ['wcag22aa', 'wcag143'],
        },
        {
          id: 'finding-aaa',
          rule_id: 'color-contrast-enhanced',
          help_text: 'Elements must meet enhanced contrast ratio',
          page_url: 'https://example.com/docs',
          impact: 'moderate',
          review_status: 'open',
          affected_nodes_count: 1,
          wcag_tags: ['wcag2aaa', 'wcag146'],
        },
      ],
      total: 3,
      total_pages: 1,
    });
    vi.spyOn(websitesApi, 'list').mockResolvedValue({ items: [], total: 0, total_pages: 0 });
    vi.spyOn(organizationsApi, 'listMemberships').mockResolvedValue({ items: [], total: 0 });

    const { container } = render(
      <MemoryRouter>
        <FindingsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('image-alt')).toBeInTheDocument();
      expect(screen.getByText('color-contrast')).toBeInTheDocument();
      expect(screen.getByText('color-contrast-enhanced')).toBeInTheDocument();
    });

    const wcagSelect = screen.getByLabelText(/filter by wcag 2\.2 criteria level/i);
    await user.selectOptions(wcagSelect, 'AA');

    await waitFor(() => {
      expect(screen.getByText('color-contrast')).toBeInTheDocument();
      expect(screen.queryByText('image-alt')).not.toBeInTheDocument();
      expect(screen.queryByText('color-contrast-enhanced')).not.toBeInTheDocument();
    });

    await user.selectOptions(wcagSelect, 'AAA');

    await waitFor(() => {
      expect(screen.getByText('color-contrast-enhanced')).toBeInTheDocument();
      expect(screen.queryByText('color-contrast')).not.toBeInTheDocument();
    });

    await user.selectOptions(wcagSelect, 'A');

    await waitFor(() => {
      expect(screen.getByText('image-alt')).toBeInTheDocument();
      expect(screen.queryByText('color-contrast-enhanced')).not.toBeInTheDocument();
    });

    await runAxe(container);
  });

  it('renders ReportsPage planned export disclaimer and live audit summaries', async () => {
    vi.spyOn(auditsApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'audit-1',
          website_id: 'site-1',
          status: 'completed',
          wcag_version: 'WCAG 2.2 AA',
          engine_name: 'axe-core',
          engine_version: '4.10',
          total_pages_scanned: 5,
          critical_count: 1,
          serious_count: 2,
          moderate_count: 3,
          minor_count: 0,
          incomplete_rules_count: 1,
          passed_rules_count: 22,
          completed_at: '2026-01-15T10:30:00Z',
          created_at: '2026-01-15T10:25:00Z',
        },
      ],
      total: 1,
      total_pages: 1,
    });
    vi.spyOn(websitesApi, 'list').mockResolvedValue({
      items: [{ id: 'site-1', name: 'Docs Site', base_url: 'https://docs.example.com' }],
    });

    const { container } = render(
      <MemoryRouter>
        <ReportsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Docs Site')).toBeInTheDocument();
    });
    expect(screen.getByText(/planned capability/i)).toBeInTheDocument();

    await runAxe(container);
  });

  it('switches between Audits and Crawl Jobs tabs on AuditsPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(auditsApi, 'list').mockResolvedValue({ items: [], total: 0, total_pages: 0 });
    vi.spyOn(auditsApi, 'listCrawlJobs').mockResolvedValue({
      items: [
        {
          id: 'job-1',
          website_id: 'site-1',
          seed_url: 'https://example.com',
          status: 'completed',
          pages_discovered: 4,
          pages_crawled: 4,
          pages_failed: 0,
          max_pages_snapshot: 25,
          max_depth_snapshot: 2,
          max_duration_seconds_snapshot: 300,
          created_at: '2026-01-15T10:25:00Z',
        },
      ],
      total: 1,
      total_pages: 1,
    });
    vi.spyOn(websitesApi, 'list').mockResolvedValue({
      items: [{ id: 'site-1', name: 'Example App', authorization_status: 'confirmed' }],
    });
    vi.spyOn(projectsApi, 'list').mockResolvedValue({ items: [] });

    const { container } = render(
      <MemoryRouter>
        <AuditsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/no audits found/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /crawl jobs/i }));

    await waitFor(() => {
      expect(screen.getByText('https://example.com')).toBeInTheDocument();
    });

    await runAxe(container);
  });

  it('generates, reveals once, lists, and revokes API keys with granular scopes and custom expiration date', async () => {
    const user = userEvent.setup();
    let storedKeys = [];
    let capturedPayload = null;

    vi.spyOn(apiKeysApi, 'list').mockImplementation(async () => ({
      items: storedKeys,
      total: storedKeys.length,
      total_pages: storedKeys.length ? 1 : 0,
    }));
    vi.spyOn(apiKeysApi, 'create').mockImplementation(async (payload) => {
      capturedPayload = payload;
      const record = {
        id: 'key-1',
        name: payload.name,
        key_prefix: 'ap_live_9a1b',
        plaintext_key: 'ap_live_9a1b_supersecret_token_value',
        scopes: payload.scopes,
        last_used_at: null,
        expires_at: payload.expires_at || '2027-03-15T00:00:00Z',
        revoked_at: null,
      };
      storedKeys = [record];
      return record;
    });
    vi.spyOn(apiKeysApi, 'revoke').mockImplementation(async (id) => {
      storedKeys = storedKeys.map((item) =>
        item.id === id ? { ...item, revoked_at: '2026-12-15T15:05:00Z' } : item
      );
      return null;
    });

    const { container } = render(
      <MemoryRouter>
        <ApiKeysPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/no api keys generated yet/i)).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole('button', { name: /generate api key/i })[0]);
    await user.type(screen.getByLabelText(/integration name/i), 'GitHub Actions CI');

    await user.selectOptions(screen.getByLabelText(/^expiration$/i), 'custom');
    const customDateInput = screen.getByLabelText(/expiration date/i);
    await user.clear(customDateInput);
    await user.type(customDateInput, '2028-06-30');

    await user.click(screen.getByRole('button', { name: /ci\/cd audit runner/i }));
    await user.click(screen.getByRole('checkbox', { name: /reports:export/i }));
    await user.click(screen.getByRole('button', { name: /^generate key$/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('ap_live_9a1b_supersecret_token_value')).toBeInTheDocument();
    });
    expect(capturedPayload).toEqual({
      name: 'GitHub Actions CI',
      scopes: ['websites:read', 'audits:read', 'audits:write', 'findings:read', 'reports:export'],
      expires_at: '2028-06-30T23:59:59.000Z',
    });

    await user.click(screen.getByRole('button', { name: /copy key/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/api key for "github actions ci" copied to clipboard\./i)
      ).toBeInTheDocument();
    });
    await runAxe(container);

    await user.click(screen.getByRole('button', { name: /dismiss notification/i }));
    expect(
      screen.queryByText(/api key for "github actions ci" copied to clipboard\./i)
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^done$/i }));

    await waitFor(() => {
      expect(screen.getByText('GitHub Actions CI')).toBeInTheDocument();
      expect(screen.getByText(/ap_live_9a1b/)).toBeInTheDocument();
      expect(screen.getByText('reports:export')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /revoke api key github actions ci/i }));
    await user.click(screen.getByRole('button', { name: /confirm revoke/i }));

    await waitFor(() => {
      expect(screen.getByText('Revoked')).toBeInTheDocument();
    });

    await runAxe(container);
  });

  it('auto-dismisses the API key clipboard toast after 3.5 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      vi.spyOn(apiKeysApi, 'list').mockResolvedValue({ items: [], total: 0, total_pages: 0 });
      vi.spyOn(apiKeysApi, 'create').mockResolvedValue({
        id: 'key-2',
        name: 'Timer Test Key',
        key_prefix: 'ap_live_time',
        plaintext_key: 'ap_live_time_secret_token',
        scopes: ['audits:read'],
        expires_at: null,
        revoked_at: null,
      });

      render(
        <MemoryRouter>
          <ApiKeysPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/no api keys generated yet/i)).toBeInTheDocument();
      });

      await user.click(screen.getAllByRole('button', { name: /generate api key/i })[0]);
      await user.type(screen.getByLabelText(/integration name/i), 'Timer Test Key');
      await user.click(screen.getByRole('button', { name: /^generate key$/i }));

      await waitFor(() => {
        expect(screen.getByDisplayValue('ap_live_time_secret_token')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /copy key/i }));
      await waitFor(() => {
        expect(
          screen.getByText(/api key for "timer test key" copied to clipboard\./i)
        ).toBeInTheDocument();
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(3600);
      });
      await waitFor(() => {
        expect(
          screen.queryByText(/api key for "timer test key" copied to clipboard\./i)
        ).not.toBeInTheDocument();
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles unavailable backend API key endpoints gracefully without crashing', async () => {
    vi.spyOn(apiKeysApi, 'list').mockRejectedValue({
      status: 404,
      code: 'HTTP_404',
      message: 'Not Found',
    });

    const { container } = render(
      <MemoryRouter>
        <ApiKeysPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByText(/backend api key endpoints are not enabled yet/i)
      ).toBeInTheDocument();
    });

    await runAxe(container);
  });

  it('renders interactive WCAG 2.2 AA checklist with live finding counts, filtering, persistence, and zero axe violations', async () => {
    const user = userEvent.setup();
    const openFindings = [
      { id: 'f1', wcag_tags: ['wcag22aa', 'wcag143'] },
      { id: 'f2', wcag_tags: ['wcag2a', 'wcag111'] },
    ];

    const { container, unmount } = render(
      <MemoryRouter>
        <WcagChecklist orgId="org-1" openFindings={openFindings} loadingFindings={false} />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: /wcag 2\.2 aa compliance checklist/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/0 of 29 applicable criteria verified \(0%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/2 criteria with open findings/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('checkbox', { name: /mark 2\.5\.8 target size \(minimum\) verified/i })
    );
    expect(screen.getByText(/1 of 29 applicable criteria verified/i)).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText(/verification status for 1\.4\.3 contrast \(minimum\)/i),
      'needs_fix'
    );
    expect(screen.getByText(/1 needs fix/i)).toBeInTheDocument();

    // Verify filtering by principle and search query
    await user.click(screen.getByRole('button', { name: /^operable$/i }));
    expect(screen.getByText('Focus Not Obscured (Minimum)')).toBeInTheDocument();
    expect(screen.queryByText('Contrast (Minimum)')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^all$/i }));
    await user.type(screen.getByLabelText(/search wcag 2\.2 criteria/i), '3.3.8');
    expect(screen.getByText('Accessible Authentication (Minimum)')).toBeInTheDocument();
    expect(screen.queryByText('Contrast (Minimum)')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText(/search wcag 2\.2 criteria/i));
    await runAxe(container);

    // Remount to confirm organization-scoped persistence
    unmount();
    render(
      <MemoryRouter>
        <WcagChecklist orgId="org-1" openFindings={openFindings} loadingFindings={false} />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('checkbox', { name: /mark 2\.5\.8 target size \(minimum\) verified/i })
    ).toBeChecked();
    expect(
      screen.getByLabelText(/verification status for 1\.4\.3 contrast \(minimum\)/i)
    ).toHaveValue('needs_fix');

    await user.click(screen.getByRole('button', { name: /reset progress/i }));
    expect(screen.getByText(/0 of 29 applicable criteria verified \(0%\)/i)).toBeInTheDocument();
  });

  it('renders Recharts donut charts on OverviewPage for WCAG audit completion and remediation status with zero axe violations', async () => {
    const user = userEvent.setup();
    vi.spyOn(projectsApi, 'list').mockResolvedValue({ total: 2 });
    vi.spyOn(websitesApi, 'list').mockResolvedValue({
      items: [{ id: 'site-1', name: 'Docs', authorization_status: 'confirmed' }],
      total: 1,
    });
    vi.spyOn(auditsApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'audit-1',
          website_id: 'site-1',
          status: 'completed',
          total_pages_scanned: 10,
          total_findings: 3,
          wcag_version: 'WCAG 2.2 AA',
          created_at: '2026-12-15T10:00:00Z',
        },
        {
          id: 'audit-2',
          website_id: 'site-1',
          status: 'running',
          total_pages_scanned: 2,
          total_findings: 0,
          wcag_version: 'WCAG 2.2 AA',
          created_at: '2026-12-16T10:00:00Z',
        },
      ],
      total: 2,
    });
    vi.spyOn(findingsApi, 'list').mockImplementation(async (query) => {
      if (query?.review_status === 'open') {
        return {
          items: [{ id: 'f-open', wcag_tags: ['wcag22aa', 'wcag143'], review_status: 'open' }],
          total: 1,
        };
      }
      return {
        items: [
          { id: 'f-open', wcag_tags: ['wcag22aa', 'wcag143'], review_status: 'open' },
          { id: 'f-prog', wcag_tags: ['wcag2a', 'wcag111'], review_status: 'in_progress' },
          { id: 'f-res', wcag_tags: ['wcag2aa', 'wcag247'], review_status: 'resolved' },
          { id: 'f-ver', wcag_tags: ['wcag2aa', 'wcag141'], review_status: 'verified' },
        ],
        total: 4,
      };
    });

    const { container } = render(
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /wcag audit completion/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /remediation status/i })).toBeInTheDocument();
      expect(screen.getByText(/4 tracked findings across workflow states/i)).toBeInTheDocument();
    });

    // Recharts PieChart SVG surfaces should be mounted for both donuts
    expect(container.querySelectorAll('.recharts-wrapper').length).toBe(2);
    expect(screen.getByText('50%')).toBeInTheDocument();

    // Toggling a checklist criterion updates the completion donut immediately
    await user.click(
      screen.getByRole('checkbox', { name: /mark 2\.5\.8 target size \(minimum\) verified/i })
    );
    expect(screen.getByText('3%')).toBeInTheDocument();

    // Switching left donut to Audit runs shows recorded audit completion (1 completed of 2 = 50%)
    await user.click(screen.getByRole('button', { name: /^audit runs$/i }));
    expect(screen.getByText(/2 recorded audit runs/i)).toBeInTheDocument();

    // Standalone empty state renders clean placeholder ring without crashing
    const { container: emptyContainer } = render(
      <MemoryRouter>
        <ComplianceDonutCharts audits={[]} findings={[]} checklistStatuses={{}} loading={false} />
      </MemoryRouter>
    );
    expect(emptyContainer.querySelectorAll('.recharts-wrapper').length).toBe(2);

    await runAxe(container);
  });

  it('edits, previews, tests, resets email templates, and inspects delivery logs with zero axe violations', async () => {
    const user = userEvent.setup();
    let templatesStore = [
      {
        template_key: 'login_alert',
        name: 'Login Security Alert',
        description: 'Sent when a user signs in.',
        subject: 'New sign-in to {{app_name}}',
        html_body: '<p>Hello {{full_name}} from {{ip_address}}</p>',
        text_body: 'Hello {{full_name}} from {{ip_address}}',
        is_active: true,
        is_customized: false,
        variables: ['app_name', 'full_name', 'email', 'ip_address'],
        updated_at: null,
      },
      {
        template_key: 'password_reset',
        name: 'Password Recovery',
        description: 'Sent for password recovery.',
        subject: 'Reset your {{app_name}} password',
        html_body: '<p>Reset token: {{token}}</p>',
        text_body: 'Reset token: {{token}}',
        is_active: true,
        is_customized: false,
        variables: ['app_name', 'full_name', 'action_url', 'token'],
        updated_at: null,
      },
    ];
    let logsStore = [];

    vi.spyOn(emailTemplatesApi, 'list').mockImplementation(async () => templatesStore);
    vi.spyOn(emailTemplatesApi, 'listLogs').mockImplementation(async () => ({
      items: logsStore,
      total: logsStore.length,
    }));
    vi.spyOn(emailTemplatesApi, 'update').mockImplementation(async (key, payload) => {
      templatesStore = templatesStore.map((tpl) =>
        tpl.template_key === key
          ? {
              ...tpl,
              ...payload,
              is_customized: true,
              updated_at: '2026-12-16T22:35:00Z',
            }
          : tpl
      );
      return templatesStore.find((tpl) => tpl.template_key === key);
    });
    vi.spyOn(emailTemplatesApi, 'preview').mockImplementation(async (key, payload) => ({
      template_key: key,
      subject: payload.subject.replace('{{full_name}}', 'Ada Lovelace'),
      html_body: payload.html_body,
      text_body: payload.text_body,
    }));
    vi.spyOn(emailTemplatesApi, 'sendTest').mockImplementation(async (key, recipientEmail) => {
      logsStore = [
        {
          id: 'log-1',
          organization_id: 'org-1',
          template_key: key,
          recipient_email: recipientEmail,
          subject: '[Test] Custom login alert',
          provider: 'local_outbox',
          status: 'queued_local',
          preview_text: 'Hello Ada Lovelace, sign-in detected.',
          error_message: null,
          created_at: '2026-12-16T22:36:00Z',
        },
      ];
      return {
        message: `Test email dispatched to ${recipientEmail}.`,
        template_key: key,
        recipient_email: recipientEmail,
        provider: 'local_outbox',
        status: 'queued_local',
      };
    });
    vi.spyOn(emailTemplatesApi, 'reset').mockImplementation(async (key) => {
      templatesStore = templatesStore.map((tpl) =>
        tpl.template_key === key
          ? {
              ...tpl,
              subject: 'New sign-in to {{app_name}}',
              is_customized: false,
              updated_at: null,
            }
          : tpl
      );
      return templatesStore.find((tpl) => tpl.template_key === key);
    });

    const { container } = render(
      <MemoryRouter>
        <EmailTemplatesPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /email notifications & templates/i })
      ).toBeInTheDocument();
    });

    const subjectInput = screen.getByLabelText(/email subject/i);
    await user.clear(subjectInput);
    await user.type(subjectInput, 'Sign-in alert for ');
    await user.click(screen.getByRole('button', { name: '{{full_name}}' }));
    expect(subjectInput).toHaveValue('Sign-in alert for {{full_name}}');

    await user.click(screen.getByRole('button', { name: /^save template$/i }));
    await waitFor(() => {
      expect(screen.getByText(/login security alert template saved\./i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^preview$/i }));
    await waitFor(() => {
      expect(screen.getByText('Sign-in alert for Ada Lovelace')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^edit template$/i }));

    await user.type(screen.getByLabelText(/send test email/i), 'security@example.com');
    await user.click(screen.getByRole('button', { name: /^send test$/i }));

    await waitFor(() => {
      expect(screen.getByText('security@example.com')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^inspect$/i }));
    expect(screen.getByText(/hello ada lovelace, sign-in detected\./i)).toBeInTheDocument();
    await runAxe(container);

    await user.click(screen.getByRole('button', { name: /close dialog/i }));
    await user.click(screen.getByRole('button', { name: /reset to default/i }));

    await waitFor(() => {
      expect(screen.getByText(/reset to built-in default\./i)).toBeInTheDocument();
    });
  });
});
