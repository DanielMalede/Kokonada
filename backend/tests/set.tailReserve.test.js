'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-417: the reserve. The real engine, the real Spotify adapter and the real ledger; axios is a stateful fake of Spotify's search and
// playlist pages that records every request.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

jest.mock('axios');
const axios = require('axios');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const { idOf } = require('./helpers/tailFixtures');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const spotify = require('../app/services/spotify');
const ledger = require('../app/services/ledger/serveLedger');
const tailReserve = require('../app/services/set/tailReserve');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const { canonicalKey } = require('../app/services/identity/trackIdentity');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
let phones;
let asked;
let answer;
beforeAll(async () => { stop = await startMongo('kokonada_tail_reserve'); });
afterAll(async () => stop());
beforeEach(() => {
  live._resetMemory();
  spotify._resetProcessState();
  phones = S.phones();
  asked = [];
  answer = async () => {};
  jest.spyOn(spotify, 'getValidToken').mockResolvedValue('tok');
  axios.get.mockImplementation(async (url, { params }) => {
    const path = url.replace('https://api.spotify.com/v1', '');
    asked.push(path === '/search' ? `search ${params.q}` : `read ${path.split('/')[2]}`);
    await answer(asked.length);
    if (path === '/search') return { data: { playlists: { items: [{ id: `pl-${params.q.replace(/ /g, '_')}`, owner: { id: 'someone' } }] } } };
    const of = path.split('/')[2];
    return { data: { items: Array.from({ length: 40 }, (_, i) => ({ item: { id: idOf(`${of}${i}`), uri: `spotify:track:${idOf(`${of}${i}`)}`, type: 'track', name: `Song ${of} ${i}`, artists: [{ id: `a${i}`, name: `${of} artist ${i}` }] } })) } };
  });
});
afterEach(async () => { await S.drain(); await tailReserve._drain(); jest.restoreAllMocks(); delete process.env.VECTOR_DISCOVERY; });

const linked = async () => {
  const { userId } = await makeUser();
  await User.collection.updateOne({ email: (await User.findById(userId)).email }, { $set: { spotifyToken: { blob: 'x' }, musicProvider: 'spotify' } });
  return userId;
};
const settled = () => tailReserve._drain();
const reserveOf = async (userId, setId) => (await S.pool(userId, setId)).tracks.slice(12);

test.each([
  ['focus', ['search ambient chill', 'read pl-ambient_chill', 'search good vibes', 'read pl-good_vibes']],
  ['unwind', ['search calm vibes', 'read pl-calm_vibes', 'search good vibes', 'read pl-good_vibes']],
  ['uplift', ['search chill evening', 'read pl-chill_evening', 'search upbeat hits', 'read pl-upbeat_hits']],
  ['energize', ['search feel good', 'read pl-feel_good', 'search adrenaline workout', 'read pl-adrenaline_workout']],
  ['calm', ['search acoustic chill', 'read pl-acoustic_chill']],
  ['intense', ['search power workout', 'read pl-power_workout']],
])('%s: one search and one read a side, and no more', async (moodKey, requests) => {
  const userId = await linked();
  const setId = await S.playing(userId, { built: { moodKey } });
  await settled();
  expect(asked).toEqual(requests);
  const songs = await reserveOf(userId, setId);
  expect(songs).toHaveLength(requests.length === 4 ? 50 : 25);
  expect((await S.state(userId, setId)).reserve).toBe('ready');
  expect(phones.tails()).toEqual([]); // nobody asked for a change
});

test('nothing is asked with vector discovery on, while Spotify is paused, for a taste that cannot be judged, or with no Spotify set', async () => {
  const run = async (opts, before = () => {}) => {
    const userId = await linked();
    const setId = await S.start(userId, opts);
    await before(userId, setId);
    await S.play(userId, setId);
    await settled();
    expect(asked).toEqual([]);
    expect((await S.state(userId, setId)).noSide).toEqual([-1, 1]);
  };
  process.env.VECTOR_DISCOVERY = 'true';
  await run({});
  delete process.env.VECTOR_DISCOVERY;
  await run({}, (userId, setId) => live.update(engine.keyOf.pending(userId, setId), (p) => ({ ...p, provider: 'youtube' }), 900));
  jest.spyOn(spotify, 'artistTagsAvailable').mockReturnValue(false);
  await run({ built: { hasTaste: true } });
  spotify.markDiscoveryUnavailable(60000);
  await run({});
});

test('a set that starts twice, on two servers, is fetched for once', async () => {
  const userId = await linked();
  const setId = await S.start(userId);
  await S.play(userId, setId);
  await engine.playing({ userId, payload: { v: 3, setId } }); // the replayed ack
  setBus.emit(setBus.EVENTS.SET_PLAYING, { userId, setId, plan: null, consentGrantId: null, contextKey: null }); // a second instance's listener
  await settled();
  expect(asked).toHaveLength(4);
});

test('what Spotify is asked is the same with a heart rate, a health grant and an accepted offer, and without them', async () => {
  const run = async (health) => {
    asked = [];
    const userId = await linked();
    if (health) await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
    const setId = await S.playing(userId);
    if (health) {
      setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 150, sampleAt: new Date().toISOString(), settled: true });
      expect((await engine.applyHrShift({ userId, setId, d: -1, src: 'hr', offerId: 'o1', appliesFrom: 'next' })).ok).toBe(true);
    }
    await settled();
    if (health) await engine.applyHrShift({ userId, setId, d: -1, src: 'hr', offerId: 'o2', appliesFrom: 'next' });
    return [...asked];
  };
  expect(await run(true)).toEqual(await run(false));
});

test('a 429 ends the fetch and sets the shared pause; the other side is not asked for', async () => {
  answer = async (n) => { if (n === 2) throw Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '30' } } }); };
  const userId = await linked();
  const setId = await S.playing(userId);
  await settled();
  expect(asked).toHaveLength(2);
  expect(spotify.discoveryPaused()).toBe(true);
  expect((await S.state(userId, setId))).toMatchObject({ reserve: 'ready', noSide: [-1, 1] });
});

test('a request that times out costs its side only, and pauses nothing', async () => {
  answer = async (n) => { if (n === 1) throw Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }); };
  const userId = await linked();
  const setId = await S.playing(userId);
  await settled();
  expect(spotify.discoveryPaused()).toBe(false);
  expect((await reserveOf(userId, setId)).every((t) => t.side === 1)).toBe(true);
  expect((await S.state(userId, setId)).noSide).toEqual([-1]);
});

test.each([
  ['the set ends', (u, id) => engine.end({ userId: u, payload: { v: 3, setId: id, reason: 'user_stopped' } })],
  ['Spotify is disconnected', (u) => engine.endUserSets({ userId: u, reason: 'session_revoked', provider: 'spotify' })],
  ['the account is deleted', (u) => engine.eraseUser({ userId: u })],
])('%s while the fetch is out: no pool comes back, and no later request is sent', async (_name, act) => {
  const userId = await linked();
  let let_go;
  const out = new Promise((r) => { let_go = r; });
  answer = (n) => (n === 2 ? out : undefined);
  const setId = await S.playing(userId);
  while (asked.length < 2) await new Promise((r) => setTimeout(r, 5));
  await act(userId, setId);
  let_go();
  await settled();
  expect(await live.keys(`set:live:${userId}:`)).toEqual([]);
  expect(asked).toHaveLength(2);
});

test('a press before the reserve landed says changed:false, and one set_tail after it carries the songs', async () => {
  const userId = await linked();
  let let_go;
  const out = new Promise((r) => { let_go = r; });
  answer = () => out;
  const setId = await S.playing(userId);
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: false, rev: 0 });
  let_go();
  await settled();
  await S.drain();
  expect(phones.tails()).toHaveLength(1);
  expect(phones.tails()[0]).toMatchObject({ rev: 1, fromIndex: 1 });
  expect(phones.tails()[0].tracks.slice(0, 3).map((t) => /pl-/.test(t.title))).toEqual([true, true, false]);
});

test('presses that waited for a side that never came are taken off the line, so the other way acts at once', async () => {
  answer = async (n) => { if (n === 1) throw Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }); };
  const userId = await linked();
  const setId = await S.playing(userId);
  await S.press(userId, setId, 'softer');
  await settled();
  const s = await S.state(userId, setId);
  expect([s.lineShift, s.pendingShifts]).toEqual([0, []]);
  expect(await S.press(userId, setId, 'livelier')).toMatchObject({ changed: true });
});

test('songs the set holds, and songs served lately, are not taken; a reserve song counts as served when it starts', async () => {
  const userId = await linked();
  const raw = (i) => ({ provider: 'spotify', name: `Song pl-ambient_chill ${i}`, artists: [{ name: `pl-ambient_chill artist ${i}` }] });
  jest.spyOn(ledger, 'hardExcluded').mockResolvedValue(new Set([canonicalKey(raw(0))]));
  const recorded = jest.spyOn(ledger, 'recordServes').mockResolvedValue({ recorded: 1 });
  const setId = await S.playing(userId);
  await settled();
  const softer = (await reserveOf(userId, setId)).filter((t) => t.side === -1);
  expect(softer[0].title).toBe('Song pl-ambient_chill 1');
  await S.press(userId, setId, 'softer');
  expect(recorded).not.toHaveBeenCalled();
  await S.boundary(userId, setId, 1);
  await S.drain();
  expect(recorded).toHaveBeenCalledTimes(1);
  expect(recorded.mock.calls[0][0]).toMatchObject({ userId, sessionId: setId, entries: [{ canonicalKey: softer[0].canonicalKey, moodKey: 'focus' }] });
});

// BE-901: the record of the songs a boundary started is announced to the ledger the moment the boundary hands it off. Before that,
// `recordStarted` asked `isErasing` and read the pool first, and a build of the same account that read the window in that gap did not
// wait for a write the ledger had not heard of yet.
test('BE-901: a read of the account right after a boundary waits for the record of the songs it started, before the record has reached the ledger', async () => {
  const pendingWrites = require('../app/services/ledger/pendingWrites');
  const erasing = require('../app/services/set/erasing');
  const userId = await linked();
  const setId = await S.playing(userId);
  await settled();
  await S.press(userId, setId, 'softer');
  let leave;
  const gate = new Promise((r) => { leave = () => r(false); });
  jest.spyOn(erasing, 'isErasing').mockImplementation(() => gate); // slow, for every caller, and so in the gap
  const recorded = jest.spyOn(ledger, 'recordServes').mockResolvedValue({ recorded: 1 });
  await S.boundary(userId, setId, 1);
  expect(recorded).not.toHaveBeenCalled(); // the record is still in the gap
  const waiting = pendingWrites.waitFor(userId);
  expect(waiting).not.toBeNull(); // and the ledger already knows a write of this account is on its way
  expect(pendingWrites.waitFor('another-account')).toBeNull();
  leave();
  await waiting;
  await S.drain();
  expect(recorded).toHaveBeenCalledTimes(1);
});

// A side's playlist that opens with one artist. The read is one page either way; what is kept puts that artist's songs past four behind the others.
test('a side whose playlist opens with one artist: four of its songs, then the others', async () => {
  const fake = axios.get.getMockImplementation();
  axios.get.mockImplementation(async (url, cfg) => {
    const r = await fake(url, cfg);
    (r.data.items ?? []).slice(0, 30).forEach((x) => { x.item.artists = [{ id: 'one', name: 'one' }]; });
    return r;
  });
  const userId = await linked();
  const setId = await S.playing(userId);
  await settled();
  const softer = (await reserveOf(userId, setId)).filter((t) => t.side === -1);
  expect(softer).toHaveLength(25);
  // songs 30 to 39 are the other artists (the fixture's id for 30 is song 3's, so nine of them): the four of one artist and the nine come first
  expect(softer.slice(0, 13).filter((t) => t.artist === 'one')).toHaveLength(4);
  expect(asked).toHaveLength(4);
});
