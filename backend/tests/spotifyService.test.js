process.env.SPOTIFY_CLIENT_ID     = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios');
// HX-2 H1: a refreshed token is stored by a compare-and-set on the prior blob, never user.save()
// (proven on real Mongo, disconnect race included, in spotifyRefreshAfterDisconnect.integration.test.js).
jest.mock('../app/models/User', () => ({
  updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  findById: jest.fn(),
}));
const axios   = require('axios');
const User    = require('../app/models/User');
const spotify = require('../app/services/spotify');

function makeUser(token) {
  return {
    _id: 'u1',
    _tok: token,
    spotifyToken: { blob: 'blob-0' },
    getToken: jest.fn(function () { return this._tok; }),
    setToken: jest.fn(function (_k, v) { this._tok = v; this.spotifyToken = { blob: `blob-${v.accessToken}` }; }),
    unmarkModified: jest.fn(),
    save:     jest.fn().mockResolvedValue(true),
  };
}

const FUTURE = () => Date.now() + 3_600_000; // 1h out — comfortably past the 5-min buffer

describe('withFreshToken', () => {
  beforeEach(() => jest.clearAllMocks());

  it('runs fn with a valid token and does not refresh on success', async () => {
    const user = makeUser({ accessToken: 'good', refreshToken: 'ref', expiresAt: FUTURE() });
    const fn = jest.fn().mockResolvedValue('ok');

    const result = await spotify.withFreshToken(user, fn);

    expect(fn).toHaveBeenCalledWith('good');
    expect(result).toBe('ok');
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('force-refreshes once and retries on a 401 (token expired right before the call)', async () => {
    const user = makeUser({ accessToken: 'stale', refreshToken: 'ref', expiresAt: FUTURE() });
    axios.post.mockResolvedValue({ data: { access_token: 'fresh', refresh_token: 'ref2', expires_in: 3600 } });
    const fn = jest.fn()
      .mockRejectedValueOnce(Object.assign(new Error('401'), { response: { status: 401 } }))
      .mockResolvedValueOnce('ok-after-refresh');

    const result = await spotify.withFreshToken(user, fn);

    expect(fn).toHaveBeenNthCalledWith(1, 'stale');
    expect(fn).toHaveBeenNthCalledWith(2, 'fresh');
    expect(axios.post).toHaveBeenCalledTimes(1); // one refresh, not one per attempt
    expect(user.setToken).toHaveBeenCalled();
    // Persisted over the token the refresh started from (HX-2 H1), not by saving a possibly stale doc.
    expect(User.updateOne).toHaveBeenCalledWith(
      { _id: 'u1', 'spotifyToken.blob': 'blob-0' },
      // BE-053: a successful refresh clears a revocation marker in the same compare-and-set write.
      { $set: { spotifyToken: { blob: 'blob-fresh' }, spotifyRevocationSuspectedAt: null } },
    );
    expect(user.save).not.toHaveBeenCalled();
    expect(result).toBe('ok-after-refresh');
  });

  it('maps a 403 to a typed insufficient_scope error (prompt reconnect)', async () => {
    const user = makeUser({ accessToken: 'good', refreshToken: 'ref', expiresAt: FUTURE() });
    const fn = jest.fn().mockRejectedValue(Object.assign(new Error('forbidden'), { response: { status: 403 } }));

    await expect(spotify.withFreshToken(user, fn))
      .rejects.toMatchObject({ code: 'insufficient_scope', statusCode: 403 });
  });

  it('surfaces Spotify\'s own 403 reason + raw body + the tagged op (diagnosable fail-open)', async () => {
    const user = makeUser({ accessToken: 'good', refreshToken: 'ref', expiresAt: FUTURE() });
    const body = { error: { status: 403, message: 'You cannot create a playlist for another user.' } };
    const fn = jest.fn().mockRejectedValue(
      Object.assign(new Error('forbidden'), { op: 'POST /users/{id}/playlists', response: { status: 403, data: body } }),
    );

    await expect(spotify.withFreshToken(user, fn)).rejects.toMatchObject({
      code: 'insufficient_scope',
      statusCode: 403,
      op: 'POST /users/{id}/playlists',
      spotifyError: body,
    });
    // R3 F-2: the message reaches the client, so Spotify's own text stays on `spotifyError` only.
    const typed = await spotify.withFreshToken(user, fn).catch((e) => e);
    expect(typed.message).not.toMatch(/You cannot create a playlist for another user/);
    expect(typed.spotifyError).toEqual(body);
  });

  it('rethrows non-401/403 errors unchanged', async () => {
    const user = makeUser({ accessToken: 'good', refreshToken: 'ref', expiresAt: FUTURE() });
    const err = Object.assign(new Error('boom'), { response: { status: 500 } });
    const fn = jest.fn().mockRejectedValue(err);

    await expect(spotify.withFreshToken(user, fn)).rejects.toBe(err);
  });
});

// BE-053 (CMP-139) S2 — a 400 invalid_grant marks the account (never purges), after a re-read of the
// stored blob: a refresh that lost a race to another refresh (or a reconnect) adopts the stored token.
describe('revocation marker on a refresh failure', () => {
  const PAST = () => Date.now() - 1000;
  const httpErr = (status, data) => Object.assign(new Error(`status ${status}`), { response: { status, data } });
  const leanRead = (blob) => ({ select: () => ({ lean: () => Promise.resolve(blob === undefined ? null : { spotifyToken: blob ? { blob } : null }) }) });

  beforeEach(() => {
    jest.clearAllMocks();
    User.updateOne.mockResolvedValue({ matchedCount: 1 });
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('invalid_grant over the same stored blob sets the marker by compare-and-set, then throws reconnect_required(revoked)', async () => {
    const user = makeUser({ accessToken: 'old', refreshToken: 'ref', expiresAt: PAST() });
    axios.post.mockRejectedValueOnce(httpErr(400, { error: 'invalid_grant' }));
    User.findById.mockReturnValueOnce(leanRead('blob-0'));

    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required', reason: 'revoked' });

    expect(User.updateOne).toHaveBeenCalledTimes(1);
    const [filter, update] = User.updateOne.mock.calls[0];
    expect(filter).toEqual({ _id: 'u1', 'spotifyToken.blob': 'blob-0', spotifyRevocationSuspectedAt: null });
    expect(Object.keys(update)).toEqual(['$set']);
    expect(Object.keys(update.$set)).toEqual(['spotifyRevocationSuspectedAt']);
    expect(update.$set.spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
  });

  it('racing refresh: invalid_grant while another refresh already stored a new blob adopts it and marks nothing', async () => {
    const user = makeUser({ accessToken: 'old', refreshToken: 'ref', expiresAt: PAST() });
    axios.post.mockRejectedValueOnce(httpErr(400, { error: 'invalid_grant' }));
    User.findById.mockReturnValueOnce(leanRead('blob-winner'));
    user.getToken.mockImplementation(function () {
      return this.spotifyToken?.blob === 'blob-winner' ? { accessToken: 'winner', refreshToken: 'ref2', expiresAt: Date.now() + 3600e3 } : this._tok;
    });

    await expect(spotify.getValidToken(user)).resolves.toBe('winner');
    expect(User.updateOne).not.toHaveBeenCalled();
    expect(user.spotifyToken).toEqual({ blob: 'blob-winner' });
  });

  it('invalid_grant after a disconnect (no stored token) marks nothing and still throws reconnect_required', async () => {
    const user = makeUser({ accessToken: 'old', refreshToken: 'ref', expiresAt: PAST() });
    axios.post.mockRejectedValueOnce(httpErr(400, { error: 'invalid_grant' }));
    User.findById.mockReturnValueOnce(leanRead(null));

    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required', reason: 'revoked' });
    expect(User.updateOne).not.toHaveBeenCalled();
  });

  it.each([
    ['client', httpErr(401, { error: 'invalid_client' })],
    ['unknown', httpErr(400, undefined)],
    ['transient', httpErr(503, undefined)],
  ])('a %s failure sets no marker and reads nothing', async (_c, err) => {
    const user = makeUser({ accessToken: 'old', refreshToken: 'ref', expiresAt: PAST() });
    axios.post.mockRejectedValueOnce(err);
    await expect(spotify.getValidToken(user)).rejects.toBeTruthy();
    expect(User.updateOne).not.toHaveBeenCalled();
    expect(User.findById).not.toHaveBeenCalled();
  });

  it('withFreshToken: a 401 then invalid_grant on the forced refresh marks the account too', async () => {
    const user = makeUser({ accessToken: 'stale', refreshToken: 'ref', expiresAt: Date.now() + 3600e3 });
    axios.post.mockRejectedValueOnce(httpErr(400, { error: 'invalid_grant' }));
    User.findById.mockReturnValueOnce(leanRead('blob-0'));
    const fn = jest.fn().mockRejectedValueOnce(httpErr(401, undefined));

    await expect(spotify.withFreshToken(user, fn)).rejects.toMatchObject({ code: 'reconnect_required', reason: 'revoked' });
    expect(User.updateOne.mock.calls[0][0]).toEqual({ _id: 'u1', 'spotifyToken.blob': 'blob-0', spotifyRevocationSuspectedAt: null });
  });

  it('a marker write that throws does not mask the reconnect_required error', async () => {
    const user = makeUser({ accessToken: 'old', refreshToken: 'ref', expiresAt: PAST() });
    axios.post.mockRejectedValueOnce(httpErr(400, { error: 'invalid_grant' }));
    User.findById.mockReturnValueOnce(leanRead('blob-0'));
    User.updateOne.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'MongoNetworkError' }));

    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required', reason: 'revoked' });
  });
});

describe('getActiveDevice', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the active device id when one is active', async () => {
    axios.get.mockResolvedValue({ data: { devices: [
      { id: 'd1', is_active: false }, { id: 'd2', is_active: true },
    ] } });
    expect(await spotify.getActiveDevice('tok')).toBe('d2');
  });

  it('falls back to the first device when none is marked active', async () => {
    axios.get.mockResolvedValue({ data: { devices: [{ id: 'd1', is_active: false }] } });
    expect(await spotify.getActiveDevice('tok')).toBe('d1');
  });

  it('returns null when there are no devices', async () => {
    axios.get.mockResolvedValue({ data: { devices: [] } });
    expect(await spotify.getActiveDevice('tok')).toBeNull();
  });
});

describe('getRecommendations', () => {
  beforeEach(() => { jest.clearAllMocks(); spotify._resetRecommendationsCache(); spotify._resetArtistGenresCache(); });

  const PARAMS = {
    seed_genres: ['pop'], target_bpm: 120, target_energy: 0.5,
    target_valence: 0.5, target_acousticness: 0.2, limit: 2,
  };

  it('returns recommendation tracks when the endpoint works', async () => {
    axios.get.mockResolvedValue({ data: { tracks: [{ id: 'r1' }, { id: 'r2' }] } });
    const out = await spotify.getRecommendations('tok', PARAMS);
    expect(out).toEqual([{ id: 'r1' }, { id: 'r2' }]);
  });

  // BE-231: the targets are shaped by health data, so none is sent; they filter the results locally.
  it('sends the seed genres and the limit only — no target_* key, whatever the caller passes', async () => {
    axios.get.mockResolvedValue({ data: { tracks: [] } });
    await spotify.getRecommendations('tok', PARAMS);
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get.mock.calls[0][0]).toMatch(/\/recommendations$/);
    expect(axios.get.mock.calls[0][1].params).toEqual({ seed_genres: 'pop', limit: 2 });
  });

  it('returns [] when there are no seed genres (no call made)', async () => {
    expect(await spotify.getRecommendations('tok', { seed_genres: [] })).toEqual([]);
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('falls back to genre search when /recommendations is deprecated (404)', async () => {
    axios.get
      .mockRejectedValueOnce(Object.assign(new Error('not found'), { response: { status: 404 } })) // recommendations
      .mockResolvedValueOnce({ data: { tracks: { items: [{ id: 's1' }, { id: 's2' }] } } });        // search
    const out = await spotify.getRecommendations('tok', PARAMS);
    expect(out.map(t => t.id)).toEqual(['s1', 's2']);
  });

  it('also falls back on a 403 (no recommendations access)', async () => {
    axios.get
      .mockRejectedValueOnce(Object.assign(new Error('forbidden'), { response: { status: 403 } }))
      .mockResolvedValueOnce({ data: { tracks: { items: [{ id: 's9' }] } } });
    const out = await spotify.getRecommendations('tok', PARAMS);
    expect(out.map(t => t.id)).toEqual(['s9']);
  });

  it('rethrows non-404/403 errors', async () => {
    axios.get.mockRejectedValue(Object.assign(new Error('boom'), { response: { status: 500 } }));
    await expect(spotify.getRecommendations('tok', PARAMS)).rejects.toThrow('boom');
  });

  it('never asks the search endpoint for more than Spotify\'s max of 10 (over-fetch must not 400)', async () => {
    // /recommendations is gone → falls back to search. A large discovery limit
    // (60) with one genre must NOT request limit=60 — Spotify 400s on >10 since February 2026 (BE-590).
    axios.get
      .mockRejectedValueOnce(Object.assign(new Error('gone'), { response: { status: 404 } }))
      .mockResolvedValue({ data: { tracks: { items: [{ id: 's1' }] } } });

    await spotify.getRecommendations('tok', { seed_genres: ['focus'], limit: 60 });

    const searchLimits = axios.get.mock.calls
      .slice(1) // skip the failed /recommendations call
      .map((c) => c[1].params.limit);
    expect(searchLimits.length).toBeGreaterThan(0);
    for (const lim of searchLimits) expect(lim).toBeLessThanOrEqual(10);
  });
});

// ── Layer 1: vibe-playlist sourcing ───────────────────────────────────────────

describe('searchVibePlaylists', () => {
  beforeEach(() => jest.clearAllMocks());

  it('searches each query for playlists and returns deduped playlist ids', async () => {
    axios.get.mockResolvedValue({ data: { playlists: { items: [{ id: 'p1' }, { id: 'p2' }] } } });
    const ids = await spotify.searchVibePlaylists('tok', ['beast mode', 'cardio'], { perQuery: 2 });
    expect(ids).toEqual(['p1', 'p2']);                       // deduped across the two queries
    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(axios.get.mock.calls[0][1].params.type).toBe('playlist');
  });

  it('survives a failing query and still returns the others', async () => {
    axios.get
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce({ data: { playlists: { items: [{ id: 'p3' }] } } });
    const ids = await spotify.searchVibePlaylists('tok', ['q1', 'q2'], { perQuery: 1 });
    expect(ids).toEqual(['p3']);
  });
});

describe('getVibePlaylistTracks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('collects tracks across playlists, dedups by id, and skips null (local/removed) items', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/playlists/p1/')) {
        return Promise.resolve({ data: { items: [{ track: { id: 't1', uri: 'spotify:track:t1' } }, { track: { id: 't2' } }] } });
      }
      return Promise.resolve({ data: { items: [{ track: { id: 't2' } }, { track: null }, { track: { id: 't3' } }] } });
    });
    const tracks = await spotify.getVibePlaylistTracks('tok', ['p1', 'p2'], { limit: 10 });
    expect(tracks.map((t) => t.id)).toEqual(['t1', 't2', 't3']);
  });

  it('caps the returned tracks at the requested limit', async () => {
    axios.get.mockResolvedValue({ data: { items: [
      { track: { id: 'a' } }, { track: { id: 'b' } }, { track: { id: 'c' } },
    ] } });
    const tracks = await spotify.getVibePlaylistTracks('tok', ['p1'], { limit: 2 });
    expect(tracks.length).toBe(2);
  });
});

describe('fetchVibeDiscovery', () => {
  // RA-6: spotify.js keeps process state (the /recommendations flag, the pauses, the logged set); a
  // test that leaves it set changes which call is first in the next one.
  beforeEach(() => { jest.clearAllMocks(); spotify._resetProcessState(); });
  afterEach(() => { delete process.env.VIBE_PLAYLIST_SOURCING; });

  const reject404 = () => Promise.reject(Object.assign(new Error('gone'), { response: { status: 404 } }));

  it('sources from vibe playlists when the flag is on and playlist_queries are present', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation((url, cfg) => {
      if (url.includes('/search') && cfg.params.type === 'playlist') return Promise.resolve({ data: { playlists: { items: [{ id: 'p1' }] } } });
      if (url.includes('/playlists/')) return Promise.resolve({ data: { items: [{ track: { id: 't1' } }, { track: { id: 't2' } }] } });
      return Promise.reject(new Error('genre search should not be reached when playlists fill the pool'));
    });
    const out = await spotify.fetchVibeDiscovery('tok', { seed_genres: ['metal'], mood_keywords: ['heavy'], playlist_queries: ['beast mode'] }, { limit: 2 });
    expect(out.map((t) => t.id)).toEqual(['t1', 't2']);
    // the sequence: playlist search, then the playlist's /items (not the removed /tracks), nothing else
    expect(axios.get.mock.calls.map((c) => c[0].replace('https://api.spotify.com/v1', ''))).toEqual(['/search', '/playlists/p1/items']);
  });

  it('falls back to genre search when there are no playlist_queries (HR branch)', async () => {
    axios.get
      .mockImplementationOnce(reject404)                                              // /recommendations (dead)
      .mockResolvedValue({ data: { tracks: { items: [{ id: 'g1' }, { id: 'g2' }] } } }); // genre /search
    const out = await spotify.fetchVibeDiscovery('tok', { seed_genres: ['pop'], mood_keywords: [] }, { limit: 5 });
    expect(out.map((t) => t.id)).toEqual(['g1', 'g2']);
    // the sequence: /recommendations (dead) first, then the genre search, no playlist call
    expect(axios.get.mock.calls[0][0]).toMatch(/\/recommendations$/);
    expect(axios.get.mock.calls[1][0]).toMatch(/\/search$/);
    expect(axios.get.mock.calls[1][1].params.type).toBe('track');
    const hitPlaylistSearch = axios.get.mock.calls.some((c) => c[1]?.params?.type === 'playlist');
    expect(hitPlaylistSearch).toBe(false);
  });

  it('uses genre search even with queries present when the flag is off', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'false';
    axios.get
      .mockImplementationOnce(reject404)
      .mockResolvedValue({ data: { tracks: { items: [{ id: 'g9' }] } } });
    const out = await spotify.fetchVibeDiscovery('tok', { seed_genres: ['pop'], playlist_queries: ['beast mode'] }, { limit: 5 });
    expect(out.map((t) => t.id)).toEqual(['g9']);
    expect(axios.get.mock.calls[0][0]).toMatch(/\/recommendations$/);
    expect(axios.get.mock.calls[1][0]).toMatch(/\/search$/);
    expect(axios.get.mock.calls[1][1].params.type).toBe('track');
    const hitPlaylistSearch = axios.get.mock.calls.some((c) => c[1]?.params?.type === 'playlist');
    expect(hitPlaylistSearch).toBe(false);
  });

  it('tops up with genre search (deduped) when vibe playlists under-fill the limit', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation((url, cfg) => {
      if (url.includes('/search') && cfg.params.type === 'playlist') return Promise.resolve({ data: { playlists: { items: [{ id: 'p1' }] } } });
      if (url.includes('/playlists/')) return Promise.resolve({ data: { items: [{ track: { id: 't1' } }] } }); // only 1
      if (url.includes('/recommendations')) return reject404();
      return Promise.resolve({ data: { tracks: { items: [{ id: 't1' }, { id: 'g1' }, { id: 'g2' }] } } });        // genre search (t1 dup)
    });
    const out = await spotify.fetchVibeDiscovery('tok', { seed_genres: ['metal'], mood_keywords: ['heavy'], playlist_queries: ['beast mode'] }, { limit: 3 });
    expect(out.map((t) => t.id)).toEqual(['t1', 'g1', 'g2']);
  });

  // BE-231: the adapter runs what it is handed through the DiscoveryQuery allow-list before sending.
  it('sends only the query lists: health-shaped params beside them never leave', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'true';
    axios.get.mockImplementation((url, cfg) => {
      if (url.includes('/search') && cfg.params.type === 'playlist') return Promise.resolve({ data: { playlists: { items: [{ id: 'p1' }] } } });
      if (url.includes('/playlists/')) return Promise.resolve({ data: { items: [{ track: { id: 't1' } }] } });
      if (url.includes('/recommendations')) return reject404();
      return Promise.resolve({ data: { tracks: { items: [{ id: 'g1' }] } } });
    });
    await spotify.fetchVibeDiscovery('tok', {
      seed_genres: ['metal'], mood_keywords: ['heavy'], playlist_queries: ['beast mode'],
      target_bpm: 151, target_energy: 0.9, target_acousticness: 0.1, target_valence: 0.5, tempo_category: 'peak', exclude_genres: ['sleep'],
    }, { limit: 3 });
    const sent = JSON.stringify(axios.get.mock.calls.map((c) => c[1].params));
    expect(axios.get.mock.calls.length).toBeGreaterThan(2);
    expect(sent).not.toMatch(/target_|tempo_category|exclude_genres|peak|sleep|151/);
  });

  it.each([undefined, null, {}, { target_bpm: 88 }])('query %p: no request and []', async (query) => {
    expect(await spotify.fetchVibeDiscovery('tok', query, { limit: 3 })).toEqual([]);
    expect(axios.get).not.toHaveBeenCalled();
  });
});

describe('OAuth scopes', () => {
  it('requests the scopes the live features use, and none of the four only the taste build read (OPS-587, BE-310)', () => {
    const url = spotify.getAuthUrl('state123');
    const scope = decodeURIComponent(new URL(url).searchParams.get('scope')).split(' ');
    // The Like path: GET /me/library/contains reads, PUT/DELETE /me/library write.
    expect(scope).toContain('user-library-read');
    expect(scope).toContain('user-library-modify');
    // The server builds no taste profile from Spotify data (DEC-194 item 137), and the build was
    // the only reader of the top and recently-played endpoints.
    expect(scope).not.toContain('user-top-read');
    expect(scope).not.toContain('user-read-recently-played');
    // BE-310 (CA322-1): the taste build was the only reader of the user's own playlists, so the two
    // playlist-read scopes go too (least privilege, Developer Terms V.3). The vibe-discovery read of
    // a searched PUBLIC playlist needs neither.
    expect(scope).not.toContain('playlist-read-private');
    expect(scope).not.toContain('playlist-read-collaborative');
  });

  it('does NOT request user-read-email / user-read-private (least privilege — getProfile only verifies the token)', () => {
    const url = spotify.getAuthUrl('state123');
    const scope = decodeURIComponent(new URL(url).searchParams.get('scope'));
    expect(scope).not.toContain('user-read-email');
    expect(scope).not.toContain('user-read-private');
  });

  it('forces the consent dialog (show_dialog=true) so a reconnect re-grants newly-added scopes', () => {
    // A token minted before playlist-modify-*/user-library-modify was added lacks
    // those scopes; with show_dialog=false Spotify silently reuses the old consent
    // and the user is stuck on 409s. show_dialog=true forces re-consent on every
    // reconnect so the fresh token always carries the full current scope set.
    const url = spotify.getAuthUrl('state123');
    expect(new URL(url).searchParams.get('show_dialog')).toBe('true');
  });
});

describe('getTopTracks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('fetches /me/top/tracks for the given time range and returns items', async () => {
    axios.get.mockResolvedValue({ data: { items: [{ id: 't1' }, { id: 't2' }] } });
    const out = await spotify.getTopTracks('tok', 'short_term', 50);
    expect(out.map(t => t.id)).toEqual(['t1', 't2']);
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.spotify.com/v1/me/top/tracks',
      expect.objectContaining({ params: { limit: 50, time_range: 'short_term' } }),
    );
  });

  it('returns [] when Spotify returns no items', async () => {
    axios.get.mockResolvedValue({ data: {} });
    expect(await spotify.getTopTracks('tok', 'long_term', 50)).toEqual([]);
  });
});

describe('getArtistsGenres — 403 caching (latency cut)', () => {
  beforeEach(() => { jest.clearAllMocks(); spotify._resetArtistGenresCache(); });

  it('caches a 403 and short-circuits later calls (skips the wasted /artists request)', async () => {
    axios.get.mockRejectedValueOnce(Object.assign(new Error('forbidden'), { response: { status: 403 } }));
    expect(await spotify.getArtistsGenres('tok', ['a1'])).toEqual({});
    expect(spotify.artistGenresAvailable()).toBe(false);

    const callsSoFar = axios.get.mock.calls.length;
    expect(await spotify.getArtistsGenres('tok', ['a2'])).toEqual({});
    expect(axios.get.mock.calls.length).toBe(callsSoFar); // no new network call
  });

  it('returns genres and stays available when /artists works', async () => {
    axios.get.mockResolvedValue({ data: { artists: [{ id: 'a1', genres: ['indie'] }] } });
    expect(await spotify.getArtistsGenres('tok', ['a1'])).toEqual({ a1: ['indie'] });
    expect(spotify.artistGenresAvailable()).toBe(true);
  });
});

describe('getTopArtists', () => {
  beforeEach(() => jest.clearAllMocks());

  it('fetches /me/top/artists and returns artist objects with genres', async () => {
    axios.get.mockResolvedValue({ data: { items: [
      { id: 'a1', name: 'Artist One', genres: ['indie', 'dream pop'] },
    ] } });
    const out = await spotify.getTopArtists('tok', 'medium_term', 50);
    expect(out[0]).toMatchObject({ id: 'a1', genres: ['indie', 'dream pop'] });
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.spotify.com/v1/me/top/artists',
      expect.objectContaining({ params: { limit: 50, time_range: 'medium_term' } }),
    );
  });
});

describe('getRecentlyPlayed', () => {
  beforeEach(() => jest.clearAllMocks());

  it('unwraps items[].track and drops null entries', async () => {
    axios.get.mockResolvedValue({ data: { items: [
      { track: { id: 'r1' } }, { track: null }, { track: { id: 'r2' } },
    ] } });
    const out = await spotify.getRecentlyPlayed('tok', 50);
    expect(out.map(t => t.id)).toEqual(['r1', 'r2']);
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.spotify.com/v1/me/player/recently-played',
      expect.objectContaining({ params: { limit: 50 } }),
    );
  });
});

describe('getArtistsGenres', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns an id→genres map and makes no call for empty ids', async () => {
    expect(await spotify.getArtistsGenres('tok', [])).toEqual({});
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('batches ids in groups of 50 and merges genres', async () => {
    const ids = Array.from({ length: 120 }, (_, i) => `a${i}`);
    axios.get.mockImplementation((_url, cfg) => {
      const batch = cfg.params.ids.split(',');
      return Promise.resolve({ data: { artists: batch.map(id => ({ id, genres: [`g-${id}`] })) } });
    });
    const map = await spotify.getArtistsGenres('tok', ids);
    expect(axios.get).toHaveBeenCalledTimes(3); // 50 + 50 + 20
    expect(map['a0']).toEqual(['g-a0']);
    expect(map['a119']).toEqual(['g-a119']);
    expect(Object.keys(map)).toHaveLength(120);
  });
});

// ── Saved tracks (Bug 7 — Like / Liked Songs) ──────────────────────────────────

describe('saveTracks / removeSavedTracks / areTracksSaved', () => {
  // a Spotify track id is exactly 22 base-62 characters
  const T = (label) => String(label).padStart(22, 'x');
  beforeEach(() => jest.clearAllMocks());

  it('saveTracks PUTs track URIs to /me/library as a query, batched in groups of 40 (BE-593)', async () => {
    axios.put.mockResolvedValue({ data: '' });
    const ids = Array.from({ length: 120 }, (_, i) => T(`id${i}`));
    await spotify.saveTracks('tok', ids);
    expect(axios.put).toHaveBeenCalledTimes(3); // 40 + 40 + 40
    expect(axios.put.mock.calls[0][0]).toContain('/me/library');
    expect(axios.put.mock.calls[0][2].params.uris).toBe(ids.slice(0, 40).map((id) => `spotify:track:${id}`).join(','));
  });

  it('saveTracks no-ops on an empty id list', async () => {
    await spotify.saveTracks('tok', []);
    expect(axios.put).not.toHaveBeenCalled();
  });

  it('removeSavedTracks DELETEs URIs from /me/library (in the query, no body), batched by 40', async () => {
    axios.delete.mockResolvedValue({ data: '' });
    const ids = Array.from({ length: 60 }, (_, i) => T(`id${i}`));
    await spotify.removeSavedTracks('tok', ids);
    expect(axios.delete).toHaveBeenCalledTimes(2);
    expect(axios.delete.mock.calls[0][0]).toContain('/me/library');
    expect(axios.delete.mock.calls[0][1].data).toBeUndefined();
    expect(axios.delete.mock.calls[0][1].params.uris).toBe(ids.slice(0, 40).map((id) => `spotify:track:${id}`).join(','));
  });

  it('areTracksSaved GETs /me/library/contains with URIs and returns an id→bool map', async () => {
    axios.get.mockResolvedValue({ data: [true, false] });
    const out = await spotify.areTracksSaved('tok', [T('a'), T('b')]);
    expect(axios.get.mock.calls[0][0]).toContain('/me/library/contains');
    expect(axios.get.mock.calls[0][1].params.uris).toBe(`spotify:track:${T('a')},spotify:track:${T('b')}`);
    expect(out).toEqual({ [T('a')]: true, [T('b')]: false });
  });

  it('areTracksSaved returns {} for empty ids without calling the API', async () => {
    expect(await spotify.areTracksSaved('tok', [])).toEqual({});
    expect(axios.get).not.toHaveBeenCalled();
  });
});

