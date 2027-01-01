// MB-802: the general limit answers 429 with Retry-After and no code (http.md): the wait reaches the caller.
import { ApiClient } from '../apiClient';

const client = (status: number, header: string | null, body: unknown = { error: 'x' }) => new ApiClient({
  baseUrl: 'https://k.test', getAccessToken: () => 't', refresh: async () => 't',
  fetchImpl: (async () => ({ status, ok: false, headers: { get: (n: string) => (n.toLowerCase() === 'retry-after' ? header : null) }, json: async () => body })) as never,
});

it('a 429 without a code carries the wait of its header, on every kind of call', async () => {
  expect(await client(429, '412').get('/x')).toMatchObject({ ok: false, status: 429, retryAfterSec: 412 });
  expect(await client(429, '412').send('GET', '/x')).toMatchObject({ ok: false, status: 429, retryAfterSec: 412 });
});
it('the number in the body comes first; a header that is no number is a minute; no header and another status give none', async () => {
  expect(await client(429, '412', { code: 'RATE_LIMITED', retryAfterSec: 7 }).send('GET', '/x')).toMatchObject({ retryAfterSec: 7 });
  expect(await client(429, 'soon').send('GET', '/x')).toMatchObject({ retryAfterSec: 60 });
  for (const c of [client(429, null), client(500, '412')]) expect(await c.send('GET', '/x')).not.toHaveProperty('retryAfterSec');
});
