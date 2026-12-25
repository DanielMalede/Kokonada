'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-417: a health withdrawal takes the heart-rate part out of the songs too, and every end deletes the pool with its set.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const tailPlaylist = require('../app/services/set/tailPlaylist');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
let phones;
beforeAll(async () => { stop = await startMongo('kokonada_tail_erasure'); });
afterAll(async () => stop());
beforeEach(() => { live._resetMemory(); phones = S.phones(); });
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); });

const grant = (userId) => ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
const accept = (userId, setId, d, offerId) => engine.applyHrShift({ userId, setId, d, src: 'hr', offerId, appliesFrom: 'next' });
async function withGrant(opts = { contextUri: 'spotify:playlist:x' }) {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await S.playing(userId, opts);
  await S.reserve(userId, setId, { softer: 20, livelier: 20 });
  return { userId, setId };
}

test('an accepted offer changes the songs; nothing on the wire or in the state of the songs says why', async () => {
  const { userId, setId } = await withGrant();
  expect(await accept(userId, setId, -1, 'o1')).toMatchObject({ ok: true, changed: true });
  await S.drain();
  expect(S.sides(phones.tails()[0].tracks).slice(0, 3)).toEqual([-1, -1, 0]);
  expect(JSON.stringify(phones.sent)).not.toMatch(/"hr"|offer|heart|src/);
});

test('past the sides held, an accepted offer is refused with the code the offer engine knows', async () => {
  const { userId, setId } = await withGrant();
  await accept(userId, setId, -1, 'o1');
  await S.press(userId, setId, 'softer');
  expect(await accept(userId, setId, -1, 'o2')).toEqual({ ok: false, code: 'STEER_LIMIT' });
});

test('a withdrawal gives back the tail of the person\'s own presses alone; songs heard stay', async () => {
  const { userId, setId } = await withGrant();
  await accept(userId, setId, -1, 'o1');
  await S.boundary(userId, setId, 1);
  const heard = (await S.state(userId, setId)).order.slice(0, 2);
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });
  await S.drain();
  const s = await S.state(userId, setId);
  expect(s.order.slice(0, 2)).toEqual(heard);
  expect(new Set(S.sides(phones.tails().at(-1).tracks))).toEqual(new Set([0]));
  expect(phones.tails().at(-1)).toMatchObject({ rev: 2, fromIndex: 2 });
  expect(JSON.stringify([s, await S.pool(userId, setId)])).not.toMatch(/"hr"|"o1"/);
});

test('the person\'s own press survives the withdrawal of an offer that went the same way', async () => {
  const { userId, setId } = await withGrant();
  await S.press(userId, setId, 'softer');
  await accept(userId, setId, -1, 'o1');
  await S.drain();
  expect(new Set(S.sides(phones.tails().at(-1).tracks))).toEqual(new Set([-1]));
  await engine.eraseHrShifts({ userId });
  await S.drain();
  expect(S.sides(phones.tails().at(-1).tracks).slice(0, 6)).toEqual([-1, -1, 0, -1, -1, 0]);
});

test('no playlist rewrite follows an accepted offer, a withdrawal, or a press after either (RULING-2 item 2)', async () => {
  const { userId, setId } = await withGrant();
  const schedule = jest.spyOn(tailPlaylist, 'schedule').mockResolvedValue();
  expect((await S.state(userId, setId)).hasContext).toBe(true);
  await accept(userId, setId, -1, 'o1');
  await engine.eraseHrShifts({ userId });
  expect(schedule).not.toHaveBeenCalled();
  expect((await S.state(userId, setId)).playlistFrozen).toBe(true); // so the writer drops a later press's rewrite (BE-877)
});

test('without its pool a withdrawal restores the built songs not yet played, and tells the phones their ids (BE-870)', async () => {
  const { userId, setId } = await withGrant();
  await accept(userId, setId, -1, 'o1');
  await S.drain();
  const told = phones.tails().length;
  await live.del(engine.keyOf.livePool(userId, setId));
  await engine.eraseHrShifts({ userId });
  await S.drain();
  expect((await S.state(userId, setId)).order).toEqual([...Array(12).keys()]);
  expect(phones.tails()).toHaveLength(told + 1);
  expect(phones.tails().at(-1).tracks.map((t) => t.title)).toEqual(Array(11).fill(null)); // no title is held any more
});

describe('no pool outlives its set', () => {
  const pools = async (userId) => [...await live.keys(`set:pending:${userId}:`), ...await live.keys(`set:live:${userId}:`)];
  const after = { v: 3 };
  test.each([
    ['the phone ends it', (u, id) => engine.end({ userId: u, payload: { ...after, setId: id, reason: 'completed' } })],
    ['the server ends it', (u, id) => engine.serverEnd({ userId: u, setId: id, reason: 'other_phone' })],
    ['its moment is deleted', (u, id) => engine.stopForDeletion({ userId: u, setId: id })],
    ['its provider is disconnected', (u) => engine.endUserSets({ userId: u, reason: 'session_revoked', provider: 'spotify' })],
    ['the account is deleted', (u) => engine.eraseUser({ userId: u })],
  ])('a playing set: %s', async (_name, stopIt) => {
    const { userId } = await makeUser();
    const setId = await S.playing(userId);
    expect(await pools(userId)).toHaveLength(2); // the set and its pool, moved from the pending keys
    await stopIt(userId, setId);
    expect(await pools(userId)).toEqual([]);
  });
  test.each([
    ['a newer set_start', (u) => S.start(u), 2],
    ['its provider is disconnected', (u) => engine.dropPendingSet({ userId: u, provider: 'spotify' }), 0],
    ['its moment is deleted', (u, id) => engine.stopForDeletion({ userId: u, setId: id }), 0],
    ['the account is deleted', (u) => engine.eraseUser({ userId: u }), 0],
  ])('a pending set: %s', async (_name, act, left) => {
    const { userId } = await makeUser();
    const setId = await S.start(userId);
    await act(userId, setId);
    const keys = await pools(userId);
    expect(keys).toHaveLength(left);
    expect(keys.some((k) => k.includes(setId))).toBe(false);
  });
  test('a build that ends after its pending set is gone leaves no pool', async () => {
    const { userId } = await makeUser();
    const setId = await S.start(userId);
    await engine.eraseUser({ userId });
    await engine.recordBuilt(userId, setId, [{ id: 'x', uri: 'spotify:track:x' }], null, {});
    expect(await pools(userId)).toEqual([]);
  });
});
