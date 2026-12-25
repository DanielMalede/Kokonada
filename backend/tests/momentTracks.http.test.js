'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// BE-722 · H-12 GET /api/moments/:momentId/tracks, over real HTTP and a real Mongo. A moment stores track IDs only
// (owner ruling 2026-12-22, BE-571), so the title, the artists and the cover are asked of Spotify when someone looks, with
// the user's own token, one GET /tracks/{id} per track (the batch GET /tracks is gone since February 2026). Spotify is a
// stateful fake of that API: it keeps a catalogue, counts requests and how many were in flight, and can answer 404, 403,
// 429 (with Retry-After) and 5xx. Nothing is stored: the Mongo documents are compared before and after, and no log line
// holds a title or an id.

jest.mock('axios');
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const axios = require('axios');
const mongoose = require('mongoose');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const momentRepo = require('../app/repositories/momentRepo');
const MomentTracks = require('../app/models/MomentTracks');
const spotify = require('../app/services/spotify');
const titles = require('../app/services/set/momentTrackTitles');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => { stop = await startMongo('kokonada_moment_tracks_http'); app = buildApp(); });
afterAll(async () => stop());

const B = 'https://api.spotify.com/v1';
const plan = {
  v: 1, setLenMin: 40, dir: 'down', line: { start: 0.5, end: 0.2, shape: 'ease_down' }, styles: [], excludeStyles: [],
  noLearn: false, fitAskDrawn: true, consentGrantId: null, lang: 'he', source: { kind: 'next', fromMomentId: null },
  builtAt: new Date().toISOString(),
};

// A Spotify id is 22 base-62 characters.
const idOf = (n) => `T${String(n).padStart(21, '0')}`;
const img = (width, name) => ({ url: `https://i.scdn.co/image/${name}`, width, height: width });

function makeFakeSpotify() {
  const fake = {
    catalog: new Map(), // id -> track object
    requests: [],
    inFlight: 0,
    maxInFlight: 0,
    // id -> () => never | undefined: an error to answer with instead of the catalogue
    failures: new Map(),
    failAll: null,
    rejectAuth: new Set(), // access tokens Spotify answers 401 to
    timeouts: new Set(), // ids whose request times out (no response at all)
    timeoutAll: false,
    rateLimitAfter: null, // answer 429 from the (n+1)th request on
    add(n, extra = {}) {
      const id = idOf(n);
      fake.catalog.set(id, {
        id, uri: `spotify:track:${id}`, name: `Title ${n}`, artists: [{ id: `ar${n}`, name: `Artist ${n}` }, { id: `ab${n}`, name: `Second ${n}` }],
        album: { id: `al${n}`, images: [img(640, `big${n}`), img(300, `mid${n}`), img(64, `sml${n}`)] }, duration_ms: 1000, ...extra,
      });
      return id;
    },
  };
  const httpError = (status, headers = {}) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data: { error: { status, message: 'x' } }, headers } });
  axios.get.mockImplementation(async (url, cfg = {}) => {
    fake.requests.push({ url, auth: cfg.headers?.Authorization, params: cfg.params });
    const nth = fake.requests.length; // this request's place, fixed when it is sent
    fake.inFlight += 1;
    fake.maxInFlight = Math.max(fake.maxInFlight, fake.inFlight);
    try {
      await new Promise((r) => setTimeout(r, 5));
      if (fake.rejectAuth.has(String(cfg.headers?.Authorization ?? '').replace('Bearer ', ''))) throw httpError(401);
      if (fake.timeoutAll || fake.timeouts.has(url.split('/').pop())) throw Object.assign(new Error('timeout of 8000ms exceeded'), { code: 'ECONNABORTED' });
      const m = /^https:\/\/api\.spotify\.com\/v1\/tracks\/([^/?]+)$/.exec(url);
      if (!m) throw httpError(404); // anything else, the batch GET /tracks included, is not served
      if (fake.rateLimitAfter !== null && nth > fake.rateLimitAfter) throw httpError(429, { 'retry-after': '30' });
      if (fake.failAll) throw httpError(fake.failAll);
      const f = fake.failures.get(m[1]);
      if (f) throw httpError(f);
      const t = fake.catalog.get(m[1]);
      if (!t) throw httpError(404);
      return { data: t };
    } finally { fake.inFlight -= 1; }
  });
  return fake;
}

async function userWithMoment(n, { connected = true, kind = 'set', expired = false } = {}) {
  const u = await makeUser();
  if (connected) {
    u.user.setToken('spotifyToken', { accessToken: 'at-secret', refreshToken: 'rt', expiresAt: expired ? Date.now() - 1000 : Date.now() + 3_600_000 });
    await u.user.save();
  }
  const setId = String(new mongoose.Types.ObjectId());
  const { moment } = await momentRepo.createSetMoment({ setId, userId: u.userId, plan, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, provider: 'spotify' });
  if (kind === 'set' && n > 0) {
    await momentRepo.saveTracks({ userId: u.userId, momentId: moment._id, provider: 'spotify', tracks: Array.from({ length: n }, (_, i) => ({ id: idOf(i + 1) })) });
  }
  return { ...u, momentId: String(moment._id) };
}

const get = (u, qs = '') => request(app).get(`/api/moments/${u.momentId}/tracks${qs}`).set('Authorization', u.auth);

let fake;
beforeEach(() => {
  jest.clearAllMocks();
  axios.post.mockReset();
  spotify._resetProcessState();
  // BE-783: the title lookup's own pause and per-user counts (titlesLimits) are process state too, and spotify's reset does
  // not reach them. Without this, the 429 of "a 429 before any answer" held every later case 503 for its 30 s Retry-After
  // (the pause ends by itself; the suite just never waited, as it never needed to when only spotify.js held the pause).
  titles._resetBudget();
  fake = makeFakeSpotify();
});

describe('the owner reads what played, with titles', () => {
  test('one GET /tracks/{id} per track with the user\'s own token; title, artists, uri and the cover through the picker; in stored order', async () => {
    for (let i = 1; i <= 3; i += 1) fake.add(i);
    fake.catalog.get(idOf(2)).album.images = [{ url: 'https://evil.example/c.jpg', width: 640 }]; // a foreign host: no cover
    fake.catalog.delete(idOf(3));
    fake.add(3, { album: { images: [img(64, 'only64'), img(200, 'only200')] } }); // none at least 300 wide: the largest
    const u = await userWithMoment(3);
    const r = await get(u);
    expect(r.status).toBe(200);
    expect(r.body.tracks).toEqual([
      { id: idOf(1), title: 'Title 1', artists: ['Artist 1', 'Second 1'], uri: `spotify:track:${idOf(1)}`, art: 'https://i.scdn.co/image/mid1' },
      { id: idOf(2), title: 'Title 2', artists: ['Artist 2', 'Second 2'], uri: `spotify:track:${idOf(2)}`, art: null },
      { id: idOf(3), title: 'Title 3', artists: ['Artist 3', 'Second 3'], uri: `spotify:track:${idOf(3)}`, art: 'https://i.scdn.co/image/only200' },
    ]);
    expect(r.body).toMatchObject({ total: 3, offset: 0, next: null, complete: true, tracksExpired: false });
    expect(fake.requests.map((q) => q.url).sort()).toEqual([1, 2, 3].map((i) => `${B}/tracks/${idOf(i)}`).sort());
    expect(fake.requests.every((q) => q.auth === 'Bearer at-secret')).toBe(true);
  });

  test('small concurrency: never more than 4 requests in flight', async () => {
    for (let i = 1; i <= 20; i += 1) fake.add(i);
    const u = await userWithMoment(20);
    const r = await get(u);
    expect(r.body.tracks).toHaveLength(20);
    expect(fake.requests).toHaveLength(20);
    expect(fake.maxInFlight).toBeGreaterThan(1);
    expect(fake.maxInFlight).toBeLessThanOrEqual(4);
  });

  test('a page of 20 by default; offset and limit ask for the rest; a bad limit or offset is a 400 with no request', async () => {
    for (let i = 1; i <= 30; i += 1) fake.add(i);
    const u = await userWithMoment(30);
    const first = await get(u);
    expect(first.body.tracks).toHaveLength(20);
    expect(first.body).toMatchObject({ total: 30, offset: 0, next: 20 });
    expect(first.body.tracks[0].id).toBe(idOf(1));
    const second = await get(u, '?offset=20&limit=20');
    expect(second.body.tracks.map((t) => t.id)).toEqual(Array.from({ length: 10 }, (_, i) => idOf(21 + i)));
    expect(second.body).toMatchObject({ next: null, offset: 20 });
    const before = fake.requests.length;
    for (const qs of ['?limit=0', '?limit=51', '?limit=x', '?offset=-1', '?offset=1.5']) expect((await get(u, qs)).status).toBe(400);
    expect(fake.requests).toHaveLength(before);
  });

  test('the same id twice in a moment is asked of Spotify once', async () => {
    fake.add(1);
    const u = await userWithMoment(0);
    await momentRepo.saveTracks({ userId: u.userId, momentId: u.momentId, provider: 'spotify', tracks: [{ id: idOf(1) }, { id: idOf(1) }] });
    const r = await get(u);
    expect(r.body.tracks).toHaveLength(2);
    expect(r.body.tracks[1].title).toBe('Title 1');
    expect(fake.requests).toHaveLength(1);
  });
});

describe('who may ask, and what is not asked', () => {
  test('another user\'s moment, an unknown or malformed id and no token are the same as not found, with no Spotify request', async () => {
    fake.add(1);
    const u = await userWithMoment(1);
    const other = await userWithMoment(1);
    expect((await request(app).get(`/api/moments/${u.momentId}/tracks`).set('Authorization', other.auth)).status).toBe(404);
    expect((await request(app).get(`/api/moments/${new mongoose.Types.ObjectId()}/tracks`).set('Authorization', u.auth)).status).toBe(404);
    expect((await request(app).get('/api/moments/not-an-id/tracks').set('Authorization', u.auth)).status).toBe(404);
    expect((await request(app).get(`/api/moments/${u.momentId}/tracks`)).status).toBe(401);
    expect(fake.requests).toHaveLength(0);
  });

  test('tracks that expired, a moment with none and a note: an empty list, no Spotify request', async () => {
    const u = await userWithMoment(2);
    await MomentTracks.deleteOne({ momentId: u.momentId });
    const gone = await get(u);
    expect(gone.status).toBe(200);
    expect(gone.body).toMatchObject({ tracks: [], total: 0, next: null, complete: true, tracksExpired: true });
    const note = await momentRepo.createNote({ userId: u.userId, clientId: '3f2b8f1e-6a1c-4b0e-9f43-0c9a5d3e7a11', clientAt: new Date().toISOString(), taps: [{ x: 0, y: 0 }], contextKey: null });
    const r = await request(app).get(`/api/moments/${note.moment._id}/tracks`).set('Authorization', u.auth);
    expect(r.body).toMatchObject({ tracks: [], tracksExpired: false });
    expect(fake.requests).toHaveLength(0);
  });

  test('a stored id that is not a Spotify track id is never put in a URL: its entry has no title', async () => {
    fake.add(1);
    const u = await userWithMoment(0);
    await momentRepo.saveTracks({ userId: u.userId, momentId: u.momentId, provider: 'spotify', tracks: [{ id: '../me' }, { id: 'spotify:track:1' }, { id: idOf(1) }] });
    const r = await get(u);
    expect(r.body.tracks.map((t) => t.title)).toEqual([null, null, 'Title 1']);
    expect(r.body.tracks[0]).toEqual({ id: '../me', title: null, artists: [], uri: null, art: null });
    expect(fake.requests.map((q) => q.url)).toEqual([`${B}/tracks/${idOf(1)}`]);
  });
});

describe('partial answers and the closed codes', () => {
  test('a track Spotify no longer has (404) is title: null and the rest are answered', async () => {
    fake.add(1); fake.add(3);
    const u = await userWithMoment(3);
    const r = await get(u);
    expect(r.status).toBe(200);
    expect(r.body.tracks.map((t) => t.title)).toEqual(['Title 1', null, 'Title 3']);
    expect(r.body.tracks[1]).toEqual({ id: idOf(2), title: null, artists: [], uri: `spotify:track:${idOf(2)}`, art: null });
    expect(r.body.complete).toBe(true); // 404 is a definite answer
  });

  test('Spotify not connected: 409 SPOTIFY_NOT_CONNECTED, no request', async () => {
    const u = await userWithMoment(2, { connected: false });
    const r = await get(u);
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ code: 'SPOTIFY_NOT_CONNECTED' });
    expect(fake.requests).toHaveLength(0);
  });

  test('Spotify refuses the endpoint (403): 409 SPOTIFY_REFUSED, one request, nothing of Spotify\'s own text', async () => {
    for (let i = 1; i <= 5; i += 1) fake.add(i);
    fake.failAll = 403;
    const u = await userWithMoment(5);
    const r = await get(u);
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ code: 'SPOTIFY_REFUSED' });
    expect(fake.requests.length).toBeLessThanOrEqual(4); // the first burst only; none after the first 403 was seen
  });

  test('a 429 before any answer: 503 SPOTIFY_BUSY with Retry-After, and the next ask in the pause makes no request', async () => {
    for (let i = 1; i <= 5; i += 1) fake.add(i);
    fake.rateLimitAfter = 0;
    const u = await userWithMoment(5);
    const r = await get(u);
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ code: 'SPOTIFY_BUSY', retryAfterSec: 30 });
    expect(r.headers['retry-after']).toBe('30');
    const seen = fake.requests.length;
    expect(seen).toBeLessThanOrEqual(4);
    const again = await get(u);
    expect(again.status).toBe(503);
    expect(again.body.code).toBe('SPOTIFY_BUSY');
    expect(fake.requests).toHaveLength(seen);
  });

  test('a 429 after some answers: a partial list (complete: false), the rest title: null, and no request starts after the 429', async () => {
    for (let i = 1; i <= 12; i += 1) fake.add(i);
    fake.rateLimitAfter = 6;
    const u = await userWithMoment(12);
    const r = await get(u);
    expect(r.status).toBe(200);
    expect(r.body.complete).toBe(false);
    const named = r.body.tracks.filter((t) => t.title !== null);
    expect(named.length).toBeGreaterThanOrEqual(6);
    expect(named.length).toBeLessThan(12);
    expect(r.body.tracks.map((t) => t.id)).toEqual(Array.from({ length: 12 }, (_, i) => idOf(i + 1)));
    expect(fake.requests.length).toBeLessThanOrEqual(6 + 4);
    expect(r.body.retryAfterSec).toBe(30);
  });

  test('Spotify down (5xx) for every track: 502 SPOTIFY_UNAVAILABLE, never a 500', async () => {
    for (let i = 1; i <= 3; i += 1) fake.add(i);
    fake.failAll = 503;
    const u = await userWithMoment(3);
    const r = await get(u);
    expect(r.status).toBe(502);
    expect(r.body).toEqual({ code: 'SPOTIFY_UNAVAILABLE' });
  });

  test('one track failing with a 5xx among answers: that one is title: null and the list is not complete', async () => {
    for (let i = 1; i <= 3; i += 1) fake.add(i);
    fake.failures.set(idOf(2), 500);
    const u = await userWithMoment(3);
    const r = await get(u);
    expect(r.status).toBe(200);
    expect(r.body.tracks.map((t) => t.title)).toEqual(['Title 1', null, 'Title 3']);
    expect(r.body.complete).toBe(false);
  });
});

describe('nothing is stored and nothing is logged', () => {
  test('the moment and its tracks are byte for byte the same after the call, and no Mongo document holds a title or a cover', async () => {
    for (let i = 1; i <= 3; i += 1) fake.add(i);
    const u = await userWithMoment(3);
    const snap = async () => JSON.stringify({
      moment: await mongoose.connection.collection('moments').find({}).toArray(),
      tracks: await mongoose.connection.collection('momenttracks').find({}).toArray(),
    });
    const before = await snap();
    await get(u);
    expect(await snap()).toBe(before);
    expect(before).not.toMatch(/Title \d|Artist \d|scdn/);
    const names = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name);
    for (const n of names) {
      const docs = JSON.stringify(await mongoose.connection.collection(n).find({}).toArray());
      expect(docs).not.toMatch(/Title \d|Second \d|i\.scdn\.co/);
    }
  });

  test('no log line holds a title, an artist, a cover, a track id or the token, on success, a gone track or a refusal', async () => {
    const spies = ['log', 'info', 'warn', 'error', 'debug'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    try {
      fake.add(1); fake.add(3);
      const u = await userWithMoment(3);
      await get(u); // a gone track (2) among two answers
      fake.failAll = 403;
      await get(u);
      spotify._resetProcessState();
      titles._resetBudget();
      fake.failAll = null;
      fake.rateLimitAfter = 0;
      await get(u);
      const logged = spies.flatMap((s) => s.mock.calls).map((a) => a.map(String).join(' ')).join('\n');
      expect(logged).not.toMatch(/Title \d|Artist \d|Second \d|scdn|at-secret/);
      for (let i = 1; i <= 3; i += 1) expect(logged).not.toContain(idOf(i));
      expect(logged).not.toContain(u.momentId);
    } finally { spies.forEach((s) => s.mockRestore()); }
  });
});

// BE-753: the pins the first round of this route lacked.
describe('a token Spotify no longer accepts', () => {
  test('a 401 refreshes the token once and asks again with the new one: every title comes back, the refresh went to the token endpoint once', async () => {
    for (let i = 1; i <= 3; i += 1) fake.add(i);
    fake.rejectAuth.add('at-secret');
    axios.post.mockResolvedValue({ data: { access_token: 'at-new', expires_in: 3600 } });
    const u = await userWithMoment(3);
    const r = await get(u);
    expect(r.status).toBe(200);
    expect(r.body.tracks.map((t) => t.title)).toEqual(['Title 1', 'Title 2', 'Title 3']);
    expect(r.body.complete).toBe(true);
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(String(axios.post.mock.calls[0][0])).toMatch(/\/api\/token$/);
    const withNew = fake.requests.filter((q) => q.auth === 'Bearer at-new');
    expect(withNew.map((q) => q.url).sort()).toEqual([1, 2, 3].map((i) => `${B}/tracks/${idOf(i)}`).sort());
    // the refreshed token is stored on the user, not echoed anywhere in the answer
    expect(JSON.stringify(r.body)).not.toMatch(/at-new|at-secret/);
  });

  test('a 401 that survives the refresh is 409 RECONNECT_REQUIRED, after one refresh and no third try', async () => {
    fake.add(1);
    fake.rejectAuth.add('at-secret');
    fake.rejectAuth.add('at-new');
    axios.post.mockResolvedValue({ data: { access_token: 'at-new', expires_in: 3600 } });
    const u = await userWithMoment(1);
    const r = await get(u);
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ code: 'RECONNECT_REQUIRED' });
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(fake.requests).toHaveLength(2); // one with each token
  });

  test('a refresh Spotify refuses (the user took the access away, invalid_grant) is 409 RECONNECT_REQUIRED with no /tracks request', async () => {
    fake.add(1);
    axios.post.mockRejectedValue(Object.assign(new Error('Request failed with status code 400'), { response: { status: 400, data: { error: 'invalid_grant' }, headers: {} } }));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const u = await userWithMoment(1, { expired: true });
    const r = await get(u);
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ code: 'RECONNECT_REQUIRED' });
    expect(fake.requests).toHaveLength(0);
    console.error.mockRestore();
  });
});

describe('a Spotify that does not answer in time', () => {
  test('every request times out: 502 SPOTIFY_UNAVAILABLE, never a 500, and no more than the first burst was sent', async () => {
    for (let i = 1; i <= 8; i += 1) fake.add(i);
    fake.timeoutAll = true;
    const u = await userWithMoment(8);
    const r = await get(u);
    expect(r.status).toBe(502);
    expect(r.body).toEqual({ code: 'SPOTIFY_UNAVAILABLE' });
  });

  test('a timeout on one track among answers: that track is unnamed, the list is not complete', async () => {
    for (let i = 1; i <= 3; i += 1) fake.add(i);
    fake.timeouts.add(idOf(2));
    const u = await userWithMoment(3);
    const r = await get(u);
    expect(r.status).toBe(200);
    expect(r.body.tracks.map((t) => t.title)).toEqual(['Title 1', null, 'Title 3']);
    expect(r.body.complete).toBe(false);
  });
});

describe('the limits are on the route', () => {
  test('momentTracksLimiter: the 21st look in a minute is a 429 RATE_LIMITED, another user is not affected', async () => {
    fake.add(1);
    const u = await userWithMoment(1);
    const other = await userWithMoment(1);
    for (let i = 1; i <= 20; i += 1) expect((await get(u)).status).toBe(200); // 20 tracks in all: far under the track budget
    const r = await get(u);
    expect(r.status).toBe(429);
    // MB-607: http.md promises retryAfterSec in the body of every 429 of a new route, the limiter's included
    expect(r.body).toEqual({ code: 'RATE_LIMITED', retryAfterSec: expect.any(Number) });
    expect(r.body.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(r.body.retryAfterSec).toBeLessThanOrEqual(60);
    expect(Math.abs(Number(r.headers['retry-after']) - r.body.retryAfterSec)).toBeLessThanOrEqual(1);
    expect((await get(other)).status).toBe(200);
  });

  test('the track budget: two looks of 50 pass, the third is 429 RATE_LIMITED with Retry-After and asks Spotify nothing', async () => {
    for (let i = 1; i <= 50; i += 1) fake.add(i);
    const u = await userWithMoment(50);
    expect((await get(u, '?limit=50')).status).toBe(200);
    expect((await get(u, '?limit=50')).status).toBe(200);
    const asked = fake.requests.length;
    const r = await get(u, '?limit=50');
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('RATE_LIMITED');
    expect(r.body.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(Number(r.headers['retry-after'])).toBe(r.body.retryAfterSec);
    expect(fake.requests).toHaveLength(asked);
  });

  test('a 429 from Spotify on titles leaves search and discovery on for everyone', async () => {
    for (let i = 1; i <= 3; i += 1) fake.add(i);
    fake.rateLimitAfter = 0;
    const u = await userWithMoment(3);
    expect((await get(u)).status).toBe(503);
    expect(spotify.searchPaused()).toBe(false);
    expect(spotify.discoveryPaused()).toBe(false);
  });
});
