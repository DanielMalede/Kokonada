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

let warnSpy;
beforeEach(() => {
  jest.clearAllMocks();
  spotify._resetLoggedRejections();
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

  it('a 429 is not logged as a rejection (withRetry owns it)', async () => {
    let n = 0;
    axios.get.mockImplementation(async (url, cfg) => {
      if (url === `${B}/recommendations`) throw httpError(404, 'Not found');
      n += 1;
      if (n === 1) throw httpError(429, 'rate');
      return { data: { tracks: { items: [{ id: `x${cfg.params.offset || 0}` }] } } };
    });
    await spotify.getRecommendations(SECRET_TOKEN, { seed_genres: ['pop'], limit: 1 });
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
