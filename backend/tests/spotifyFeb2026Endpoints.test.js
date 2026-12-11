'use strict';

// Spotify's February 2026 Web API change (developer.spotify.com, "Web API Changelog - February
// 2026" and the migration guide): /playlists/{id}/tracks → /playlists/{id}/items (entry.track →
// entry.item), PUT/DELETE /me/tracks and GET /me/tracks/contains → /me/library with `uris` (max 40),
// GET /artists?ids= removed (GET /artists/{id} stays), GET /search `limit` max 10. These tests pin
// that no live call site still reaches a removed endpoint or exceeds a new limit.

process.env.NODE_ENV = 'test';

jest.mock('axios', () => ({ get: jest.fn(), put: jest.fn(), delete: jest.fn(), post: jest.fn() }));
jest.mock('../app/models/User', () => ({}));
jest.mock('../app/utils/retry', () => ({ withRetry: (fn) => fn() }));

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const spotify = require('../app/services/spotify');

const ID = (n) => `${'a'.repeat(21)}${n}`; // 22-char base62 ids
const http = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

beforeEach(() => {
  jest.clearAllMocks();
  spotify._resetArtistGenresCache();
});

describe('no removed endpoint is called from backend code', () => {
  // Every .js file under app/ (not only the two Spotify services), so a new call site is caught too.
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    (e.isDirectory() ? walk(path.join(dir, e.name)) : (e.name.endsWith('.js') ? [path.join(dir, e.name)] : [])));
  const files = walk(path.join(__dirname, '../app')).map((f) => fs.readFileSync(f, 'utf8'));
  // Only code lines: comments may name the old endpoints to explain the move.
  const code = files.map((src) => src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n')).join('\n');

  it.each([
    ['/playlists/{id}/tracks', /\/playlists\/[^`'"\s]*\/tracks/],
    ['/me/tracks (save/remove/contains)', /\/me\/tracks[`'"/]/],
    ['GET /artists?ids= (several artists)', /(\{BASE_API\}|api\.spotify\.com\/v1)\/artists(`|'|"|\?)/],
    ['/users/{id}/playlists', /\/users\/\$\{/],
  ])('%s', (_label, re) => {
    // GET /me/tracks?limit= (the user's saved tracks, paginateLikedSongs) is not removed.
    const offending = code.split('\n').filter((l) => re.test(l) && !l.includes('/me/tracks?limit='));
    expect(offending).toEqual([]);
  });
});

describe('Liked Songs moved to /me/library', () => {
  it('saveTracks: PUT /me/library with spotify:track URIs in `uris`, batches of 40, no body', async () => {
    axios.put.mockResolvedValue({ data: '' });
    const ids = Array.from({ length: 85 }, (_, i) => `t${String(i).padStart(21, '0')}`);
    await spotify.saveTracks('tok', ids);
    expect(axios.put).toHaveBeenCalledTimes(3);
    const [url, body, cfg] = axios.put.mock.calls[0];
    expect(url).toBe('https://api.spotify.com/v1/me/library');
    expect(body).toBeNull();
    const uris = cfg.params.uris.split(',');
    expect(uris).toHaveLength(40);
    expect(uris[0]).toBe(`spotify:track:${ids[0]}`);
    expect(axios.put.mock.calls[2][2].params.uris.split(',')).toHaveLength(5);
  });

  it('removeSavedTracks: DELETE /me/library with `uris`', async () => {
    axios.delete.mockResolvedValue({ data: '' });
    await spotify.removeSavedTracks('tok', [ID(1), ID(2)]);
    expect(axios.delete).toHaveBeenCalledTimes(1);
    const [url, cfg] = axios.delete.mock.calls[0];
    expect(url).toBe('https://api.spotify.com/v1/me/library');
    expect(cfg.params.uris).toBe(`spotify:track:${ID(1)},spotify:track:${ID(2)}`);
    expect(cfg.data).toBeUndefined();
  });

  it('areTracksSaved: GET /me/library/contains, maps the boolean array back to ids, reads at most 40', async () => {
    axios.get.mockResolvedValue({ data: [true, false] });
    const out = await spotify.areTracksSaved('tok', [ID(1), ID(2)]);
    expect(axios.get.mock.calls[0][0]).toBe('https://api.spotify.com/v1/me/library/contains');
    expect(axios.get.mock.calls[0][1].params.uris).toBe(`spotify:track:${ID(1)},spotify:track:${ID(2)}`);
    expect(out).toEqual({ [ID(1)]: true, [ID(2)]: false });

    axios.get.mockClear();
    axios.get.mockResolvedValue({ data: [] });
    await spotify.areTracksSaved('tok', Array.from({ length: 60 }, (_, i) => `x${String(i).padStart(21, '0')}`));
    expect(axios.get.mock.calls[0][1].params.uris.split(',')).toHaveLength(40);
  });

  it('a /contains answer that is not an array reads as "not saved", never a throw', async () => {
    axios.get.mockResolvedValue({ data: { unexpected: true } });
    expect(await spotify.areTracksSaved('tok', [ID(1)])).toEqual({ [ID(1)]: false });
  });

  it('drops anything that is not a plain Spotify id before a URI is built', async () => {
    axios.put.mockResolvedValue({ data: '' });
    await spotify.saveTracks('tok', ['spotify:album:x', 'a,b', '../me', 'a b', '', null, ID(3)]);
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(axios.put.mock.calls[0][2].params.uris).toBe(`spotify:track:${ID(3)}`);
  });

  it('sends nothing when no id survives', async () => {
    await spotify.saveTracks('tok', ['bad id']);
    await spotify.removeSavedTracks('tok', []);
    expect(await spotify.areTracksSaved('tok', ['x:y'])).toEqual({});
    expect(axios.put).not.toHaveBeenCalled();
    expect(axios.delete).not.toHaveBeenCalled();
    expect(axios.get).not.toHaveBeenCalled();
  });
});

describe('artist genres read one artist at a time', () => {
  beforeEach(() => { process.env.SPOTIFY_ARTIST_GENRES = 'true'; }); // off by default (Policy III.13)
  afterEach(() => { delete process.env.SPOTIFY_ARTIST_GENRES; });

  it('GET /artists/{id} per artist, never the several-artists read', async () => {
    axios.get.mockImplementation(async (url) => {
      const id = url.split('/').pop();
      return { data: { id, genres: [`g-${id.slice(-1)}`] } };
    });
    const map = await spotify.getArtistsGenres('tok', [ID(1), ID(2), ID(1)]);
    expect(map).toEqual({ [ID(1)]: ['g-1'], [ID(2)]: ['g-2'] });
    const urls = axios.get.mock.calls.map((c) => c[0]);
    expect(urls.sort()).toEqual([
      `https://api.spotify.com/v1/artists/${ID(1)}`,
      `https://api.spotify.com/v1/artists/${ID(2)}`,
    ]);
    for (const c of axios.get.mock.calls) expect(c[1].params).toBeUndefined();
  });

  it('caps one call at MAX_ARTIST_LOOKUPS reads', async () => {
    axios.get.mockImplementation(async (url) => ({ data: { id: url.split('/').pop(), genres: [] } }));
    const ids = Array.from({ length: 60 }, (_, i) => `r${String(i).padStart(21, '0')}`);
    await spotify.getArtistsGenres('tok', ids);
    expect(axios.get).toHaveBeenCalledTimes(spotify.MAX_ARTIST_LOOKUPS);
  });

  it('a missing genres field (deprecated in the reference) leaves the artist untagged', async () => {
    axios.get.mockResolvedValue({ data: { id: ID(4) } });
    expect(await spotify.getArtistsGenres('tok', [ID(4)])).toEqual({ [ID(4)]: [] });
  });

  it('a 404 on one artist skips only that artist', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url.endsWith(ID(5))) throw http(404);
      return { data: { id: url.split('/').pop(), genres: ['x'] } };
    });
    expect(await spotify.getArtistsGenres('tok', [ID(5), ID(6)])).toEqual({ [ID(6)]: ['x'] });
  });

  it('a 403 returns {} and short-circuits later calls for an hour', async () => {
    axios.get.mockRejectedValue(http(403));
    expect(await spotify.getArtistsGenres('tok', [ID(7), ID(8)])).toEqual({});
    expect(spotify.artistGenresAvailable()).toBe(false);
    axios.get.mockClear();
    expect(await spotify.getArtistsGenres('tok', [ID(7)])).toEqual({});
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('any other error propagates', async () => {
    axios.get.mockRejectedValue(http(500));
    await expect(spotify.getArtistsGenres('tok', [ID(9)])).rejects.toThrow('HTTP 500');
  });
});

describe('the artist genre read is off by default (Policy III.13)', () => {
  it('reads no artist and returns {} unless SPOTIFY_ARTIST_GENRES is set', async () => {
    delete process.env.SPOTIFY_ARTIST_GENRES;
    expect(await spotify.getArtistsGenres('tok', [ID(1), ID(2)])).toEqual({});
    expect(axios.get).not.toHaveBeenCalled();
    expect(spotify.artistGenreTaggingEnabled()).toBe(false);
  });
});

describe('artist reads: coverage and partial failure (resilience RA-1 to RA-3)', () => {
  beforeEach(() => { process.env.SPOTIFY_ARTIST_GENRES = 'true'; });
  afterEach(() => { delete process.env.SPOTIFY_ARTIST_GENRES; });
  const aid = (n) => `a${String(n).padStart(21, '0')}`;

  it('tags every artist of a 60-track discovery fetch', async () => {
    axios.get.mockImplementation(async (u) => ({ data: { id: u.split('/').pop(), genres: ['pop'] } }));
    const ids = Array.from({ length: 60 }, (_, i) => aid(i));
    expect(Object.keys(await spotify.getArtistsGenres('t', ids))).toHaveLength(60);
  });

  it('one transient 500 or timeout leaves the other artists tagged', async () => {
    axios.get.mockImplementation(async (u) => {
      if (u.endsWith(aid(1))) throw http(500);
      if (u.endsWith(aid(2))) throw Object.assign(new Error('timeout'), { code: 'ECONNABORTED' });
      return { data: { id: u.split('/').pop(), genres: ['x'] } };
    });
    const m = await spotify.getArtistsGenres('t', [0, 1, 2, 3].map(aid));
    expect(Object.keys(m).sort()).toEqual([aid(0), aid(3)]);
  });

  it('a 403 with a 500 in the same chunk still caches unavailability', async () => {
    axios.get.mockImplementation(async (u) => { throw u.endsWith(aid(0)) ? http(500) : http(403); });
    expect(await spotify.getArtistsGenres('t', [0, 1].map(aid))).toEqual({});
    expect(spotify.artistGenresAvailable()).toBe(false);
  });
});

describe('playlist entries moved to /playlists/{id}/items', () => {
  it('drops an episode entry: only tracks reach playback', async () => {
    axios.get.mockResolvedValue({ data: { items: [
      { item: { id: 'e1', type: 'episode', uri: 'spotify:episode:e1' } },
      { item: { id: 'e2', uri: 'spotify:episode:e2' } },
      { item: { id: 't9', type: 'track', uri: 'spotify:track:t9' } },
    ] } });
    const out = await spotify.getVibePlaylistTracks('tok', ['pl9']);
    expect(out.map((t) => t.id)).toEqual(['t9']);
  });

  it('getVibePlaylistTracks reads /items, takes entry.item, pages at most 50', async () => {
    axios.get.mockResolvedValue({ data: { items: [{ item: { id: 't1', uri: 'spotify:track:t1' } }, { item: null }] } });
    const out = await spotify.getVibePlaylistTracks('tok', ['pl1'], { limit: 80 });
    expect(axios.get.mock.calls[0][0]).toBe('https://api.spotify.com/v1/playlists/pl1/items');
    expect(axios.get.mock.calls[0][1].params.limit).toBe(50);
    expect(out.map((t) => t.id)).toEqual(['t1']);
  });

  it('still reads an entry in the older `track` shape', async () => {
    axios.get.mockResolvedValue({ data: { items: [{ track: { id: 't2' } }] } });
    const out = await spotify.getVibePlaylistTracks('tok', ['pl2']);
    expect(out.map((t) => t.id)).toEqual(['t2']);
  });

  it('a metadata-only answer (another owner\'s playlist) yields nothing, without throwing', async () => {
    axios.get.mockResolvedValue({ data: { id: 'pl3', name: 'x' } });
    expect(await spotify.getVibePlaylistTracks('tok', ['pl3'])).toEqual([]);
  });

  it('paginatePlaylistTracks reads each playlist through /items', async () => {
    axios.get
      .mockResolvedValueOnce({ data: { items: [{ id: 'pl1' }], next: null } })
      .mockResolvedValueOnce({ data: { items: [{ item: { id: 't3' }, added_at: '2026-01-01T00:00:00Z' }], next: null } });
    const out = await spotify.paginatePlaylistTracks('tok');
    expect(axios.get.mock.calls[1][0]).toBe('https://api.spotify.com/v1/playlists/pl1/items?limit=50');
    expect(out).toEqual([{ id: 't3', addedAt: '2026-01-01T00:00:00Z' }]);
  });
});

describe('search limit is at most 10', () => {
  it('searchVibePlaylists clamps the per-query limit', async () => {
    axios.get.mockResolvedValue({ data: { playlists: { items: [] } } });
    await spotify.searchVibePlaylists('tok', ['calm'], { perQuery: 50 });
    expect(axios.get.mock.calls[0][1].params.limit).toBe(10);
  });

  it('the genre search never asks for more than 10 a call', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url.endsWith('/recommendations')) throw http(404);
      return { data: { tracks: { items: [] } } };
    });
    await spotify.getRecommendations('tok', { seed_genres: ['rock'], limit: 50 });
    const searches = axios.get.mock.calls.filter((c) => c[0].endsWith('/search'));
    expect(searches.length).toBeGreaterThan(0);
    for (const c of searches) expect(c[1].params.limit).toBeLessThanOrEqual(spotify.SEARCH_LIMIT_MAX);
    expect(spotify.SEARCH_LIMIT_MAX).toBe(10);
  });
});
