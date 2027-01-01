// MB-789 (W-4): a plain request that meets a 429 says how long the server asked to wait, so its caller can wait.
import { ApiClient } from '../apiClient';

const answer = (retryAfter: string | null, headers = true) => jest.fn(async () => ({
  ok: false, status: 429, json: async () => ({ error: 'slow down' }),
  ...(headers ? { headers: { get: (n: string) => (n.toLowerCase() === 'retry-after' ? retryAfter : null) } } : {}),
}));
const client = (fetchImpl: unknown) => new ApiClient({
  baseUrl: 'http://s', getAccessToken: () => 'a', refresh: async () => null, fetchImpl: fetchImpl as typeof fetch,
});

it('carries the wait of the Retry-After header', async () => {
  await expect(client(answer('42')).post('/x', {})).resolves.toEqual({ ok: false, status: 429, retryAfterSec: 42, error: 'request failed (429)' });
});

it('a wait longer than the server ever names is held at its longest, a value that is no number at a minute', async () => {
  await expect(client(answer('99999')).post('/x', {})).resolves.toMatchObject({ retryAfterSec: 900 });
  await expect(client(answer('soon')).post('/x', {})).resolves.toMatchObject({ retryAfterSec: 60 });
});

it('no header: no number, as before', async () => {
  const plain = { ok: false, status: 429, error: 'request failed (429)' };
  await expect(client(answer(null)).post('/x', {})).resolves.toEqual(plain);
  await expect(client(answer(null, false)).post('/x', {})).resolves.toEqual(plain);
});
