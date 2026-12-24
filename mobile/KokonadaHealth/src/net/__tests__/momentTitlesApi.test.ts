// BE-722 · H-12 as the phone reads it: one GET, every field checked, nothing else kept.
import { MomentsApi } from '../momentsApi';
import { ApiClient } from '../apiClient';
import { restHttpPort } from '../../app/services';

const ID = 'T000000000000000000001';
const reqs: string[] = [];
const api = (data: unknown, ok = true) => new MomentsApi({
  request: async (m: string, p: string) => { reqs.push(`${m} ${p}`); return ok ? { ok: true as const, status: 200, data } : { ok: false as const, status: 409, code: 'SPOTIFY_REFUSED', error: 'SPOTIFY_REFUSED' }; },
} as never);
const page = (tracks: unknown[], extra: Record<string, unknown> = {}) => ({ tracks, total: tracks.length, offset: 0, next: null, complete: true, retryAfterSec: null, tracksExpired: false, ...extra });

beforeEach(() => { reqs.length = 0; });

describe('MomentsApi.tracks', () => {
  it('asks GET /api/moments/:id/tracks with an offset and a limit, the id encoded', async () => {
    await api(page([])).tracks('a/b', 20, 10);
    expect(reqs).toEqual(['GET /api/moments/a%2Fb/tracks?offset=20&limit=10']);
    await api(page([])).tracks('m1');
    expect(reqs[1]).toBe('GET /api/moments/m1/tracks?offset=0&limit=20');
  });

  it('reads each field: a string title, string artists, a spotify:track uri, a Spotify cover URL; nothing else is kept', async () => {
    const r = await api(page([{ id: ID, title: 'Song', artists: ['A', 5, '', 'B'], uri: `spotify:track:${ID}`, art: 'https://i.scdn.co/image/ab67cover', popularity: 90, extra: { x: 1 } }])).tracks('m');
    expect(r.ok && r.data.tracks).toEqual([{ id: ID, title: 'Song', artists: ['A', 'B'], uri: `spotify:track:${ID}`, art: 'https://i.scdn.co/image/ab67cover' }]);
  });

  it.each([
    ['a foreign cover host', { art: 'https://evil.example/c.jpg' }],
    ['a data URL', { art: 'data:image/png;base64,AAAA' }],
    ['a user part', { art: 'https://i.scdn.co@evil.com/x' }],
    ['a backslash before an at sign', { art: 'https://i.scdn.co\\@evil.example/x' }],
    ['https with no slashes', { art: 'https:i.scdn.co/x' }],
  ])('%s is a null cover', async (_n, over) => {
    const r = await api(page([{ id: ID, title: 'S', artists: [], uri: null, ...over }])).tracks('m');
    expect(r.ok && r.data.tracks[0].art).toBeNull();
  });

  it('a title that is not a string, or empty, is null; a uri that is not a track uri is null; a row with no id is dropped', async () => {
    const r = await api(page([{ id: ID, title: 7, uri: 'https://x' }, { id: ID, title: '' }, { title: 'no id' }, null, 'x'])).tracks('m');
    expect(r.ok && r.data.tracks.map((t) => [t.title, t.uri])).toEqual([[null, null], [null, null]]);
  });

  it('the page numbers must be whole numbers, and only a literal true is complete', async () => {
    const ok = await api(page([], { total: 4, offset: 2, next: 3, complete: 'yes', retryAfterSec: 30 })).tracks('m');
    expect(ok.ok && ok.data).toMatchObject({ total: 4, offset: 2, next: 3, complete: false, retryAfterSec: 30 });
    for (const bad of [{ total: -1 }, { total: 1.5 }, { offset: 'x' }, { total: null }]) {
      const r = await api(page([], bad)).tracks('m');
      expect(r.ok).toBe(false);
    }
    expect((await api({ nope: 1 }).tracks('m')).ok).toBe(false);
  });

  it('a refusal passes through with its closed code', async () => {
    const r = await api(null, false).tracks('m');
    expect(r).toMatchObject({ ok: false, code: 'SPOTIFY_REFUSED' });
  });
});

// The port above already carries the code, so it cannot show one lost on the way: these run over the real REST client.
describe('MomentsApi.tracks over the real ApiClient: the refusal as the server sends it', () => {
  const over = (status: number, body: unknown) => new MomentsApi(restHttpPort(new ApiClient({
    baseUrl: 'http://test', getAccessToken: () => 'tok', refresh: async () => null,
    fetchImpl: (async () => ({ status, ok: status < 300, json: async () => JSON.parse(JSON.stringify(body)) })) as unknown as typeof fetch,
  })));

  it.each([
    [409, { code: 'RECONNECT_REQUIRED' }], [409, { code: 'SPOTIFY_NOT_CONNECTED' }], [409, { code: 'SPOTIFY_REFUSED' }], [502, { code: 'SPOTIFY_UNAVAILABLE' }],
    [404, { code: 'NOT_FOUND' }], [429, { code: 'RATE_LIMITED' }], [503, { code: 'SPOTIFY_BUSY', retryAfterSec: 30 }],
  ])('%i %j keeps its status, its code and its wait', async (status, body) => {
    expect(await over(status, body).tracks('m')).toEqual({ ok: false, status, ...body, error: expect.any(String) });
  });
});
