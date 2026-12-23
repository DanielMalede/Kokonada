// Track 6 needs three things of the REST client that v1 had no call for (docs/contracts/http.md H-30…H-48):
// - extra headers (X-Step-Up-Token on H-38/39/42/46/47, Idempotency-Key on H-47);
// - a public call (signup, login, codes, reset) that sends no session token and never refreshes on its 401
//   (INVALID_CREDENTIALS is the route's answer, not a dead session); and a call under another bearer (the reset token
//   on H-37, the deletion receipt on H-48), which never refreshes either;
// - the error's typed code and its numbers (CODE_WRONG's triesLeft, SENDS_LIMITED's retryAfterSec) on any 4xx.
// The fake fetch is a small server: it records each request and answers from a table.

import { ApiClient } from '../../net/apiClient';

type Seen = { method: string; url: string; headers: Record<string, string>; body?: string };

function server(answers: Array<{ status: number; body?: unknown }>) {
  const seen: Seen[] = [];
  const fetchImpl = jest.fn(async (url: string, init: any) => {
    seen.push({ method: init.method, url, headers: init.headers, body: init.body });
    const a = answers.shift() ?? { status: 500 };
    return { status: a.status, ok: a.status >= 200 && a.status < 300, json: async () => a.body } as any;
  });
  return { seen, fetchImpl };
}

function client(fetchImpl: any, refresh = jest.fn(async () => 'fresh')) {
  const api = new ApiClient({ baseUrl: 'https://k.test', getAccessToken: () => 'held', refresh, fetchImpl });
  return { api, refresh };
}

describe('ApiClient.send — headers', () => {
  it('sends extra headers alongside the session bearer', async () => {
    const { seen, fetchImpl } = server([{ status: 202, body: { receipt: 'kdr_x' } }]);
    const { api } = client(fetchImpl);
    const r = await api.send('DELETE', '/api/auth/account', {
      body: { clientAt: '2026-12-17T10:00:00Z' },
      headers: { 'X-Step-Up-Token': 'su', 'Idempotency-Key': 'k-1' },
    });
    expect(r).toEqual({ ok: true, data: { receipt: 'kdr_x' } });
    expect(seen[0].headers).toEqual({
      'Content-Type': 'application/json', Authorization: 'Bearer held', 'X-Step-Up-Token': 'su', 'Idempotency-Key': 'k-1',
    });
  });

  it('a caller header never replaces the Authorization or the Content-Type', async () => {
    const { seen, fetchImpl } = server([{ status: 200, body: {} }]);
    const { api } = client(fetchImpl);
    await api.send('POST', '/x', { headers: { Authorization: 'Bearer evil', 'content-type': 'text/plain' } });
    expect(seen[0].headers.Authorization).toBe('Bearer held');
    expect(seen[0].headers['Content-Type']).toBe('application/json');
    expect(seen[0].headers['content-type']).toBeUndefined();
  });

  it('put sends PUT', async () => {
    const { seen, fetchImpl } = server([{ status: 200, body: { a: 1 } }]);
    const { api } = client(fetchImpl);
    expect(await api.put('/x', { b: 2 })).toEqual({ ok: true, data: { a: 1 } });
    expect(seen[0]).toMatchObject({ method: 'PUT', body: '{"b":2}' });
  });
});

describe('ApiClient.send — public and other-bearer calls', () => {
  it('a public call sends no Authorization and a 401 is the route\'s answer, never a refresh', async () => {
    const { seen, fetchImpl } = server([{ status: 401, body: { code: 'INVALID_CREDENTIALS' } }]);
    const { api, refresh } = client(fetchImpl);
    const r = await api.send('POST', '/api/auth/login', { body: { email: 'e', password: 'p' }, auth: 'none' });
    expect(r).toEqual({ ok: false, status: 401, code: 'INVALID_CREDENTIALS', error: 'request failed (401)' });
    expect(seen[0].headers.Authorization).toBeUndefined();
    expect(refresh).not.toHaveBeenCalled();
    expect(seen).toHaveLength(1);
  });

  it('a call under another bearer sends that token and never refreshes', async () => {
    const { seen, fetchImpl } = server([{ status: 401, body: { code: 'WRONG_TOKEN_TYPE' } }]);
    const { api, refresh } = client(fetchImpl);
    const r = await api.send('POST', '/api/auth/password/reset/confirm', { body: {}, auth: { bearer: 'reset-tok' } });
    expect(seen[0].headers.Authorization).toBe('Bearer reset-tok');
    expect(r).toMatchObject({ ok: false, status: 401, code: 'WRONG_TOKEN_TYPE' });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('an empty bearer is refused before anything is sent', async () => {
    const { seen, fetchImpl } = server([]);
    const { api } = client(fetchImpl);
    const r = await api.send('GET', '/api/auth/account/deletion-status', { auth: { bearer: '' } });
    expect(r).toEqual({ ok: false, error: 'no token' });
    expect(seen).toHaveLength(0);
  });
});

describe('ApiClient.send — typed errors', () => {
  it('CODE_WRONG carries triesLeft', async () => {
    const { fetchImpl } = server([{ status: 400, body: { code: 'CODE_WRONG', triesLeft: 3 } }]);
    const { api } = client(fetchImpl);
    expect(await api.send('POST', '/api/auth/verify', { auth: 'none', body: {} }))
      .toEqual({ ok: false, status: 400, code: 'CODE_WRONG', triesLeft: 3, error: 'request failed (400)' });
  });

  it('SENDS_LIMITED carries retryAfterSec', async () => {
    const { fetchImpl } = server([{ status: 429, body: { code: 'SENDS_LIMITED', retryAfterSec: 30 } }]);
    const { api } = client(fetchImpl);
    expect(await api.send('POST', '/api/auth/code/resend', { auth: 'none', body: {} }))
      .toEqual({ ok: false, status: 429, code: 'SENDS_LIMITED', retryAfterSec: 30, error: 'request failed (429)' });
  });

  it('a non-number triesLeft or retryAfterSec is dropped; an unreadable error body leaves no code', async () => {
    const { fetchImpl } = server([
      { status: 400, body: { code: 'CODE_WRONG', triesLeft: '3', retryAfterSec: -1 } },
      { status: 409, body: '<html>' },
    ]);
    const { api } = client(fetchImpl);
    expect(await api.send('POST', '/a', { auth: 'none' })).toEqual({ ok: false, status: 400, code: 'CODE_WRONG', error: 'request failed (400)' });
    expect(await api.send('POST', '/b', { auth: 'none' })).toEqual({ ok: false, status: 409, error: 'request failed (409)' });
  });

  it('a session call\'s 4xx code (STEP_UP_REQUIRED, WRONG_PASSWORD) reaches the caller too', async () => {
    const { fetchImpl } = server([{ status: 400, body: { code: 'WRONG_PASSWORD' } }]);
    const { api } = client(fetchImpl);
    expect(await api.send('POST', '/api/auth/password/change', { body: {} }))
      .toMatchObject({ ok: false, status: 400, code: 'WRONG_PASSWORD' });
  });

  it('the v1 methods keep their answers', async () => {
    const { fetchImpl } = server([{ status: 404, body: { code: 'NOT_FOUND' } }]);
    const { api } = client(fetchImpl);
    expect(await api.get('/x')).toEqual({ ok: false, status: 404, error: 'request failed (404)' });
  });
});
