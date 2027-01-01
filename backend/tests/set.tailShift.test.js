'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-417 · S-06, S-20: a press changes the songs that follow, in the same compare-and-set as the shift. Real Mongo, engine and
// in-process live store.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const momentRepo = require('../app/repositories/momentRepo');
const P = require('../app/services/set/params');

jest.setTimeout(120000);
let stop;
let phones;
beforeAll(async () => { stop = await startMongo('kokonada_tail_shift'); });
afterAll(async () => stop());
beforeEach(() => { live._resetMemory(); phones = S.phones(); });
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); });

async function ready(opts, sides) {
  const { userId } = await makeUser();
  const setId = await S.playing(userId, opts);
  await S.reserve(userId, setId, sides);
  return { userId, setId };
}
const steers = async (userId, setId) => (await momentRepo.rowsOf(userId, setId)).map((r) => r.d);

test('a press: the ack names the change and where it lands, and one set_tail carries the whole tail and no cause', async () => {
  const { userId, setId } = await ready();
  expect(await S.press(userId, setId, 'softer')).toEqual({ ok: true, appliesFrom: 'next', shift: -1, rev: 1, fromIndex: 1, changed: true });
  await S.drain();
  const [tail] = phones.tails();
  expect(phones.tails()).toHaveLength(1);
  expect(Object.keys(tail).sort()).toEqual(['fromIndex', 'rev', 'setId', 'tracks', 'v']);
  expect(tail).toMatchObject({ v: 3, setId, rev: 1, fromIndex: 1 });
  expect(tail.tracks).toHaveLength(11);
  expect(S.sides(tail.tracks)).toEqual([-1, -1, 0, -1, -1, 0, -1, -1, 0, -1, -1]);
  expect(Object.keys(tail.tracks[0]).sort()).toEqual(['art', 'artist', 'id', 'title', 'uri']);
  expect(phones.sent.every((s) => s.userId === userId)).toBe(true);
});

test('the second press is heard too; a third changes nothing, stores no shift, and its row is still kept', async () => {
  const { userId, setId } = await ready({}, { softer: 20, livelier: 20 });
  await S.press(userId, setId, 'softer');
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ rev: 2, changed: true });
  const third = await S.press(userId, setId, 'softer');
  expect(third).toEqual({ ok: true, appliesFrom: 'next', shift: -1, rev: 2, fromIndex: 1, changed: false });
  expect((await S.state(userId, setId)).pendingShifts).toHaveLength(2);
  expect(await steers(userId, setId)).toEqual([-1, -1, -1]);
  await S.drain();
  expect(new Set(S.sides(phones.tails().at(-1).tracks))).toEqual(new Set([-1]));
});

test('inside the last 15 seconds the next song stays and the one after it changes', async () => {
  const { userId, setId } = await ready();
  const late = await S.press(userId, setId, 'softer', { msToTrackEnd: P.LATE_CHANGE_CUTOFF_S * 1000 - 1 });
  expect(late).toMatchObject({ appliesFrom: 'after_next', fromIndex: 2, changed: true });
  await S.drain();
  const [tail] = phones.tails();
  expect(tail.fromIndex).toBe(1); // the tail starts after the playing song
  expect(tail.tracks[0].title).toBe('Song b1');
  expect(S.sides(tail.tracks).slice(1, 4)).toEqual([-1, -1, 0]);
});

test('the other way before the first press landed replaces it: only livelier is heard, kept and learned', async () => {
  const { userId, setId } = await ready();
  await S.press(userId, setId, 'softer');
  expect(await S.press(userId, setId, 'livelier')).toMatchObject({ shift: 1, rev: 2, changed: true });
  await S.drain();
  expect(S.sides(phones.tails().at(-1).tracks)).not.toContain(-1);
  expect((await S.state(userId, setId)).pendingShifts.map((p) => Math.sign(p.delta))).toEqual([1]);
  expect(await steers(userId, setId)).toEqual([1]);
});

test('the other way after it landed adds: the built songs come back, and both rows stay', async () => {
  const { userId, setId } = await ready();
  await S.press(userId, setId, 'softer');
  await S.boundary(userId, setId, 1);
  expect(await S.press(userId, setId, 'livelier')).toMatchObject({ changed: true });
  await S.drain();
  expect(new Set(S.sides(phones.tails().at(-1).tracks))).toEqual(new Set([0]));
  expect(await steers(userId, setId)).toEqual([-1, 1]);
});

test('two presses at once are one after the other: nothing is lost and no song is twice', async () => {
  const { userId, setId } = await ready({}, { softer: 20, livelier: 20 });
  const acks = await Promise.all([S.press(userId, setId, 'softer'), S.press(userId, setId, 'softer'), S.boundary(userId, setId, 1)]);
  expect(acks.every((a) => a.ok)).toBe(true);
  const s = await S.state(userId, setId);
  expect(Math.round((s.lineShift + s.pendingShifts.reduce((a, p) => a + p.delta, 0)) / P.STEER_STEP)).toBe(-2);
  expect(new Set(s.order).size).toBe(12);
  expect(s.order[0]).toBe(0);
});

test('the last song: changed:false and no event; an ended set refuses', async () => {
  const { userId, setId } = await ready();
  for (let i = 1; i < 12; i += 1) await S.boundary(userId, setId, i);
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: false, rev: 0 });
  await S.drain();
  expect(phones.tails()).toEqual([]);
  await engine.end({ userId, payload: { v: 3, setId, reason: 'completed' } });
  expect(await S.press(userId, setId, 'softer')).toEqual({ ok: false, code: 'SET_NOT_PLAYING' });
});

test('a side known to be missing: a press is kept as a row and stores nothing, so the other way is heard at once', async () => {
  const { userId, setId } = await ready({ built: { moodKey: 'calm' } }, { softer: 0, livelier: 20 });
  for (let i = 0; i < 3; i += 1) expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: false, rev: 0 });
  expect((await S.state(userId, setId)).pendingShifts).toEqual([]);
  await S.boundary(userId, setId, 1);
  expect(await S.press(userId, setId, 'livelier')).toMatchObject({ changed: true, rev: 1 });
  await S.drain();
  expect(S.sides(phones.tails()[0].tracks).slice(0, 3)).toEqual([1, 1, 0]);
});

test('a press whose row cannot be written changes nothing: the songs, the shift and the press it replaced are back', async () => {
  const { userId, setId } = await ready();
  await S.press(userId, setId, 'softer');
  const before = await S.state(userId, setId);
  jest.spyOn(momentRepo, 'appendRow').mockRejectedValueOnce(new Error('store down'));
  await expect(S.press(userId, setId, 'livelier')).rejects.toThrow('store down');
  const after = await S.state(userId, setId);
  expect(after.order).toEqual(before.order);
  expect(after.pendingShifts).toEqual(before.pendingShifts);
  expect(await steers(userId, setId)).toEqual([-1]);
});
