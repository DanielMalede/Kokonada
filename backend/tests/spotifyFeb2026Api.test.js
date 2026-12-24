'use strict';

// BE-590 / BE-591 / BE-592 — the Spotify Web API as it answers since the February 2026
// platform update (developer.spotify.com/documentation/web-api/references/changes/february-2026):
//   * GET /search: `limit` max 10 (was 50); a larger limit answers 400 "Invalid limit".
//   * GET|PUT|POST|DELETE /playlists/{id}/tracks removed (403); /playlists/{id}/items replaces it.
//   * a playlist entry holds its object under `item` (was `track`).
// The fake below is stateful and behaves like that API: it pages a real catalog by offset, refuses
// what Spotify refuses, and records every request so the call volume is asserted, not assumed.

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID     = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios');
jest.mock('../app/models/User', () => ({
  updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  findById: jest.fn(),
}));

const axios   = require('axios');
const spotify = require('../app/services/spotify');

const B = 'https://api.spotify.com/v1';
const SECRET_TOKEN = 'tok-SECRET-never-logged';

function httpError(status, message) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data: { error: { status, message } }, headers: {} },
  });
}

// A fake Spotify Web API (Development Mode, post February 2026).
function makeFakeSpotify({ catalogSize = 200, playlistItems = {} } = {}) {
  const requests = [];
  const playlistBodies = {};
  const catalog = (q) => Array.from({ length: catalogSize }, (_, i) => ({
    id: `${q.replace(/[^a-z]/gi, '')}-${i}`, uri: `spotify:track:${q.replace(/[^a-z]/gi, '')}${i}`, name: `t${i}`, type: 'track',
  }));
  axios.get.mockImplementation(async (url, cfg = {}) => {
    const params = cfg.params || {};
    requests.push({ method: 'GET', url, params });
    if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
    if (url === `${B}/search`) {
      const limit = params.limit === undefined ? 5 : Number(params.limit);
      if (!(limit >= 1 && limit <= 10)) throw httpError(400, 'Invalid limit');
      const offset = Number(params.offset || 0);
      if (params.type === 'playlist') {
        return { data: { playlists: { items: Object.keys(playlistItems).slice(offset, offset + limit).map((id) => ({ id })) } } };
      }
      return { data: { tracks: { items: catalog(params.q).slice(offset, offset + limit) } } };
    }
    const m = url.match(/^https:\/\/api\.spotify\.com\/v1\/playlists\/([^/]+)\/(tracks|items)/);
    if (m) {
      if (m[2] === 'tracks') throw httpError(403, 'Forbidden');
      const all = playlistItems[m[1]] || [];
      const limit = Number(params.limit ?? 100);
      if (!(limit >= 1 && limit <= 100)) throw httpError(400, 'Invalid limit');
      return { data: { items: all.slice(0, limit).map((t) => ({ added_at: '2026-01-01T00:00:00Z', is_local: false, item: t })), next: null } };
    }
    if (url.startsWith(`${B}/me/playlists`)) {
      return { data: { items: Object.keys(playlistItems).map((id) => ({ id })), next: null } };
    }
    throw httpError(404, 'Not found');
  });
  axios.put.mockImplementation(async (url, body) => {
    requests.push({ method: 'PUT', url, body });
    const m = url.match(/^https:\/\/api\.spotify\.com\/v1\/playlists\/([^/]+)\/(tracks|items)$/);
    if (m && m[2] === 'tracks') throw httpError(403, 'Forbidden');
    if (m) { playlistBodies[decodeURIComponent(m[1])] = body.uris; return { data: { snapshot_id: 's1' } }; }
    throw httpError(404, 'Not found');
  });
  return { requests, playlistBodies };
}

function rateLimited(retryAfterSec, reason) {
  return Object.assign(new Error('Request failed with status code 429'), {
    response: {
      status: 429, headers: retryAfterSec === undefined ? {} : { 'retry-after': String(retryAfterSec) },
      data: { error: reason ? { status: 429, message: 'Too many requests', reason } : { status: 429, message: 'API rate limit exceeded' } },
    },
  });
}

let warnSpy;
beforeEach(() => {
  jest.clearAllMocks();
  spotify._resetProcessState();
  warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('BE-590 · discovery search under the 10-item search limit', () => {
  it('fills a 60-track discovery request for three genres without ever sending limit > 10', async () => {
    const fake = makeFakeSpotify();
    const out = await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop', 'rock', 'soul'], limit: 60 });

    const searches = fake.requests.filter((r) => r.url === `${B}/search`);
    for (const r of searches) expect(r.params.limit).toBeLessThanOrEqual(10);
    expect(out).toHaveLength(60);
    expect(new Set(out.map((t) => t.id)).size).toBe(60);
    // Modest volume: 20 per genre at 10 a page is two pages per genre.
    expect(searches.length).toBeLessThanOrEqual(6);
  });

  it('pages with offset when one query form must yield more than a page', async () => {
    const fake = makeFakeSpotify();
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 25 });
    const offsets = fake.requests.filter((r) => r.url === `${B}/search`).map((r) => r.params.offset || 0);
    expect(offsets).toEqual([0, 10, 20]);
  });

  it('a narrow mood query that runs dry falls through to the broad genre query', async () => {
    const fake = makeFakeSpotify({ catalogSize: 4 }); // every query form holds only four tracks
    const out = await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], mood_keywords: ['happy'], limit: 10 });
    expect(out.length).toBeGreaterThan(4);
    const searches = fake.requests.filter((r) => r.url === `${B}/search`);
    expect(searches.length).toBeLessThanOrEqual(4);
  });

  it('logs a rejected search once, with its status and endpoint only — no query, no token', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw httpError(400, 'Invalid limit');
    });
    const out = await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop', 'rock'], mood_keywords: ['happy'], limit: 20 });
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['jazz'], limit: 20 });

    expect(out).toEqual([]);
    const lines = warnSpy.mock.calls.map((c) => c.join(' ')).filter((l) => l.includes('/search'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/400/);
    expect(lines[0]).not.toMatch(/pop|rock|happy|jazz|SECRET|Invalid limit/);
  });

  it('a 429 is not logged as a rejection (the rate-limit abort owns it)', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw rateLimited(1);
    });
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 1 }).catch(() => {});
    expect(warnSpy.mock.calls.map((c) => c.join(' ')).filter((l) => l.includes('/search'))).toHaveLength(0);
  });

  it('clamps the vibe-playlist search to 10 whatever perQuery is asked', async () => {
    const fake = makeFakeSpotify({ playlistItems: { p1: [], p2: [] } });
    const ids = await spotify.searchVibePlaylists(SECRET_TOKEN, ['beast mode'], { perQuery: 25 });
    expect(ids).toEqual(['p1', 'p2']);
    for (const r of fake.requests) expect(r.params.limit).toBeLessThanOrEqual(10);
  });
});

describe('BE-591 · vibe-playlist items from /playlists/{id}/items, shape `item`', () => {
  it('reads tracks from the items endpoint and the `item` field', async () => {
    const fake = makeFakeSpotify({ playlistItems: {
      p1: [{ id: 'a', uri: 'spotify:track:a', type: 'track' }, { id: 'b', uri: 'spotify:track:b', type: 'track' }],
      p2: [{ id: 'b', uri: 'spotify:track:b', type: 'track' }, null, { id: 'c', uri: 'spotify:track:c', type: 'track' }],
    } });
    const tracks = await spotify.getVibePlaylistTracks(SECRET_TOKEN, ['p1', 'p2'], { limit: 10 });
    expect(tracks.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(fake.requests.some((r) => r.url.endsWith('/tracks'))).toBe(false);
  });

  it('fetchVibeDiscovery sources from playlists end to end on the current API', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    makeFakeSpotify({ playlistItems: { p1: [{ id: 'a', type: 'track' }, { id: 'b', type: 'track' }] } });
    const out = await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['metal'], playlist_queries: ['beast mode'] }, { limit: 2 });
    delete process.env.VIBE_PLAYLIST_SOURCING;
    expect(out.map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('logs a rejected playlist read once, with status and endpoint template only', async () => {
    axios.get.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    await spotify.getVibePlaylistTracks(SECRET_TOKEN, ['secretPlaylistId1', 'secretPlaylistId2'], { limit: 10 });
    const lines = warnSpy.mock.calls.map((c) => c.join(' ')).filter((l) => l.includes('/playlists/'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/403/);
    expect(lines[0]).toMatch(/\/playlists\/\{id\}\/items/);
    expect(lines[0]).not.toMatch(/secretPlaylistId|SECRET/);
  });
});

describe('BE-591 · taste-path playlist reads on the current API', () => {
  it('paginatePlaylistTracks reads /items and the `item` field', async () => {
    const fake = makeFakeSpotify({ playlistItems: { p1: [{ id: 'a', type: 'track' }] } });
    const tracks = await spotify.paginatePlaylistTracks(SECRET_TOKEN);
    expect(tracks.map((t) => t.id)).toEqual(['a']);
    expect(tracks[0].addedAt).toBe('2026-01-01T00:00:00Z');
    expect(fake.requests.some((r) => r.url.includes('/tracks'))).toBe(false);
  });
});

describe('BE-592 · a 403 on a granted scope is an endpoint rejection, not a reconnect', () => {
  const FUTURE = () => Date.now() + 3_600_000;
  function makeUser(scopes) {
    return {
      _id: 'u1', spotifyScopes: scopes, spotifyToken: { blob: 'b' },
      getToken: () => ({ accessToken: 'good', refreshToken: 'r', expiresAt: FUTURE() }),
    };
  }
  const forbidden = (message) => jest.fn().mockRejectedValue(
    Object.assign(httpError(403, message), { op: 'PUT /playlists/{id}/items' }),
  );

  it('with the required scope granted, a plain 403 is typed endpoint_rejected and never says reconnect', async () => {
    const user = makeUser('streaming playlist-modify-private');
    const err = await spotify.withFreshToken(user, forbidden('Forbidden'), { requiredScope: 'playlist-modify-private' }).catch((e) => e);
    expect(err).toMatchObject({ statusCode: 403, code: 'endpoint_rejected', op: 'PUT /playlists/{id}/items' });
    expect(err.message).toMatch(/endpoint rejected/i);
    expect(err.message).not.toMatch(/reconnect/i);
  });

  it('with the scope missing from the grant, the 403 stays insufficient_scope (reconnect)', async () => {
    const user = makeUser('streaming');
    const err = await spotify.withFreshToken(user, forbidden('Forbidden'), { requiredScope: 'playlist-modify-private' }).catch((e) => e);
    expect(err).toMatchObject({ statusCode: 403, code: 'insufficient_scope' });
  });

  it('Spotify naming the scope wins over the stored grant', async () => {
    const user = makeUser('playlist-modify-private');
    const err = await spotify.withFreshToken(user, forbidden('Insufficient client scope'), { requiredScope: 'playlist-modify-private' }).catch((e) => e);
    expect(err).toMatchObject({ code: 'insufficient_scope' });
  });
});

// BE-593 — the Like path on /me/library. Since the February 2026 update PUT|DELETE /me/tracks and
// GET /me/tracks/contains are removed (403); PUT|DELETE /me/library and GET /me/library/contains
// replace them. Per developer.spotify.com/documentation/web-api/reference/save-library-items,
// remove-library-items and check-library-contains: no body, `uris` is a comma-separated query
// parameter of Spotify URIs, at most 40 per request; saving and removing need user-library-modify,
// the contains check needs user-library-read.
// A Spotify track id is exactly 22 base-62 characters; T makes one from a readable label.
const T = (label) => String(label).padStart(22, 'x');

function makeFakeLibrary({ saved = [] } = {}) {
  const library = new Set(saved);
  const requests = [];
  const urisOf = (cfg) => {
    const raw = cfg?.params?.uris;
    if (typeof raw !== 'string' || raw === '') throw httpError(400, 'Missing required field: uris');
    const uris = raw.split(',');
    if (uris.length > 40) throw httpError(400, 'Too many URIs: maximum 40');
    for (const u of uris) if (!/^spotify:track:[0-9A-Za-z]{22}$/.test(u)) throw httpError(400, 'Invalid URI');
    return uris;
  };
  const removedTracks = (url) => /\/me\/(tracks|tracks\/contains)$/.test(url);
  axios.put.mockImplementation(async (url, body, cfg) => {
    requests.push({ method: 'PUT', url, body, cfg });
    if (removedTracks(url)) throw httpError(403, 'Forbidden');
    if (url === `${B}/me/library`) {
      if (body !== undefined && body !== null) throw httpError(400, 'Unexpected body');
      urisOf(cfg).forEach((u) => library.add(u));
      return { data: '' };
    }
    throw httpError(404, 'Not found');
  });
  axios.delete.mockImplementation(async (url, cfg) => {
    requests.push({ method: 'DELETE', url, cfg });
    if (removedTracks(url)) throw httpError(403, 'Forbidden');
    if (url === `${B}/me/library`) {
      if (cfg?.data !== undefined) throw httpError(400, 'Unexpected body');
      urisOf(cfg).forEach((u) => library.delete(u));
      return { data: '' };
    }
    throw httpError(404, 'Not found');
  });
  axios.get.mockImplementation(async (url, cfg) => {
    requests.push({ method: 'GET', url, cfg });
    if (removedTracks(url)) throw httpError(403, 'Forbidden');
    if (url === `${B}/me/library/contains`) return { data: urisOf(cfg).map((u) => library.has(u)) };
    throw httpError(404, 'Not found');
  });
  return { library, requests };
}

describe('BE-593 · Like path on /me/library', () => {
  const ids = (n, p = 'id') => Array.from({ length: n }, (_, i) => T(`${p}${i}`));

  it('the fake behaves like Spotify: the old /me/tracks paths answer 403', async () => {
    makeFakeLibrary();
    await expect(axios.put(`${B}/me/tracks`, { ids: ['a'] })).rejects.toMatchObject({ response: { status: 403 } });
    await expect(axios.delete(`${B}/me/tracks`, { data: { ids: ['a'] } })).rejects.toMatchObject({ response: { status: 403 } });
    await expect(axios.get(`${B}/me/tracks/contains`, { params: { ids: 'a' } })).rejects.toMatchObject({ response: { status: 403 } });
  });

  it('saveTracks saves track URIs through PUT /me/library with no body, then areTracksSaved sees them', async () => {
    const fake = makeFakeLibrary();
    await spotify.saveTracks(SECRET_TOKEN, [T('a1'), T('b2')]);
    expect([...fake.library]).toEqual([`spotify:track:${T('a1')}`, `spotify:track:${T('b2')}`]);
    const put = fake.requests.find((r) => r.method === 'PUT');
    expect(put.url).toBe(`${B}/me/library`);
    expect(put.body).toBeUndefined();
    expect(put.cfg.params.uris).toBe(`spotify:track:${T('a1')},spotify:track:${T('b2')}`);
    expect(put.cfg.headers.Authorization).toBe(`Bearer ${SECRET_TOKEN}`);
    expect(await spotify.areTracksSaved(SECRET_TOKEN, [T('a1'), T('zz'), T('b2')])).toEqual({ [T('a1')]: true, [T('zz')]: false, [T('b2')]: true });
  });

  it('removeSavedTracks removes through DELETE /me/library with the URIs in the query, not a body', async () => {
    const fake = makeFakeLibrary({ saved: [`spotify:track:${T('a1')}`, `spotify:track:${T('b2')}`] });
    await spotify.removeSavedTracks(SECRET_TOKEN, [T('a1')]);
    expect([...fake.library]).toEqual([`spotify:track:${T('b2')}`]);
    const del = fake.requests.find((r) => r.method === 'DELETE');
    expect(del.url).toBe(`${B}/me/library`);
    expect(del.cfg.data).toBeUndefined();
    expect(del.cfg.params.uris).toBe(`spotify:track:${T('a1')}`);
  });

  it('batches saves and removes at the documented 40 URIs per request (120 ids -> 3 calls)', async () => {
    const fake = makeFakeLibrary();
    await spotify.saveTracks(SECRET_TOKEN, ids(120));
    expect(fake.requests.filter((r) => r.method === 'PUT').map((r) => r.cfg.params.uris.split(',').length)).toEqual([40, 40, 40]);
    expect(fake.library.size).toBe(120);
    await spotify.removeSavedTracks(SECRET_TOKEN, ids(81));
    expect(fake.requests.filter((r) => r.method === 'DELETE').map((r) => r.cfg.params.uris.split(',').length)).toEqual([40, 40, 1]);
    expect(fake.library.size).toBe(39);
  });

  it('areTracksSaved checks 40 per request and answers every id it was given up to the cap', async () => {
    const fake = makeFakeLibrary({ saved: [`spotify:track:${T('id5')}`, `spotify:track:${T('id95')}`] });
    const out = await spotify.areTracksSaved(SECRET_TOKEN, ids(100));
    expect(fake.requests.filter((r) => r.method === 'GET').map((r) => r.cfg.params.uris.split(',').length)).toEqual([40, 40, 20]);
    expect(Object.keys(out)).toHaveLength(100);
    expect(out[T('id5')]).toBe(true);
    expect(out[T('id95')]).toBe(true);
    expect(out[T('id6')]).toBe(false);
  });

  it('bounds the request volume: at most 200 ids are checked per call', async () => {
    const fake = makeFakeLibrary();
    const out = await spotify.areTracksSaved(SECRET_TOKEN, ids(500));
    expect(fake.requests.filter((r) => r.method === 'GET')).toHaveLength(5);
    expect(Object.keys(out)).toHaveLength(200);
  });

  it('no-ops without calling Spotify on empty input', async () => {
    const fake = makeFakeLibrary();
    await spotify.saveTracks(SECRET_TOKEN, []);
    await spotify.removeSavedTracks(SECRET_TOKEN, [null, '']);
    expect(await spotify.areTracksSaved(SECRET_TOKEN, [])).toEqual({});
    expect(fake.requests).toHaveLength(0);
  });

  it('only track ids reach the URI list: an id carrying a comma or another URI type is dropped', async () => {
    const fake = makeFakeLibrary();
    await spotify.saveTracks(SECRET_TOKEN, [T('ok1'), 'x,spotify:artist:Z', 'spotify:artist:Z', 'bad id']);
    expect([...fake.library]).toEqual([`spotify:track:${T('ok1')}`]);
  });

  it('accepts a full spotify:track: URI as well as a bare id', async () => {
    const fake = makeFakeLibrary();
    await spotify.saveTracks(SECRET_TOKEN, [`spotify:track:${T('u1')}`, T('u2')]);
    expect([...fake.library]).toEqual([`spotify:track:${T('u1')}`, `spotify:track:${T('u2')}`]);
  });

  it('tags a rejected call with its endpoint template, never the ids or the token', async () => {
    axios.put.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    axios.delete.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    axios.get.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    const e1 = await spotify.saveTracks(SECRET_TOKEN, [T('a')]).catch((e) => e);
    const e2 = await spotify.removeSavedTracks(SECRET_TOKEN, [T('a')]).catch((e) => e);
    const e3 = await spotify.areTracksSaved(SECRET_TOKEN, [T('a')]).catch((e) => e);
    expect([e1.op, e2.op, e3.op]).toEqual(['PUT /me/library', 'DELETE /me/library', 'GET /me/library/contains']);
  });

  describe('a 403 with the library scope granted is an endpoint rejection, not a reconnect', () => {
    const FUTURE = () => Date.now() + 3_600_000;
    const makeUser = (scopes) => ({
      _id: 'u1', spotifyScopes: scopes, spotifyToken: { blob: 'b' },
      getToken: () => ({ accessToken: 'good', refreshToken: 'r', expiresAt: FUTURE() }),
    });
    const reject403 = () => {
      axios.put.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
      axios.delete.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
      axios.get.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    };

    it('save and remove, via the scope the controller passes', async () => {
      reject403();
      const user = makeUser('user-library-modify user-library-read');
      const e1 = await spotify.withFreshToken(user, (t) => spotify.saveTracks(t, [T('a')]), spotify.LIBRARY_WRITE_SCOPE).catch((e) => e);
      const e2 = await spotify.withFreshToken(user, (t) => spotify.removeSavedTracks(t, [T('a')]), spotify.LIBRARY_WRITE_SCOPE).catch((e) => e);
      expect(e1).toMatchObject({ statusCode: 403, code: 'endpoint_rejected', op: 'PUT /me/library' });
      expect(e2).toMatchObject({ statusCode: 403, code: 'endpoint_rejected', op: 'DELETE /me/library' });
      expect(e1.message).not.toMatch(/reconnect/i);
    });

    it('contains, with user-library-read', async () => {
      reject403();
      const user = makeUser('user-library-read');
      const err = await spotify.withFreshToken(user, (t) => spotify.areTracksSaved(t, [T('a')]), spotify.LIBRARY_READ_SCOPE).catch((e) => e);
      expect(err).toMatchObject({ code: 'endpoint_rejected', op: 'GET /me/library/contains' });
    });

    it('a user whose grant lacks the scope still gets insufficient_scope (reconnect)', async () => {
      reject403();
      const user = makeUser('streaming');
      const err = await spotify.withFreshToken(user, (t) => spotify.saveTracks(t, [T('a')]), spotify.LIBRARY_WRITE_SCOPE).catch((e) => e);
      expect(err).toMatchObject({ code: 'insufficient_scope' });
    });
  });
});

describe('BE-593 · the Like controllers', () => {
  const controller = require('../app/controllers/integrationsController');
  const FUTURE = () => Date.now() + 3_600_000;
  const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); r.end = jest.fn(() => r); return r; };
  const user = (scopes) => ({
    _id: 'u1', spotifyScopes: scopes, spotifyToken: { blob: 'b' },
    getToken: () => ({ accessToken: 'good', refreshToken: 'r', expiresAt: FUTURE() }),
  });
  const User = require('../app/models/User');
  const withUser = (scopes) => { User.findById.mockResolvedValue(user(scopes)); };

  it('save on a granted scope that Spotify rejects reaches next() as a 403 endpoint_rejected, not a 409 reconnect', async () => {
    withUser('user-library-modify user-library-read');
    axios.put.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    const r = res(); const next = jest.fn();
    await controller.saveSpotifyTracks({ user: { _id: 'u1' }, body: { ids: [T('a')] } }, r, next);
    expect(r.status).not.toHaveBeenCalledWith(409);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'endpoint_rejected', statusCode: 403 }));
  });

  it('save with the scope missing from the grant is still the 409 reconnect_required', async () => {
    withUser('streaming');
    axios.put.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    const r = res(); const next = jest.fn();
    await controller.saveSpotifyTracks({ user: { _id: 'u1' }, body: { ids: [T('a')] } }, r, next);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ reason: 'reconnect_required' }));
  });

  it('remove and the heart-state read pass their own scope and return the real answers', async () => {
    withUser('user-library-modify user-library-read');
    const fake = makeFakeLibrary({ saved: [`spotify:track:${T('a')}`, `spotify:track:${T('b')}`] });
    const r1 = res(); const n1 = jest.fn();
    await controller.removeSpotifyTracks({ user: { _id: 'u1' }, body: { ids: [T('a')] } }, r1, n1);
    expect(r1.status).toHaveBeenCalledWith(204);
    const r2 = res();
    await controller.getSpotifyTracksSaved({ user: { _id: 'u1' }, query: { ids: `${T('a')},${T('b')}` } }, r2, jest.fn());
    expect(r2.json).toHaveBeenCalledWith({ saved: { [T('a')]: false, [T('b')]: true } });
    expect([...fake.library]).toEqual([`spotify:track:${T('b')}`]);
  });

  it('a rejected heart-state read on a granted user is not a reconnect', async () => {
    withUser('user-library-read');
    axios.get.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    const r = res(); const next = jest.fn();
    await controller.getSpotifyTracksSaved({ user: { _id: 'u1' }, query: { ids: T('a') } }, r, next);
    expect(r.status).not.toHaveBeenCalledWith(409);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'endpoint_rejected' }));
  });
});

describe('CMP-590-1 · no call that always fails', () => {
  it('drops Spotify-owned playlists from the search result: their items always answer 404', async () => {
    const itemReads = [];
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      if (url === `${B}/search`) {
        return { data: { playlists: { items: [
          { id: 'editorial1', owner: { id: 'spotify' } },
          { id: 'user1', owner: { id: 'someone' } },
          null,
          { id: 'noowner' },
        ] } } };
      }
      const m = url.match(/\/playlists\/([^/]+)\/items/);
      if (m) { itemReads.push(m[1]); return { data: { items: [{ item: { id: `t-${m[1]}`, type: 'track' } }], next: null } }; }
      throw httpError(404, 'Not found');
    });
    const ids = await spotify.searchVibePlaylists(SECRET_TOKEN, ['beast mode']);
    expect(ids).toEqual(['user1', 'noowner']);
    await spotify.getVibePlaylistTracks(SECRET_TOKEN, ids, { limit: 10 });
    expect(itemReads).toEqual(['user1', 'noowner']);
  });

  it('after /recommendations answers 404, it is not called again in this process', async () => {
    const fake = makeFakeSpotify();
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 5 });
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['rock'], limit: 5 });
    await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['soul'] }, { limit: 5 });
    expect(fake.requests.filter((r) => r.url === `${B}/recommendations`)).toHaveLength(1);
    expect(fake.requests.filter((r) => r.url === `${B}/search`).length).toBeGreaterThanOrEqual(3);
  });

  it('after /recommendations answers 403, it is not called again either', async () => {
    let calls = 0;
    axios.get.mockImplementation(async (url, cfg = {}) => {
      if (url === `${B}/recommendations`) { calls += 1; throw httpError(403, 'Forbidden'); }
      return { data: { tracks: { items: [{ id: `x${cfg.params.q}` }] } } };
    });
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 1 });
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 1 });
    expect(calls).toBe(1);
  });

  it('a transient failure (500) does not mark /recommendations unavailable', async () => {
    let calls = 0;
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) { calls += 1; throw httpError(500, 'boom'); }
      return { data: { tracks: { items: [] } } };
    });
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 1 }).catch(() => {});
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 1 }).catch(() => {});
    expect(calls).toBe(2);
  });
});

describe('CMP-590-2 · a 429 ends the discovery pass', () => {
  const searchOnly = () => axios.get.mock.calls.filter(([u]) => u === `${B}/search`).length;

  it('one 429 on the first search: no further Spotify call, the playlist pass and the genre top-up included', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw rateLimited(120);
    });
    const out = await spotify.fetchVibeDiscovery(
      SECRET_TOKEN,
      { seed_genres: ['pop', 'rock', 'soul'], playlist_queries: ['beast mode', 'calm'] },
      { limit: 20 },
    );
    delete process.env.VIBE_PLAYLIST_SOURCING;
    expect(out).toEqual([]);
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it('a 429 mid-pass keeps what was gathered and makes no later call', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/search`) return { data: { playlists: { items: [{ id: 'p1', owner: { id: 'u' } }, { id: 'p2', owner: { id: 'u' } }] } } };
      if (url === `${B}/playlists/p1/items`) return { data: { items: [{ item: { id: 'a', type: 'track' } }], next: null } };
      if (url === `${B}/playlists/p2/items`) throw rateLimited(30);
      throw httpError(404, 'Not found');
    });
    const out = await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop'], playlist_queries: ['beast mode'] }, { limit: 10 });
    delete process.env.VIBE_PLAYLIST_SOURCING;
    expect(out.map((t) => t.id)).toEqual(['a']);
    expect(axios.get.mock.calls.map(([u]) => u)).toEqual([`${B}/search`, `${B}/playlists/p1/items`, `${B}/playlists/p2/items`]);
  });

  it('the genre search stops at the first 429: one search for three genres', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw rateLimited(5);
    });
    await expect(spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop', 'rock', 'soul'], limit: 30 }))
      .rejects.toMatchObject({ code: 'spotify_rate_limited' });
    expect(searchOnly()).toBe(1);
  });

  it('marks discovery unavailable for the Retry-After the 429 carried', async () => {
    const now = 1_800_000_000_000;
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw rateLimited(120);
    });
    await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop'] }, { limit: 5 });
    expect(spotify.artistGenresAvailable()).toBe(false);
    spy.mockReturnValue(now + 119_000);
    expect(spotify.artistGenresAvailable()).toBe(false);
    spy.mockReturnValue(now + 121_000);
    expect(spotify.artistGenresAvailable()).toBe(true);
  });

  it('a QUOTA_EXCEEDED 429 is one call, then the pass stops', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw rateLimited(3600, 'QUOTA_EXCEEDED');
    });
    await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop', 'rock'] }, { limit: 20 });
    expect(searchOnly()).toBe(1);
    expect(spotify.artistGenresAvailable()).toBe(false);
  });

  it('a plain 429 is not retried inside discovery either: Retry-After is not waited out', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw rateLimited(1);
    });
    await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop'] }, { limit: 5 });
    expect(searchOnly()).toBe(1);
  });

  it('logs nothing that carries a query, an id or the token', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      throw rateLimited(10);
    });
    await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['secretgenre'] }, { limit: 5 });
    const all = [...warnSpy.mock.calls, ...console.info.mock.calls].map((c) => c.join(' ')).join('\n');
    expect(all).not.toMatch(/secretgenre|SECRET/);
  });
});

describe('CMP-590-3 · one write per user action', () => {
  const controller = require('../app/controllers/integrationsController');
  const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); r.end = jest.fn(() => r); return r; };
  const User = require('../app/models/User');
  beforeEach(() => {
    User.findById.mockResolvedValue({
      _id: 'u1', spotifyScopes: 'user-library-modify user-library-read', spotifyToken: { blob: 'b' },
      getToken: () => ({ accessToken: 'good', refreshToken: 'r', expiresAt: Date.now() + 3_600_000 }),
    });
  });
  const idsOf = (n) => Array.from({ length: n }, (_, i) => T(`id${i}`));

  it.each([['saveSpotifyTracks'], ['removeSpotifyTracks']])('%s answers 400 above 40 ids and sends nothing to Spotify', async (name) => {
    const fake = makeFakeLibrary();
    const r = res(); const next = jest.fn();
    await controller[name]({ user: { _id: 'u1' }, body: { ids: idsOf(41) } }, r, next);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringMatching(/40/) }));
    expect(fake.requests).toHaveLength(0);
    expect(next).not.toHaveBeenCalled();
  });

  it.each([['saveSpotifyTracks'], ['removeSpotifyTracks']])('%s accepts exactly 40 ids as a single request', async (name) => {
    const fake = makeFakeLibrary();
    const r = res();
    await controller[name]({ user: { _id: 'u1' }, body: { ids: idsOf(40) } }, r, jest.fn());
    expect(r.status).toHaveBeenCalledWith(204);
    expect(fake.requests).toHaveLength(1);
  });
});

describe('NEW-1 · a 429 on /search pauses every track search, in this run and in the next', () => {
  const { translateToSpotify } = require('../app/services/crossPlatform');
  const tracksOf = (n) => Array.from({ length: n }, (_, i) => ({ name: `Song ${i}`, artist: `Artist ${i}`, provider: 'other' }));
  const searches = () => axios.get.mock.calls.filter(([u]) => u === `${B}/search`).length;
  const rateLimitAll = (retryAfter = 120) => axios.get.mockImplementation(async () => { throw rateLimited(retryAfter); });

  it('searchTrackUri: after one 429 it returns null without a request until Retry-After has passed', async () => {
    const now = 1_800_000_000_000;
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    rateLimitAll(120);
    expect(await spotify.searchTrackUri(SECRET_TOKEN, { title: 'A', artist: 'B' })).toBeNull();
    expect(searches()).toBe(1); // the 429 itself stops the other query forms
    expect(await spotify.searchTrackUri(SECRET_TOKEN, { title: 'C', artist: 'D' })).toBeNull();
    spy.mockReturnValue(now + 119_000);
    expect(await spotify.searchTrackUri(SECRET_TOKEN, { title: 'C', artist: 'D' })).toBeNull();
    expect(searches()).toBe(1);
    spy.mockReturnValue(now + 121_000);
    axios.get.mockImplementation(async () => ({ data: { tracks: { items: [{ id: 'h', uri: 'spotify:track:h', name: 'C', artists: [{ name: 'D' }] }] } } }));
    expect(await spotify.searchTrackUri(SECRET_TOKEN, { title: 'C', artist: 'D' })).toMatchObject({ uri: 'spotify:track:h' });
    expect(searches()).toBe(2);
  });

  it('the pause is its own marker: it does not need the /artists gate, and a reset of the gate clears both', async () => {
    rateLimitAll(60);
    await spotify.searchTrackUri(SECRET_TOKEN, { title: 'A', artist: 'B' });
    expect(spotify.searchPaused()).toBe(true);
    spotify._resetArtistGenresCache();
    expect(spotify.searchPaused()).toBe(false);
  });

  it('translateToSpotify, one worker: a 429 on track 1 means no further /search in the run (11 tracks missed)', async () => {
    rateLimitAll(120);
    const out = await translateToSpotify(tracksOf(12), SECRET_TOKEN, { concurrency: 1 });
    expect(searches()).toBe(1);
    expect(out).toMatchObject({ translated: 0, missed: 12 });
  });

  it('translateToSpotify, four workers: only the first burst is in flight; none starts after the 429, in this run or the next', async () => {
    rateLimitAll(120);
    const out = await translateToSpotify(tracksOf(40), SECRET_TOKEN);
    expect(searches()).toBeLessThanOrEqual(4);
    expect(out.translated).toBe(0);
    const before = searches();
    await translateToSpotify(tracksOf(40).map((t) => ({ ...t, name: `Other ${t.name}` })), SECRET_TOKEN);
    expect(searches()).toBe(before);
  });

  it('translateToSpotify stops on a custom searchFn too when the pause is set, and still serves spotify tracks', async () => {
    rateLimitAll(120);
    await spotify.searchTrackUri(SECRET_TOKEN, { title: 'A', artist: 'B' });
    const searchFn = jest.fn();
    const out = await translateToSpotify([{ uri: 'spotify:track:keep', name: 'k' }, ...tracksOf(3)], SECRET_TOKEN, { searchFn });
    expect(searchFn).not.toHaveBeenCalled();
    expect(out.tracks.map((t) => t.uri)).toEqual(['spotify:track:keep']);
  });
});

describe('NEW-2 · a short Retry-After never shortens a longer pause', () => {
  it('markDiscoveryUnavailable keeps the later of the current and the new deadline', () => {
    const now = 1_800_000_000_000;
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    spotify.markDiscoveryUnavailable(120_000);
    spotify.markDiscoveryUnavailable(10_000);
    spy.mockReturnValue(now + 119_000);
    expect(spotify.artistGenresAvailable()).toBe(false);
    spy.mockReturnValue(now + 121_000);
    expect(spotify.artistGenresAvailable()).toBe(true);
  });

  it('a longer one extends it', () => {
    const now = 1_800_000_000_000;
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    spotify.markDiscoveryUnavailable(10_000);
    spotify.markDiscoveryUnavailable(120_000);
    spy.mockReturnValue(now + 119_000);
    expect(spotify.artistGenresAvailable()).toBe(false);
  });
});

describe('NEW-4 · searchTrackUri re-checks the pause between its query forms', () => {
  it('a 200 with no hit on one call that overlaps a 429 on another sends no further form after the pause', async () => {
    let releaseA;
    const gateA = new Promise((resolve) => { releaseA = resolve; });
    const queries = [];
    axios.get.mockImplementation(async (url, cfg) => {
      queries.push(cfg.params.q);
      if (cfg.params.q.includes('Bee')) throw rateLimited(120);
      await gateA; // call A's first form is in flight while B's 429 lands
      return { data: { tracks: { items: [] } } }; // 200, no hit: A would go on to its next form
    });
    const a = spotify.searchTrackUri(SECRET_TOKEN, { title: 'Ay', artist: 'Ar' });
    const b = spotify.searchTrackUri(SECRET_TOKEN, { title: 'Bee', artist: 'Br' });
    expect(await b).toBeNull();
    expect(spotify.searchPaused()).toBe(true);
    releaseA();
    expect(await a).toBeNull();
    expect(queries).toHaveLength(2); // A's first form and B's first form, nothing after the pause
  });
});

describe('NEW-5 · the /artists 403 cache never shortens a longer pause', () => {
  it('a 403 that lands after a 24 h rate-limit pause was set keeps the 24 h pause', async () => {
    const now = 1_800_000_000_000;
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    axios.get.mockImplementation(async () => { await gate; throw httpError(403, 'Forbidden'); });
    const pending = spotify.getArtistsGenres(SECRET_TOKEN, ['a1']); // the gate was open when it started
    spotify.markDiscoveryUnavailable(86_400_000); // a 429 elsewhere pauses discovery for a day meanwhile
    release();
    expect(await pending).toEqual({});
    spy.mockReturnValue(now + 2 * 3_600_000);
    expect(spotify.artistGenresAvailable()).toBe(false);
  });

  it('a 403 with no longer pause still caches for one hour', async () => {
    const now = 1_800_000_000_000;
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    axios.get.mockImplementation(async () => { throw httpError(403, 'Forbidden'); });
    await spotify.getArtistsGenres(SECRET_TOKEN, ['a1']);
    spy.mockReturnValue(now + 3_599_000);
    expect(spotify.artistGenresAvailable()).toBe(false);
    spy.mockReturnValue(now + 3_601_000);
    expect(spotify.artistGenresAvailable()).toBe(true);
  });
});

describe('R3 F-1 · a track id is exactly 22 base-62 characters', () => {
  it('refuses an id that is shorter or longer, and sends only the valid ones', async () => {
    const fake = makeFakeLibrary();
    const ok = 'a'.repeat(22);
    await spotify.saveTracks(SECRET_TOKEN, ['a'.repeat(21), ok, 'a'.repeat(23), `spotify:track:${'b'.repeat(23)}`, `spotify:track:${'c'.repeat(21)}`, 'short']);
    expect([...fake.library]).toEqual([`spotify:track:${ok}`]);
    expect(fake.requests).toHaveLength(1);
  });

  it('a list with no valid id sends nothing, for save, remove and the check', async () => {
    const fake = makeFakeLibrary();
    await spotify.saveTracks(SECRET_TOKEN, ['a'.repeat(23)]);
    await spotify.removeSavedTracks(SECRET_TOKEN, ['a'.repeat(21)]);
    expect(await spotify.areTracksSaved(SECRET_TOKEN, ['x'])).toEqual({});
    expect(fake.requests).toHaveLength(0);
  });
});

describe('R3 F-2 · Spotify\'s own error text stays on the server', () => {
  const DETAIL = 'SPOTIFY-RAW-DETAIL-do-not-send-to-client';
  const makeUser = (scopes) => ({
    _id: 'u1', spotifyScopes: scopes, spotifyToken: { blob: 'b' },
    getToken: () => ({ accessToken: 'good', refreshToken: 'r', expiresAt: Date.now() + 3_600_000 }),
  });
  const forbidden = () => jest.fn().mockRejectedValue(Object.assign(httpError(403, DETAIL), { op: 'PUT /me/library' }));

  it('withFreshToken: neither typed 403 carries the text in its message; the body stays on spotifyError', async () => {
    const granted = await spotify.withFreshToken(makeUser('user-library-modify'), forbidden(), spotify.LIBRARY_WRITE_SCOPE).catch((e) => e);
    const missing = await spotify.withFreshToken(makeUser('streaming'), forbidden(), spotify.LIBRARY_WRITE_SCOPE).catch((e) => e);
    expect(granted.code).toBe('endpoint_rejected');
    expect(missing.code).toBe('insufficient_scope');
    for (const e of [granted, missing]) {
      expect(e.message).not.toContain(DETAIL);
      expect(e.spotifyError).toMatchObject({ error: { message: DETAIL } });
    }
  });

  it('the Like controllers\' 409 and the error handler\'s 403 body never hold the text', async () => {
    const controller = require('../app/controllers/integrationsController');
    const errorHandler = require('../app/middleware/errorHandler');
    const User = require('../app/models/User');
    const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); r.end = jest.fn(() => r); return r; };
    axios.put.mockImplementation(async () => { throw httpError(403, DETAIL); });

    User.findById.mockResolvedValue(makeUser('streaming'));
    const r1 = res();
    await controller.saveSpotifyTracks({ user: { _id: 'u1' }, body: { ids: [T('a')] } }, r1, jest.fn());
    expect(r1.status).toHaveBeenCalledWith(409);
    expect(JSON.stringify(r1.json.mock.calls)).not.toContain(DETAIL);

    User.findById.mockResolvedValue(makeUser('user-library-modify'));
    const next = jest.fn();
    await controller.saveSpotifyTracks({ user: { _id: 'u1' }, body: { ids: [T('a')] } }, res(), next);
    const r2 = res();
    errorHandler(next.mock.calls[0][0], { originalUrl: '/x', method: 'PUT' }, r2, jest.fn());
    expect(r2.status).toHaveBeenCalledWith(403);
    expect(JSON.stringify(r2.json.mock.calls)).not.toContain(DETAIL);
  });
});

describe('RA-1 · Retry-After parsing', () => {
  const NOW = 1_800_000_000_000;
  // the pause a 429 with this header sets, read from the typed error
  const pauseFor = async (header) => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const err = rateLimited(undefined);
    if (header !== undefined) err.response.headers = { 'retry-after': header };
    axios.get.mockImplementation(async () => { throw err; });
    const out = await spotify.searchVibePlaylists(SECRET_TOKEN, ['q']).catch((e) => e);
    return out.retryAfterMs;
  };

  it('a finite value of 0 or more is that many seconds, with a 1 s floor', async () => {
    expect(await pauseFor('0')).toBe(1000);
    expect(await pauseFor('1')).toBe(1000);
    expect(await pauseFor('30')).toBe(30_000);
    expect(await pauseFor(' 45 ')).toBe(45_000);
  });

  it('an HTTP-date is read as Date.parse(h) - Date.now(), floored at 1 s', async () => {
    expect(await pauseFor(new Date(NOW + 90_000).toUTCString())).toBe(90_000);
    expect(await pauseFor(new Date(NOW - 60_000).toUTCString())).toBe(1000);
  });

  it('a missing, negative or unreadable header is one hour', async () => {
    expect(await pauseFor(undefined)).toBe(3_600_000);
    expect(await pauseFor('-5')).toBe(3_600_000);
    expect(await pauseFor('soon')).toBe(3_600_000);
  });

  it('is capped at 24 hours, a number or a date', async () => {
    expect(await pauseFor('9999999')).toBe(86_400_000);
    expect(await pauseFor(new Date(NOW + 5 * 86_400_000).toUTCString())).toBe(86_400_000);
  });
});

describe('RA-8 · a pause is clamped to 24 hours on read', () => {
  it('after a backward clock step, the pause cannot outlast 24 h from now (both markers)', async () => {
    const T0 = 1_800_000_000_000;
    const spy = jest.spyOn(Date, 'now').mockReturnValue(T0);
    spotify.markDiscoveryUnavailable(86_400_000);
    axios.get.mockImplementation(async () => { throw rateLimited(86_400); });
    await spotify.searchVibePlaylists(SECRET_TOKEN, ['q']).catch(() => {});
    expect(spotify.searchPaused()).toBe(true);

    const stepped = T0 - 10 * 3_600_000; // the clock moved back ten hours
    spy.mockReturnValue(stepped);
    expect(spotify.artistGenresAvailable()).toBe(false); // clamps to stepped + 24 h
    expect(spotify.searchPaused()).toBe(true);
    spy.mockReturnValue(stepped + 24 * 3_600_000 + 1000);
    expect(spotify.artistGenresAvailable()).toBe(true);
    expect(spotify.searchPaused()).toBe(false);
  });
});

describe('RA-5 · a 429 mid-pass keeps what was gathered, de-duplicated and capped', () => {
  const track = (id) => ({ id, uri: `spotify:track:${id}`, type: 'track' });

  it('genre-only pass: the first genre\'s tracks are served when the second 429s', async () => {
    axios.get.mockImplementation(async (url, cfg = {}) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      if (/genre:"rock"|rock/.test(cfg.params.q) && !/pop/.test(cfg.params.q)) throw rateLimited(60);
      return { data: { tracks: { items: [track('p1'), track('p2'), track('p1'), track('p3')] } } };
    });
    const out = await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop', 'rock'] }, { limit: 2 });
    expect(out.map((t) => t.id)).toEqual(['p1', 'p2']);
  });

  it('playlist pass then genre top-up: a 429 in the top-up merges its partial into the pool, de-duplicated and capped', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation(async (url, cfg = {}) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      if (url === `${B}/search` && cfg.params.type === 'playlist') return { data: { playlists: { items: [{ id: 'pl', owner: { id: 'u' } }] } } };
      if (url === `${B}/playlists/pl/items`) return { data: { items: [{ item: track('a') }], next: null } };
      if (cfg.params.q.includes('rock')) throw rateLimited(60);
      return { data: { tracks: { items: [track('a'), track('b'), track('c')] } } };
    });
    const out = await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop', 'rock'], playlist_queries: ['x'] }, { limit: 3 });
    delete process.env.VIBE_PLAYLIST_SOURCING;
    expect(out.map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('RA-13 · the playlist pass hands back what it gathered when a playlist read gets a 429', () => {
  const track = (id) => ({ id, uri: `spotify:track:${id}`, type: 'track' });
  const urls = () => axios.get.mock.calls.map(([u]) => u.replace(B, ''));
  afterEach(() => { delete process.env.VIBE_PLAYLIST_SOURCING; });

  it('a 429 on the third playlist: the first two playlists\' tracks are served, de-duplicated, with no later call and no genre top-up', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/search`) return { data: { playlists: { items: ['p1', 'p2', 'p3', 'p4'].map((id) => ({ id, owner: { id: 'u' } })) } } };
      if (url === `${B}/playlists/p1/items`) return { data: { items: [{ item: track('a') }, { item: track('b') }], next: null } };
      if (url === `${B}/playlists/p2/items`) return { data: { items: [{ item: track('b') }, { item: track('c') }], next: null } };
      if (url === `${B}/playlists/p3/items`) throw rateLimited(90);
      throw httpError(404, 'Not found');
    });
    const out = await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop'], playlist_queries: ['x'] }, { limit: 10 });
    expect(out.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(urls()).toEqual(['/search', '/playlists/p1/items', '/playlists/p2/items', '/playlists/p3/items']);
    expect(spotify.artistGenresAvailable()).toBe(false);
    expect(spotify.searchPaused()).toBe(true);
  });

  it('a 429 on the first playlist read with nothing gathered returns [] and stops', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/search`) return { data: { playlists: { items: [{ id: 'p1', owner: { id: 'u' } }, { id: 'p2', owner: { id: 'u' } }] } } };
      throw rateLimited(90);
    });
    expect(await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop'], playlist_queries: ['x'] }, { limit: 10 })).toEqual([]);
    expect(urls()).toEqual(['/search', '/playlists/p1/items']);
  });

  it('the result never exceeds the limit', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/search`) return { data: { playlists: { items: ['p1', 'p2'].map((id) => ({ id, owner: { id: 'u' } })) } } };
      if (url === `${B}/playlists/p1/items`) return { data: { items: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ item: track(id) })), next: null } };
      throw rateLimited(90);
    });
    const out = await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop'], playlist_queries: ['x'] }, { limit: 3 });
    expect(out.map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('a 429 on the second playlist search stops the pass: no playlist is read from the first one\'s ids', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    let searches = 0;
    axios.get.mockImplementation(async (url) => {
      if (url === `${B}/search`) {
        searches += 1;
        if (searches === 2) throw rateLimited(90);
        return { data: { playlists: { items: [{ id: 'p1', owner: { id: 'u' } }] } } };
      }
      return { data: { items: [{ item: track('a') }], next: null } };
    });
    expect(await spotify.fetchVibeDiscovery(SECRET_TOKEN, { seed_genres: ['pop'], playlist_queries: ['x', 'y'] }, { limit: 10 })).toEqual([]);
    expect(urls()).toEqual(['/search', '/search']);
  });
});

// RA-29 / SEC-R6-4: two states that look alike and are not. "Artist tags unavailable" is the /artists 403
// (the app's tier does not serve genres): untagged tracks cost nothing when the listener has no taste to
// filter by. "Discovery paused" is a 429 or a stalled request: Spotify asked for quiet, so nothing is sent.
describe('RA-29 · artist tags unavailable is not discovery paused', () => {
  const forbidden = () => axios.get.mockRejectedValue(httpError(403, 'Forbidden'));

  it('a /artists 403 marks the tags unavailable and does NOT pause discovery', async () => {
    forbidden();
    await expect(spotify.getArtistsGenres(SECRET_TOKEN, ['a1'])).resolves.toEqual({});
    expect(spotify.artistTagsAvailable()).toBe(false);
    expect(spotify.discoveryPaused()).toBe(false);
    expect(spotify.artistGenresAvailable()).toBe(false); // the combined gate keeps its meaning
  });

  it('a pause (markDiscoveryUnavailable) pauses discovery and leaves the tags available', () => {
    spotify.markDiscoveryUnavailable(60_000);
    expect(spotify.discoveryPaused()).toBe(true);
    expect(spotify.artistTagsAvailable()).toBe(true);
    expect(spotify.artistGenresAvailable()).toBe(false);
  });

  it('while discovery is paused getArtistsGenres sends nothing', async () => {
    spotify.markDiscoveryUnavailable(60_000);
    await expect(spotify.getArtistsGenres(SECRET_TOKEN, ['a1'])).resolves.toEqual({});
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('SEC-R6-4: a 429 on /artists with Retry-After 3600 pauses discovery and searches, and still throws as before', async () => {
    axios.get.mockRejectedValue(rateLimited(3600));
    await expect(spotify.getArtistsGenres(SECRET_TOKEN, ['a1'])).rejects.toMatchObject({ response: { status: 429 } });
    expect(spotify.discoveryPaused()).toBe(true);
    expect(spotify.searchPaused()).toBe(true);
    expect(spotify.artistTagsAvailable()).toBe(true);
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now + 3_500_000);
    expect(spotify.discoveryPaused()).toBe(true);
    Date.now.mockReturnValue(now + 3_700_000);
    expect(spotify.discoveryPaused()).toBe(false);
  });

  it('SEC-R6-4: a 429 on /artists with no readable Retry-After pauses for the one-hour default', async () => {
    axios.get.mockRejectedValue(rateLimited(undefined));
    await expect(spotify.getArtistsGenres(SECRET_TOKEN, ['a1'])).rejects.toMatchObject({ response: { status: 429 } });
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now + 3_500_000);
    expect(spotify.discoveryPaused()).toBe(true);
  });

  it('the process-state reset clears both', async () => {
    forbidden();
    await spotify.getArtistsGenres(SECRET_TOKEN, ['a1']);
    spotify.markDiscoveryUnavailable(60_000);
    spotify._resetProcessState();
    expect(spotify.artistTagsAvailable()).toBe(true);
    expect(spotify.discoveryPaused()).toBe(false);
  });
});
