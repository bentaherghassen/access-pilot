import {
  ApiError,
  apiRequest,
  projectsApi,
  setStoredOrganizationId,
  setStoredTokens,
} from '../services/apiClient';

describe('apiClient', () => {
  beforeEach(() => {
    setStoredTokens(null);
    setStoredOrganizationId(null);
    vi.restoreAllMocks();
  });

  it('attaches X-Request-ID, Authorization, and X-Organization-Id for org-scoped requests', async () => {
    setStoredTokens({ access_token: 'access-123', refresh_token: 'refresh-456' });
    setStoredOrganizationId('org-uuid-1');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ items: [], total: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const res = await projectsApi.list({ page: 1, page_size: 20 });
    expect(res.total).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/projects?page=1&page_size=20');
    expect(init.headers.Authorization).toBe('Bearer access-123');
    expect(init.headers['X-Organization-Id']).toBe('org-uuid-1');
    expect(init.headers['X-Request-ID']).toBeTruthy();
  });

  it('parses structured FastAPI error envelopes into ApiError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Input validation failed.',
            details: [{ field: 'base_url', message: 'Public domain required' }],
            request_id: 'req-backend-9',
          },
        }),
        {
          status: 422,
          headers: {
            'Content-Type': 'application/json',
            'X-Request-ID': 'req-backend-9',
          },
        }
      )
    );

    await expect(apiRequest('/websites', { method: 'POST', body: {} })).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Input validation failed.',
      requestId: 'req-backend-9',
      details: [{ field: 'base_url', message: 'Public domain required' }],
    });
  });

  it('refreshes tokens once on 401 and retries the original request', async () => {
    setStoredTokens({ access_token: 'expired-token', refresh_token: 'valid-refresh' });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ access_token: 'fresh-token', refresh_token: 'rotated-refresh' }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'user-1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const me = await apiRequest('/users/me');
    expect(me.id).toBe('user-1');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toContain('/auth/refresh');
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer fresh-token');
  });

  it('maps AbortError into a REQUEST_TIMEOUT ApiError', async () => {
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(abortErr);

    let caught;
    try {
      await apiRequest('/health/live', { auth: false, timeoutMs: 10 });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught.code).toBe('REQUEST_TIMEOUT');
    expect(caught.status).toBe(408);
  });
});
