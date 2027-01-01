'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-417 (compliance conditions 2b): the playlist on Spotify after a press. The real engine, playlist writer and token path; axios is the
// fake, and every request to Spotify is counted.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

jest.mock('axios');
const axios = require('axios');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const live = require('../app/services/set/liveStore');
const spotify = require('../app/services/spotify');
const tailPlaylist = require('../app/services/set/tailPlaylist');
const engine = require('../app/services/set/setEngine');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
let phones;
let puts;
let answer;
beforeAll(async () => { stop = await startMongo('kokonada_tail_playlist'); });
afterAll(async () => stop());
beforeEach(() => {
  live._resetMemory();
  tailPlaylist._reset();
  spotify._resetProcessState();
  phones = S.phones();
  puts = [];
  answer = async () => {};
  axios.get.mockResolvedValue({ data: {} }); // the reserve finds nothing by itself; the tests land their own
  axios.put.mockImplementation(async (url, body, cfg) => { puts.push({ url, uris: body.uris, timeout: cfg.timeout }); await answer(puts.length); return { data: {} }; });
});
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); });

async function ready({ contextUri = 'spotify:playlist:pl', playlist = 'pl' } = {}) {
  const { userId } = await makeUser();
  const user = await User.findById(userId);
  user.setToken('spotifyToken', { accessToken: 'tok', refreshToken: 'ref', expiresAt: Date.now() + 3_600_000 });
  user.set({ spotifySessionPlaylistId: playlist, spotifyScopes: 'playlist-modify-private' });
  await user.save();
  const setId = await S.playing(userId, { contextUri });
  await S.reserve(userId, setId, { softer: 20, livelier: 20 });
  axios.get.mockClear();
  return { userId, setId };
}
const failWith = (status, headers = {}) => Object.assign(new Error(`status ${status}`), { response: { status, headers, data: {} } });

test('one press, one full replace of the same playlist, with the played songs at its head and an 8 s bound', async () => {
  const { userId, setId } = await ready();
  await S.boundary(userId, setId, 1);
  await S.press(userId, setId, 'softer');
  await S.drain();
  const s = await S.state(userId, setId);
  const pool = await S.pool(userId, setId);
  expect(puts).toEqual([{ url: 'https://api.spotify.com/v1/playlists/pl/items', uris: s.order.map((i) => pool.tracks[i].uri), timeout: 8000 }]);
  expect(puts[0].uris.slice(0, 2)).toEqual([pool.tracks[0].uri, pool.tracks[1].uri]);
});

test('never two writes at once for one user: presses made during a write become one write of the newest order', async () => {
  const { userId, setId } = await ready();
  let flying = 0;
  let most = 0;
  let let_go;
  const out = new Promise((r) => { let_go = r; });
  answer = async () => { flying += 1; most = Math.max(most, flying); await out; flying -= 1; };
  await S.press(userId, setId, 'softer');
  for (let i = 0; puts.length < 1 && i < 400; i += 1) await new Promise((r) => setTimeout(r, 5));
  await S.press(userId, setId, 'softer');
  await S.press(userId, setId, 'livelier');
  let_go();
  await S.drain();
  expect(most).toBe(1);
  expect(puts).toHaveLength(2);
  const s = await S.state(userId, setId);
  const pool = await S.pool(userId, setId);
  expect(puts[1].uris).toEqual(s.order.map((i) => pool.tracks[i].uri));
});

test('a 429: the answer and the songs still go out, no further call to Spotify is made while it lasts, and discovery is not paused', async () => {
  const { userId, setId } = await ready();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  answer = async () => { throw failWith(429, { 'retry-after': '120' }); };
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: true });
  await S.drain();
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: true });
  await S.drain();
  expect(puts).toHaveLength(1);
  expect(axios.get).not.toHaveBeenCalled();
  expect(axios.post).not.toHaveBeenCalled();
  expect(phones.tails()).toHaveLength(2);
  expect(spotify.discoveryPaused()).toBe(false);
  // F-17: the hold is said once, with its length and whether Spotify named it
  expect(warn.mock.calls.map((c) => c.join(' ')).filter((l) => l.startsWith('[tailPlaylist]'))).toEqual(['[tailPlaylist] rewrite failed op=PUT /playlists/{id}/items status=429 held=120s retry-after=yes']);
  // after the time Spotify asked for, the next press writes again
  answer = async () => {};
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now + 121_000);
  await S.press(userId, setId, 'livelier');
  await S.drain();
  expect(puts).toHaveLength(2);
});

test.each([
  ['403', () => failWith(403)],
  ['404', () => failWith(404)],
  ['a timeout', () => Object.assign(new Error('timeout'), { code: 'ECONNABORTED' })],
])('%s: the answer and the songs still go out; one try, no new playlist, and the log names the operation and the status only', async (_name, err) => {
  const { userId, setId } = await ready();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  answer = async () => { throw err(); };
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: true });
  await S.drain();
  expect(phones.tails()).toHaveLength(1);
  expect(puts).toHaveLength(1);
  expect(axios.post).not.toHaveBeenCalled();
  expect(warn.mock.calls.map((c) => c.join(' ')).filter((l) => l.startsWith('[tailPlaylist]'))).toEqual([expect.stringMatching(/^\[tailPlaylist\] rewrite failed op=PUT \/playlists\/\{id\}\/items status=(403|404|)$/)]);
});

test('a set whose build attached no playlist, and an account that holds none, write nothing', async () => {
  for (const opts of [{ contextUri: null }, { playlist: null }]) {
    const { userId, setId } = await ready(opts);
    expect(await S.press(userId, setId, 'softer')).toMatchObject({ changed: true });
    await S.drain();
  }
  expect(puts).toEqual([]);
});

test('no write follows an accepted offer, its withdrawal, or a press after either (RULING-2 item 2)', async () => {
  const { userId, setId } = await ready();
  await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
  await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
  const next = await S.playing(userId, { contextUri: 'spotify:playlist:pl' });
  await S.reserve(userId, next, { softer: 20, livelier: 20 });
  expect(await engine.applyHrShift({ userId, setId: next, d: -1, src: 'hr', offerId: 'o', appliesFrom: 'next' })).toMatchObject({ ok: true, changed: true });
  await S.press(userId, next, 'softer');
  await engine.eraseHrShifts({ userId });
  await S.boundary(userId, next, 1);
  await S.press(userId, next, 'livelier');
  await S.drain();
  expect(phones.tails().length).toBeGreaterThanOrEqual(3);
  expect(puts).toEqual([]);
});
