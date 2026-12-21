import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_USER = {
  id: 'user-1',
  email: 'engineer@example.com',
  full_name: 'Ada Lovelace',
  is_email_verified: true,
};

const MOCK_ORG = {
  id: 'org-1',
  name: 'Acme Accessibility',
  slug: 'acme-a11y',
  role: 'owner',
};

const MOCK_FINDINGS = [
  {
    id: 'finding-a',
    audit_id: 'audit-1',
    website_id: 'site-1',
    fingerprint: 'fp-a',
    rule_id: 'image-alt',
    rule_version: 'axe-core-4.10',
    result_category: 'automated_violation',
    impact: 'critical',
    description: 'Images must have alternate text for screen readers.',
    help_text: 'Images must have alternate text',
    help_url: 'https://dequeuniversity.com/rules/axe/4.10/image-alt',
    wcag_tags: ['wcag2a', 'wcag111'],
    page_url: 'https://example.com/',
    target_selector: 'img.hero-banner',
    affected_nodes_count: 1,
    review_status: 'open',
    assigned_to_user_id: null,
    first_seen_at: '2026-01-15T10:25:00Z',
    evidence: [
      {
        id: 'ev-1',
        html_snippet: '<img class="hero-banner" src="/hero.png">',
        failure_summary: 'Fix any of the following: Element does not have an alt attribute',
      },
    ],
  },
  {
    id: 'finding-aa',
    audit_id: 'audit-1',
    website_id: 'site-1',
    fingerprint: 'fp-aa',
    rule_id: 'color-contrast',
    rule_version: 'axe-core-4.10',
    result_category: 'automated_violation',
    impact: 'serious',
    description: 'Text contrast must meet WCAG 2 AA minimum threshold.',
    help_text: 'Elements must meet minimum color contrast',
    help_url: 'https://dequeuniversity.com/rules/axe/4.10/color-contrast',
    wcag_tags: ['wcag22aa', 'wcag143'],
    page_url: 'https://example.com/pricing',
    target_selector: 'p.muted-note',
    affected_nodes_count: 2,
    review_status: 'open',
    assigned_to_user_id: null,
    first_seen_at: '2026-01-15T10:26:00Z',
    evidence: [],
  },
  {
    id: 'finding-aaa',
    audit_id: 'audit-1',
    website_id: 'site-1',
    fingerprint: 'fp-aaa',
    rule_id: 'color-contrast-enhanced',
    rule_version: 'axe-core-4.10',
    result_category: 'needs_review',
    impact: 'moderate',
    description: 'Text contrast meets Level AA but not enhanced Level AAA 7:1.',
    help_text: 'Elements must meet enhanced contrast ratio',
    help_url: 'https://dequeuniversity.com/rules/axe/4.10/color-contrast-enhanced',
    wcag_tags: ['wcag2aaa', 'wcag146'],
    page_url: 'https://example.com/docs',
    target_selector: 'span.caption',
    affected_nodes_count: 1,
    review_status: 'open',
    assigned_to_user_id: null,
    first_seen_at: '2026-01-15T10:27:00Z',
    evidence: [],
  },
];

async function mockAuthenticatedApi(page) {
  let findingsStore = MOCK_FINDINGS.map((item) => ({ ...item }));
  let apiKeysStore = [];

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();

    if (path === '/api/v1/auth/login' && method === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: MOCK_USER,
          tokens: { access_token: 'e2e-access', refresh_token: 'e2e-refresh' },
        }),
      });
    }

    if (path === '/api/v1/users/me') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_USER),
      });
    }

    if (path === '/api/v1/organizations') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [MOCK_ORG],
          total: 1,
          page: 1,
          page_size: 100,
          total_pages: 1,
        }),
      });
    }

    if (path === '/api/v1/organizations/org-1/memberships') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'mem-1',
              user_id: MOCK_USER.id,
              user_full_name: MOCK_USER.full_name,
              user_email: MOCK_USER.email,
              role: 'owner',
              created_at: '2026-01-01T00:00:00Z',
            },
          ],
          total: 1,
          page: 1,
          page_size: 100,
          total_pages: 1,
        }),
      });
    }

    if (path === '/api/v1/projects') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], total: 1, page: 1, page_size: 20, total_pages: 1 }),
      });
    }

    if (path === '/api/v1/websites') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'site-1',
              name: 'Example Portal',
              base_url: 'https://example.com',
              authorization_status: 'confirmed',
            },
          ],
          total: 1,
          page: 1,
          page_size: 100,
          total_pages: 1,
        }),
      });
    }

    if (path === '/api/v1/audits') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], total: 0, page: 1, page_size: 20, total_pages: 0 }),
      });
    }

    if (path === '/api/v1/findings' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: findingsStore,
          total: findingsStore.length,
          page: 1,
          page_size: 20,
          total_pages: 1,
        }),
      });
    }

    if (path.startsWith('/api/v1/findings/') && method === 'PATCH') {
      const findingId = path.split('/').pop();
      const body = req.postDataJSON();
      findingsStore = findingsStore.map((item) =>
        item.id === findingId
          ? {
              ...item,
              review_status: body.review_status || item.review_status,
              assigned_to_user_id: body.unassign
                ? null
                : body.assigned_to_user_id || item.assigned_to_user_id,
            }
          : item
      );
      const updated = findingsStore.find((item) => item.id === findingId);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(updated),
      });
    }

    if (path === '/api/v1/api-keys' && method === 'GET') {
      const status = url.searchParams.get('status');
      const filtered = apiKeysStore.filter((item) => {
        if (status === 'active') return !item.revoked_at;
        if (status === 'revoked') return Boolean(item.revoked_at);
        return true;
      });
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: filtered,
          total: filtered.length,
          page: 1,
          page_size: 20,
          total_pages: filtered.length ? 1 : 0,
        }),
      });
    }

    if (path === '/api/v1/api-keys' && method === 'POST') {
      const body = req.postDataJSON();
      const created = {
        id: `key-${apiKeysStore.length + 1}`,
        name: body.name,
        key_prefix: 'ap_live_e2e1',
        plaintext_key: 'ap_live_e2e1_secret_integration_key',
        scopes: body.scopes,
        last_used_at: null,
        expires_at: body.expires_at
          ? body.expires_at
          : body.expires_in_days
            ? '2027-03-15T00:00:00Z'
            : null,
        revoked_at: null,
      };
      apiKeysStore = [created, ...apiKeysStore];
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(created),
      });
    }

    if (path.startsWith('/api/v1/api-keys/') && method === 'DELETE') {
      const keyId = path.split('/').pop();
      apiKeysStore = apiKeysStore.map((item) =>
        item.id === keyId ? { ...item, revoked_at: '2026-12-15T15:05:00Z' } : item
      );
      return route.fulfill({ status: 204, body: '' });
    }

    if (path === '/api/v1/email-templates' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            template_key: 'login_alert',
            name: 'Login Security Alert',
            description: 'Sent automatically when a user signs in.',
            subject: 'New sign-in to your {{app_name}} account',
            html_body: '<p>Hello {{full_name}}, signed in from {{ip_address}}.</p>',
            text_body: 'Hello {{full_name}}, signed in from {{ip_address}}.',
            is_active: true,
            is_customized: false,
            variables: ['app_name', 'full_name', 'email', 'ip_address'],
            updated_at: null,
          },
          {
            template_key: 'password_reset',
            name: 'Password Recovery',
            description: 'Sent on forgot password requests.',
            subject: 'Reset your {{app_name}} password',
            html_body: '<p>Reset token: {{token}}</p>',
            text_body: 'Reset token: {{token}}',
            is_active: true,
            is_customized: false,
            variables: ['app_name', 'full_name', 'action_url', 'token'],
            updated_at: null,
          },
        ]),
      });
    }

    if (path === '/api/v1/email-templates/logs' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'mail-log-1',
              organization_id: 'org-1',
              template_key: 'login_alert',
              recipient_email: 'engineer@example.com',
              subject: 'New sign-in to your AccessPilot account',
              provider: 'local_outbox',
              status: 'queued_local',
              preview_text: 'Hello Accessibility Engineer, your account was signed in to.',
              error_message: null,
              created_at: '2026-12-16T22:30:00Z',
            },
          ],
          total: 1,
          page: 1,
          page_size: 15,
          total_pages: 1,
        }),
      });
    }

    if (path.startsWith('/api/v1/email-templates/') && method === 'PUT') {
      const body = req.postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          template_key: 'login_alert',
          name: 'Login Security Alert',
          description: 'Sent automatically when a user signs in.',
          subject: body.subject,
          html_body: body.html_body,
          text_body: body.text_body,
          is_active: body.is_active,
          is_customized: true,
          variables: ['app_name', 'full_name', 'email', 'ip_address'],
          updated_at: '2026-12-16T22:32:00Z',
        }),
      });
    }

    if (path.endsWith('/preview') && method === 'POST') {
      const body = req.postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          template_key: 'login_alert',
          subject: body.subject.replace('{{app_name}}', 'AccessPilot'),
          html_body: body.html_body,
          text_body: body.text_body,
        }),
      });
    }

    if (path.endsWith('/test') && method === 'POST') {
      const body = req.postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          message: `Test email dispatched to ${body.recipient_email}.`,
          template_key: 'login_alert',
          recipient_email: body.recipient_email,
          provider: 'local_outbox',
          status: 'queued_local',
        }),
      });
    }

    return route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not mocked' } }),
    });
  });
}

test.describe('AccessPilot E2E & WCAG 2.2 AA Browser Checks', () => {
  test('landing page renders cleanly with zero real-browser axe-core violations', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: /make every digital experience accessible/i })
    ).toBeVisible();
    await expect(page.getByText(/automated scans detect/i)).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('login, dashboard overview, WCAG criteria level filtering, and finding triage work end-to-end', async ({
    page,
  }) => {
    await mockAuthenticatedApi(page);

    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('engineer@example.com');
    await page.getByLabel(/password/i).fill('Password1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: /acme accessibility overview/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /wcag audit completion/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /remediation status/i })).toBeVisible();
    await expect(page.locator('.recharts-wrapper')).toHaveCount(2);
    await expect(
      page.getByRole('heading', { name: /wcag 2\.2 aa compliance checklist/i })
    ).toBeVisible();
    await expect(page.getByText(/2 criteria with open findings/i)).toBeVisible();

    await page
      .getByRole('checkbox', { name: /mark 2\.5\.8 target size \(minimum\) verified/i })
      .check();
    await expect(page.getByText(/1 of 29 applicable criteria verified/i)).toBeVisible();
    await expect(page.getByText('3%', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /^audit runs$/i }).click();
    await expect(page.getByText(/0 recorded audit runs/i)).toBeVisible();
    await page.getByRole('button', { name: /^checklist$/i }).click();

    const dashboardAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(dashboardAxe.violations).toEqual([]);

    await page.getByRole('link', { name: /^findings$/i }).click();
    await expect(page).toHaveURL(/\/findings$/);
    await expect(page.getByText('image-alt', { exact: true })).toBeVisible();
    await expect(page.getByText('color-contrast', { exact: true })).toBeVisible();
    await expect(page.getByText('color-contrast-enhanced', { exact: true })).toBeVisible();

    // Verify WCAG 2.2 AA scan in Chromium on Findings page
    const findingsAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(findingsAxe.violations).toEqual([]);

    // Filter by WCAG Level AA
    const wcagFilter = page.getByLabel(/filter by wcag 2\.2 criteria level/i);
    await wcagFilter.selectOption('AA');
    await expect(page.getByText('color-contrast', { exact: true })).toBeVisible();
    await expect(page.getByText('image-alt', { exact: true })).toBeHidden();
    await expect(page.getByText('color-contrast-enhanced', { exact: true })).toBeHidden();

    // Filter by WCAG Level AAA
    await wcagFilter.selectOption('AAA');
    await expect(page.getByText('color-contrast-enhanced', { exact: true })).toBeVisible();
    await expect(page.getByText('color-contrast', { exact: true })).toBeHidden();

    // Reset to all and triage a finding via modal
    await wcagFilter.selectOption('');
    await expect(page.getByText('image-alt')).toBeVisible();

    await page
      .getByRole('button', { name: /^inspect$/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/review status/i).selectOption('triaged');
    await dialog.getByRole('button', { name: /save triage/i }).click();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('table').getByText('Triaged')).toBeVisible();
  });

  test('settings API keys view generates, reveals once, revokes keys, and passes WCAG 2.2 AA', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await mockAuthenticatedApi(page);

    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('engineer@example.com');
    await page.getByLabel(/password/i).fill('Password1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole('link', { name: /^settings$/i }).click();
    await expect(page).toHaveURL(/\/settings$/);

    await page.getByRole('tab', { name: /^api keys$/i }).click();
    await expect(page).toHaveURL(/\/settings\/api-keys$/);
    await expect(page.getByRole('heading', { name: /api keys & integrations/i })).toBeVisible();

    const apiKeysAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(apiKeysAxe.violations).toEqual([]);

    await page
      .getByRole('button', { name: /generate api key/i })
      .first()
      .click();
    const createDialog = page.getByRole('dialog');
    await createDialog.getByLabel(/integration name/i).fill('Jenkins Nightly');
    await createDialog.getByLabel(/^expiration$/i).selectOption('custom');
    await createDialog.getByLabel(/expiration date/i).fill('2028-06-30');
    await createDialog.getByRole('button', { name: /ci\/cd audit runner/i }).click();
    await createDialog.getByRole('checkbox', { name: /projects:read/i }).check();
    await createDialog.getByRole('button', { name: /^generate key$/i }).click();

    const revealDialog = page.getByRole('dialog');
    await expect(revealDialog.getByLabel(/api key for jenkins nightly/i)).toHaveValue(
      'ap_live_e2e1_secret_integration_key'
    );
    await expect(revealDialog.getByText('projects:read')).toBeVisible();

    await revealDialog.getByRole('button', { name: /copy key/i }).click();
    const copyToast = page
      .getByRole('status')
      .filter({ hasText: /api key for "jenkins nightly" copied to clipboard\./i });
    await expect(copyToast).toBeVisible();
    await expect(copyToast).toBeHidden({ timeout: 5000 });

    await revealDialog.getByRole('button', { name: /^done$/i }).click();

    await expect(page.getByRole('table').getByText('Jenkins Nightly')).toBeVisible();
    await expect(page.getByRole('table').getByText('projects:read')).toBeVisible();
    await expect(page.getByRole('table').getByText(/Jun 30, 2028/i)).toBeVisible();
    await page.getByRole('button', { name: /revoke api key jenkins nightly/i }).click();

    const revokeDialog = page.getByRole('dialog');
    await revokeDialog.getByRole('button', { name: /confirm revoke/i }).click();
    await expect(page.getByRole('table').getByText('Revoked')).toBeVisible();
  });

  test('sign-up validates 12-character non-common passwords with live feedback and passes WCAG 2.2 AA', async ({
    page,
  }) => {
    await page.goto('/register');

    await expect(page.getByPlaceholder('Ada Lovelace')).toBeVisible();
    await expect(page.getByPlaceholder('name@company.com')).toBeVisible();
    const passwordInput = page.getByPlaceholder('Create a 12+ character passphrase');
    await expect(passwordInput).toBeVisible();

    await passwordInput.fill('Password1234');
    await expect(page.getByText(/complete all rules below to continue/i)).toBeVisible();

    await passwordInput.fill('Kite-Harbor-9241');
    await expect(page.getByText(/strong password — all rules met/i)).toBeVisible();

    const registerAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(registerAxe.violations).toEqual([]);
  });

  test('settings Email Templates view edits templates, previews output, sends test emails, and passes WCAG 2.2 AA', async ({
    page,
  }) => {
    await mockAuthenticatedApi(page);

    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('engineer@example.com');
    await page.getByLabel(/password/i).fill('Password1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole('link', { name: /^settings$/i }).click();
    await page.getByRole('tab', { name: /^email templates$/i }).click();
    await expect(page).toHaveURL(/\/settings\/email-templates$/);
    await expect(
      page.getByRole('heading', { level: 2, name: /email notifications & templates/i })
    ).toBeVisible();

    const emailTemplatesAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(emailTemplatesAxe.violations).toEqual([]);

    const subjectInput = page.getByLabel(/email subject/i);
    await subjectInput.fill('Security Notice: Sign-in to {{app_name}}');
    await page.getByRole('button', { name: /^save template$/i }).click();
    await expect(
      page
        .getByRole('tabpanel', { name: 'Email Templates' })
        .getByRole('status')
        .filter({ hasText: /login security alert template saved\./i })
    ).toBeVisible();

    await page.getByRole('button', { name: /^preview$/i }).click();
    await expect(page.getByText('Security Notice: Sign-in to AccessPilot')).toBeVisible();

    await page.getByLabel(/send test email/i).fill('alerts@example.com');
    await page.getByRole('button', { name: /^send test$/i }).click();
    await expect(
      page
        .getByRole('tabpanel', { name: 'Email Templates' })
        .getByRole('status')
        .filter({ hasText: /test email dispatched to alerts@example\.com/i })
    ).toBeVisible();
  });
});
