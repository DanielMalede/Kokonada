'use strict';

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// BE-747 (RA-210), BE-748 (RA-209), BE-749 (RA-208): the title lookup's own limits, against the service with Spotify as
// a stateful fake over the mocked axios (no Mongo: the user is a document with a live token). The routes' own cases
// (ownership, closed codes, no store, no log) are in momentTracks.http.test.js.

jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }), findById: jest.fn() }));

const axios = require('axios');
const User = require('../app/models/User');
const spotify = require('../app/services/spotify');
const titles = require('../app/services/set/momentTrackTitles');

const idOf = (n) => `T${String(n).padStart(21, '0')}`;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => idOf(from + i));
const userOf = (id) => ({ _id: id, getToken: () => ({ accessToken: 'at-secret', refreshToken: 'rt', expiresAt: Date.now() + 3_600_000 }) });
const httpError = (status, headers = {}) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data: {}, headers } });
const track = (id, extra = {}) => ({ id, name: `Title ${id.slice(-3)}`, artists: [{ name: 'A' }], album: { images: [{ url: 'https://i.scdn.co/image/m', width: 300 }] }, ...extra });

let now;
beforeEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
  spotify._resetProcessState();
  titles._resetBudget();
  now = 1_900_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  axios.get.mockImplementation(async (url) => ({ data: track(url.split('/').pop()) }));
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

const trackCalls = () => axios.get.mock.calls.filter(([u]) => /\/tracks\//.test(u)).length;

describe('RA-210 · a 429 on titles pauses titles only', () => {
  test('after it, search, discovery and the /artists gate still run; only the next title look is refused, with no request', async () => {
    axios.get.mockImplementation(async () => { throw httpError(429, { 'retry-after': '30' }); });
    await expect(titles.fetchTitles(userOf('u1'), range(1, 5))).rejects.toMatchObject({ closed: 'SPOTIFY_BUSY', retryAfterSec: 30 });
    expect(spotify.searchPaused()).toBe(false);
    expect(spotify.discoveryPaused()).toBe(false);
    expect(spotify.artistGenresAvailable()).toBe(true);
    const seen = axios.get.mock.calls.length;
    await expect(titles.fetchTitles(userOf('u1'), range(6, 8))).rejects.toMatchObject({ closed: 'SPOTIFY_BUSY' });
    expect(axios.get.mock.calls.length).toBe(seen); // paused: nothing was sent
    // a search is still sent while titles are paused
    axios.get.mockImplementation(async () => ({ data: { tracks: { items: [{ id: idOf(9), uri: `spotify:track:${idOf(9)}`, name: 'S', artists: [{ name: 'B' }] }] } } }));
    expect(await spotify.searchTrackUri('at-secret', { title: 'S', artist: 'B' })).toMatchObject({ id: idOf(9) });
    // the pause ends with its Retry-After
    now += 31_000;
    axios.get.mockImplementation(async (url) => ({ data: track(url.split('/').pop()) }));
    expect((await titles.fetchTitles(userOf('u1'), range(1, 2))).complete).toBe(true);
  });

  test('a 429 on a search (discovery) still holds the title lookup too: one app, one Spotify budget', async () => {
    axios.get.mockImplementation(async () => { throw httpError(429, { 'retry-after': '40' }); });
    await expect(spotify.searchTrackUri('at-secret', { title: 'S', artist: 'B' })).resolves.toBeNull();
    expect(spotify.searchPaused()).toBe(true);
    const seen = axios.get.mock.calls.length;
    await expect(titles.fetchTitles(userOf('u1'), range(1, 3))).rejects.toMatchObject({ closed: 'SPOTIFY_BUSY' });
    expect(axios.get.mock.calls.length).toBe(seen);
  });
});

describe('RA-210 · a per-user budget counted in tracks', () => {
  test('120 tracks a minute a user: two looks of 50 pass, the third is refused with no request, and the minute renews it', async () => {
    const u = userOf('u1');
    expect((await titles.fetchTitles(u, range(1, 50))).complete).toBe(true);
    expect((await titles.fetchTitles(u, range(51, 100))).complete).toBe(true);
    expect(trackCalls()).toBe(100);
    const refused = await titles.fetchTitles(u, range(101, 150)).catch((e) => e);
    expect(refused).toMatchObject({ closed: 'RATE_LIMITED' });
    expect(refused.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(refused.retryAfterSec).toBeLessThanOrEqual(60);
    expect(trackCalls()).toBe(100); // none of the refused look was asked
    // a smaller look that still fits is served: 20 tracks left
    expect((await titles.fetchTitles(u, range(101, 120))).complete).toBe(true);
    expect(trackCalls()).toBe(120);
    await expect(titles.fetchTitles(u, range(121, 121))).rejects.toMatchObject({ closed: 'RATE_LIMITED' });
    now += 61_000;
    expect((await titles.fetchTitles(u, range(1, 50))).complete).toBe(true);
  });

  test('the budget is the user\'s own, and only tracks that would be asked count (a repeat, a bad id, a refused look do not)', async () => {
    const a = userOf('a');
    const b = userOf('b');
    await titles.fetchTitles(a, range(1, 50));
    await titles.fetchTitles(a, range(51, 100));
    expect((await titles.fetchTitles(b, range(1, 50))).complete).toBe(true); // another user, own budget
    // 30 repeats of one id and 10 bad ids cost one track
    const before = trackCalls();
    await titles.fetchTitles(a, [...Array(30).fill(idOf(1)), ...Array(10).fill('../me')]);
    expect(trackCalls()).toBe(before + 1);
  });
});

describe('RA-209 · one overall deadline, then the partial answer', () => {
  const hang = () => new Promise(() => {}); // Spotify takes the request and never answers

  test('Spotify hangs after four answers: at the deadline the four are returned, the rest unnamed, complete: false, and the open requests are cancelled', async () => {
    jest.useFakeTimers();
    let n = 0;
    axios.get.mockImplementation((url) => { n += 1; return n <= 4 ? Promise.resolve({ data: track(url.split('/').pop()) }) : hang(); });
    const p = titles.fetchTitles(userOf('u1'), range(1, 50));
    let settled = false;
    p.then(() => { settled = true; }, () => { settled = true; });
    await jest.advanceTimersByTimeAsync(titles.DEADLINE_MS - 1000);
    expect(settled).toBe(false); // before the deadline it is still waiting
    await jest.advanceTimersByTimeAsync(1000);
    const out = await p;
    expect(out.complete).toBe(false);
    expect(out.tracks).toHaveLength(50);
    expect(out.tracks.filter((t) => t.title !== null)).toHaveLength(4);
    expect(out.tracks[4]).toMatchObject({ title: null, artists: [], art: null });
    expect(axios.get.mock.calls.length).toBeLessThanOrEqual(8); // nothing new was started after the first four hung
    const open = axios.get.mock.calls.slice(4).map(([, cfg]) => cfg.signal);
    expect(open.length).toBeGreaterThan(0);
    expect(open.every((s) => s && s.aborted)).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  });

  test('Spotify answers nothing at all: SPOTIFY_UNAVAILABLE at the deadline, not a wait of 13 timeouts', async () => {
    jest.useFakeTimers();
    axios.get.mockImplementation(hang);
    const p = titles.fetchTitles(userOf('u1'), range(1, 50)).catch((e) => e);
    await jest.advanceTimersByTimeAsync(titles.DEADLINE_MS);
    expect(await p).toMatchObject({ closed: 'SPOTIFY_UNAVAILABLE' });
  });

  test('a healthy lookup leaves no timer behind and is complete', async () => {
    jest.useFakeTimers();
    const out = await titles.fetchTitles(userOf('u1'), range(1, 50));
    expect(out.complete).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  });

  test('the deadline is shared by the one retry after a 401: the whole lookup stays inside it', async () => {
    expect(titles.DEADLINE_MS).toBeLessThanOrEqual(15_000);
    expect(titles.DEADLINE_MS).toBeGreaterThanOrEqual(8_000 + 1000); // a single request's own timeout still fits
    jest.useFakeTimers();
    const LATE = 7_000; // Spotify takes this long to say the token is not good
    User.updateOne.mockResolvedValue({ matchedCount: 1 });
    axios.post.mockResolvedValue({ data: { access_token: 'at-new', expires_in: 3600 } });
    axios.get.mockImplementation((_url, cfg) => (cfg.headers.Authorization === 'Bearer at-new'
      ? hang()
      : new Promise((_, no) => { setTimeout(() => no(httpError(401)), LATE); })));
    const user = { ...userOf('u1'), spotifyToken: { blob: 'b0' }, setToken() { this.spotifyToken = { blob: 'b1' }; } };
    let out = null;
    titles.fetchTitles(user, range(1, 50)).then((r) => { out = r; }, (e) => { out = e; });
    await jest.advanceTimersByTimeAsync(LATE);
    const retried = () => axios.get.mock.calls.filter(([, cfg]) => cfg.headers.Authorization === 'Bearer at-new');
    expect(retried()).toHaveLength(4); // the retry is out, on the fresh token
    await jest.advanceTimersByTimeAsync(titles.DEADLINE_MS - LATE - 1);
    expect(out).toBeNull();
    await jest.advanceTimersByTimeAsync(1); // the deadline of the first try, not a new one
    expect(out).toMatchObject({ closed: 'SPOTIFY_UNAVAILABLE' });
    expect(retried().every(([, cfg]) => cfg.signal.aborted)).toBe(true);
  });
});

describe('RA-312 · the token refresh is inside the deadline too', () => {
  const hang = () => new Promise(() => {});
  const expiredUser = (id) => ({ _id: id, getToken: () => ({ accessToken: 'at-old', refreshToken: 'rt', expiresAt: 1 }), spotifyToken: { blob: 'b' } });

  test('a refresh Spotify never answers ends the lookup at the deadline (plus a short grace), not after the refresh\'s own timeout and the requests', async () => {
    jest.useFakeTimers();
    axios.post.mockImplementation(hang); // the token endpoint takes the request and never answers
    const p = titles.fetchTitles(expiredUser('u1'), range(1, 5)).catch((e) => e);
    let settled = false;
    p.then(() => { settled = true; });
    await jest.advanceTimersByTimeAsync(titles.DEADLINE_MS - 1);
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(titles.DEADLINE_GRACE_MS + 1);
    expect(await p).toMatchObject({ closed: 'SPOTIFY_UNAVAILABLE' });
    expect(trackCalls()).toBe(0);
    expect(jest.getTimerCount()).toBe(0);
  });

  test('a 401, then a second refresh that never answers: the same end, and what the first pass could not name stays unnamed', async () => {
    jest.useFakeTimers();
    axios.get.mockImplementation(async () => { throw httpError(401); });
    axios.post.mockImplementation(hang);
    const p = titles.fetchTitles(userOf('u1'), range(1, 5)).catch((e) => e);
    await jest.advanceTimersByTimeAsync(titles.DEADLINE_MS + titles.DEADLINE_GRACE_MS + 1);
    expect(await p).toMatchObject({ closed: 'SPOTIFY_UNAVAILABLE' });
    expect(jest.getTimerCount()).toBe(0);
  });

  test('a refresh that answers in time changes nothing: the lookup is complete and no timer is left', async () => {
    jest.useFakeTimers();
    axios.post.mockResolvedValue({ data: { access_token: 'at-new', expires_in: 3600 } });
    const user = expiredUser('u1');
    user.setToken = jest.fn((_k, v) => { user.spotifyToken = { blob: 'b2' }; user.fresh = v; });
    const out = await titles.fetchTitles(user, range(1, 3));
    expect(out.complete).toBe(true);
    expect(axios.get.mock.calls.every(([, cfg]) => cfg.headers.Authorization === 'Bearer at-new')).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('RA-208 · a track relinked to the user\'s market keeps the id that was asked', () => {
  // Spotify answers GET /tracks/{asked} with the playable track's own id and `linked_from` naming the asked one.
  const relinked = (asked, playable) => track(playable, { linked_from: { id: asked, uri: `spotify:track:${asked}`, type: 'track' } });

  test('the name is shown, and the entry stays the asked id with its own uri', async () => {
    const asked = idOf(1);
    const playable = idOf(900);
    axios.get.mockImplementation(async () => ({ data: relinked(asked, playable) }));
    const out = await titles.fetchTitles(userOf('u1'), [asked]);
    expect(out.tracks).toEqual([{ id: asked, title: 'Title 900', artists: ['A'], uri: `spotify:track:${asked}`, art: 'https://i.scdn.co/image/m' }]);
  });

  test('an answer that is another track and does not link back to the asked id is still "gone"', async () => {
    const asked = idOf(1);
    for (const data of [track(idOf(900)), track(idOf(900), { linked_from: { id: idOf(2) } }), track(idOf(900), { linked_from: 'x' }), track(idOf(900), { linked_from: {} })]) {
      axios.get.mockImplementation(async () => ({ data }));
      titles._resetBudget();
      const out = await titles.fetchTitles(userOf('u1'), [asked]);
      expect(out.tracks[0]).toEqual({ id: asked, title: null, artists: [], uri: `spotify:track:${asked}`, art: null });
    }
  });
});
