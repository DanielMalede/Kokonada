'use strict';

// F-17 (phone run 2026-12-30): after one good set no other could be built. GET /artists has a quota of its own; its 429 set the shared search
// and discovery pauses (an hour with no Retry-After), so the next set_start answered PROVIDER_DOWN although search answered. It holds the tags
// alone now, as the title look does (BE-747), and its end time is kept in Redis so a restart does not ask before it. The Redis here is a
// stateful fake with lives; the Spotify requests are counted at axios.

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios');
jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn(), connectRedis: jest.fn() }));

const axios = require('axios');
const { getRedis } = require('../app/config/redis');
const spotify = require('../app/services/spotify');
const { setStartDown } = require('../app/services/generation/providerDown');

const KEY = 'spotify:pause:artist-tags';
const TOKEN = 'tok-SECRET-never-logged';
const T0 = 1_800_000_000_000;

const limited = (after) => Object.assign(new Error('Request failed with status code 429'), {
  isAxiosError: true, response: { status: 429, data: {}, headers: after === undefined ? {} : { 'retry-after': String(after) } },
});

let store;
const fakeRedis = () => ({
  get: jest.fn(async (k) => { const e = store.get(k); return e && e.until > Date.now() ? e.v : null; }),
  set: jest.fn(async (k, v, mode, ms) => { store.set(k, { v: String(v), until: Date.now() + (mode === 'PX' ? ms : Infinity) }); return 'OK'; }),
});

let warn;
const pauseLines = () => warn.mock.calls.map((c) => c.join(' ')).filter((l) => l.includes(' 429 on '));
const asked = () => axios.get.mock.calls.length;
const tags = () => spotify.getArtistsGenres(TOKEN, ['a1']);
const at = (ms) => Date.now.mockReturnValue(T0 + ms);
const restart = () => spotify._resetProcessState();

beforeEach(() => {
  store = new Map();
  restart();
  getRedis.mockReturnValue(null);
  axios.get.mockReset();
  axios.get.mockResolvedValue({ data: { artists: [{ id: 'a1', genres: ['rock'] }] } });
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(Date, 'now').mockReturnValue(T0);
});
afterEach(() => jest.restoreAllMocks());

describe('a 429 on /artists holds the tags alone', () => {
  test('search and discovery go on, no set is refused, and the tags are not asked again until the named time', async () => {
    axios.get.mockRejectedValueOnce(limited(3600));
    await expect(tags()).rejects.toMatchObject({ response: { status: 429 } });
    expect(spotify.discoveryPaused()).toBe(false);
    expect(spotify.searchPaused()).toBe(false);
    expect(spotify.sharedPauseMs()).toEqual({ search: 0, discovery: 0 });
    expect(setStartDown('spotify', spotify.sharedPauseMs())).toBeNull();
    expect(spotify.artistTagsAvailable()).toBe(false);
    at(3_599_000);
    await expect(tags()).resolves.toEqual({});
    expect(asked()).toBe(1);
    at(3_601_000);
    await expect(tags()).resolves.toEqual({ a1: ['rock'] });
  });

  test.each([[5], [0], [undefined]])('Retry-After %s: one request, none in its place', async (after) => {
    axios.get.mockRejectedValue(limited(after));
    await expect(tags()).rejects.toMatchObject({ response: { status: 429 } });
    expect(asked()).toBe(1);
  });

  test('with no Retry-After the tags are held for an hour', async () => {
    axios.get.mockRejectedValueOnce(limited(undefined));
    await expect(tags()).rejects.toBeDefined();
    at(3_599_000);
    await tags();
    expect(asked()).toBe(1);
    at(3_601_000);
    await tags();
    expect(asked()).toBe(2);
  });

  test('the tags still wait out the shared pause a search 429 sets', async () => {
    axios.get.mockRejectedValueOnce(limited(90));
    await expect(spotify.searchVibePlaylists(TOKEN, ['deep focus'])).rejects.toMatchObject({ code: 'spotify_rate_limited' });
    expect(spotify.sharedPauseMs()).toEqual({ search: 90_000, discovery: 90_000 });
    await expect(tags()).resolves.toEqual({});
    expect(asked()).toBe(1);
  });
});

describe('the tags pause is kept in Redis', () => {
  beforeEach(() => { const redis = fakeRedis(); getRedis.mockReturnValue(redis); });

  test('the key holds the end time and lives until it, and nothing else', async () => {
    axios.get.mockRejectedValueOnce(limited(600));
    await expect(tags()).rejects.toBeDefined();
    expect([...store]).toEqual([[KEY, { v: String(T0 + 600_000), until: T0 + 600_000 }]]);
  });

  test('a restart, or a second process, does not ask before the named time, and asks after it', async () => {
    axios.get.mockRejectedValueOnce(limited(600));
    await expect(tags()).rejects.toBeDefined();
    restart();
    at(599_000);
    await expect(tags()).resolves.toEqual({});
    expect(spotify.artistTagsAvailable()).toBe(false);
    expect(asked()).toBe(1);
    restart();
    at(601_000);
    await expect(tags()).resolves.toEqual({ a1: ['rock'] });
  });

  test('a Redis that fails costs nothing: this process still holds its own pause', async () => {
    const away = () => Promise.reject(new Error('Command timed out'));
    getRedis.mockReturnValue({ get: jest.fn(away), set: jest.fn(away) });
    await expect(tags()).resolves.toEqual({ a1: ['rock'] });
    axios.get.mockRejectedValueOnce(limited(600));
    await expect(tags()).rejects.toMatchObject({ response: { status: 429 } });
    await expect(tags()).resolves.toEqual({});
    expect(asked()).toBe(2);
  });
});

describe('every pause a 429 sets is one log line: endpoint template, seconds, whether Retry-After came; no id, no token', () => {
  test.each([
    ['/artists', () => tags(), 3600, '[spotify] 429 on GET /artists: paused 3600s (Retry-After yes)'],
    ['a playlist search', () => spotify.searchVibePlaylists(TOKEN, ['deep focus']), 90, '[spotify] 429 on GET /search: paused 90s (Retry-After yes)'],
    ['a playlist read', () => spotify.getVibePlaylistTracks(TOKEN, ['37i9dQZF1DXsecretId']), undefined, '[spotify] 429 on GET /playlists/{id}/items: paused 3600s (Retry-After no)'],
    ['a track search', () => spotify.getRecommendations(TOKEN, { seed_genres: ['rock'], limit: 10 }), 30, '[spotify] 429 on GET /search: paused 30s (Retry-After yes)'],
    ['a track title', () => spotify.getTrackById(TOKEN, '4uLU6hMCjMI75M1A2tKUQC'), 7, '[spotify] 429 on GET /tracks/{id}: paused 7s (Retry-After yes)'],
  ])('%s', async (_name, call, after, line) => {
    axios.get.mockRejectedValue(limited(after));
    await call().catch(() => {});
    expect(pauseLines()).toEqual([line]);
  });
});

// A build's tags get only what is left of its pass; late tags cost the songs their genres, never the songs.
describe('a slow /artists does not cost the pass', () => {
  const ids = (n) => Array.from({ length: n }, (_, i) => `a${i}`);
  const answer = (cfg) => ({ data: { artists: cfg.params.ids.split(',').map((id) => ({ id, genres: ['rock'] })) } });
  const hang = () => new Promise(() => {});

  beforeEach(() => { Date.now.mockRestore(); jest.useFakeTimers({ now: T0 }); });
  afterEach(() => jest.useRealTimers());

  async function tagged(list, opts) {
    let out = null;
    let took = null;
    spotify.getArtistsGenres(TOKEN, list, ...(opts ? [opts] : [])).then((r) => { out = r; took = Date.now() - T0; });
    await jest.advanceTimersByTimeAsync(12_000);
    return { out, took };
  }

  test('a hung request ends before the pass does, with no genres and no pause', async () => {
    axios.get.mockImplementation(hang);
    const { out, took } = await tagged(['a1'], { until: T0 + 4000 });
    expect(out).toEqual({});
    expect(took).toBeLessThanOrEqual(3600);
    expect(spotify.artistTagsAvailable()).toBe(true);
    expect(spotify.discoveryPaused()).toBe(false);
  });

  test('a batch already answered is kept', async () => {
    axios.get.mockImplementationOnce(async (_url, cfg) => answer(cfg)).mockImplementation(hang);
    const { out } = await tagged(ids(60), { until: T0 + 4000 });
    expect(Object.keys(out)).toHaveLength(50);
  });

  test('a silent Redis costs the pass no more than the time the tags had', async () => {
    getRedis.mockReturnValue({ get: jest.fn(hang), set: jest.fn(hang) });
    axios.get.mockImplementation(async (_url, cfg) => answer(cfg));
    const { out, took } = await tagged(['a1'], { until: T0 + 4000 });
    expect(out).toEqual({});
    expect(took).toBeLessThanOrEqual(3600);
  });

  test('a 429 is answered at once, however slow the store is to keep it', async () => {
    getRedis.mockReturnValue({ get: jest.fn(async () => null), set: jest.fn(hang) });
    axios.get.mockRejectedValue(limited(600));
    let failedAt = null;
    spotify.getArtistsGenres(TOKEN, ['a1'], { until: T0 + 4000 }).catch(() => { failedAt = Date.now() - T0; });
    await jest.advanceTimersByTimeAsync(100);
    expect(failedAt).not.toBeNull();
    expect(spotify.artistTagsAvailable()).toBe(false);
  });

  test('with no time left nothing is asked', async () => {
    axios.get.mockImplementation(hang);
    const { out, took } = await tagged(['a1'], { until: T0 + 200 });
    expect([out, took]).toEqual([{}, 0]);
    expect(axios.get).not.toHaveBeenCalled();
  });
});
