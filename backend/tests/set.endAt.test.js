'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-808 (MB-707): an end that reaches the server late says when it happened (S-07 `at`). The server takes that time
// only between the set's start (or its last boundary) and its own clock; anything else is as if it were not there.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_set_end_at'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const MIN = 60000;
const ago = (min) => new Date(Date.now() - min * MIN);

/** A set that started an hour ago. */
async function playingSet() {
  const { userId } = await makeUser();
  const s = await engine.start({
    userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' },
    deps: { resolveProvider: async () => 'spotify' },
  });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await Moment.collection.updateOne({ _id: new mongoose.Types.ObjectId(s.setId) }, { $set: { createdAt: ago(60) } });
  return { userId, setId: s.setId };
}
const endOf = async ({ userId, setId }, at) => {
  const before = Date.now();
  const ack = await engine.end({ userId, payload: { v: 3, setId, reason: 'pause_timeout', at } });
  expect(ack).toMatchObject({ ok: true, momentId: setId });
  const endedAt = (await Moment.findById(setId)).endedAt.getTime();
  return { endedAt, own: endedAt >= before && endedAt <= Date.now() };
};

test('a late end is recorded at the time it happened', async () => {
  const set = await playingSet();
  const at = ago(20);
  expect((await endOf(set, at.toISOString())).endedAt).toBe(at.getTime());
});

test('also when the live state has expired and the set is ended from its Moment', async () => {
  const set = await playingSet();
  await live.del(engine.keyOf.live(set.userId, set.setId));
  const at = ago(20);
  expect((await endOf(set, at.toISOString())).endedAt).toBe(at.getTime());
});

// BE-809: a set that nobody ended in time (its live state is gone) and no usable time: it ended when its length ran out.
test.each([['absent', undefined], ['after this clock', '2999-01-01T00:00:00.000Z']])('an expired set whose end has a time that is %s ended when its length ran out', async (_name, at) => {
  const set = await playingSet();
  await live.del(engine.keyOf.live(set.userId, set.setId));
  const createdAt = ago(600);
  await Moment.collection.updateOne({ _id: new mongoose.Types.ObjectId(set.setId) }, { $set: { createdAt } });
  const { setLenMin } = (await Moment.findById(set.setId)).plan;
  expect((await endOf(set, at)).endedAt).toBe(createdAt.getTime() + setLenMin * MIN);
});

test('an expired set that could still have been playing ended now, never in the future', async () => {
  const set = await playingSet();
  await live.del(engine.keyOf.live(set.userId, set.setId));
  await Moment.collection.updateOne({ _id: new mongoose.Types.ObjectId(set.setId) }, { $set: { createdAt: ago(1) } });
  expect((await endOf(set)).own).toBe(true);
});

test.each([
  ['absent', () => undefined],
  ['before the set started', () => ago(61).toISOString()],
  ['after the server\'s own clock', () => new Date(Date.now() + 5 * MIN).toISOString()],
  ['not a time', () => 'yesterday'],
  ['a date with no time', () => ago(20).toISOString().slice(0, 10)],
  ['a number', () => ago(20).getTime()],
  ['an object', () => ({ $gt: '' })],
])('a time that is %s is not taken: the end is now', async (_name, at) => {
  expect((await endOf(await playingSet(), at())).own).toBe(true);
});

test('a time before the last boundary is not taken; one after it is', async () => {
  const early = await playingSet();
  expect((await engine.boundary({ userId: early.userId, payload: { v: 3, setId: early.setId, toIndex: 1, cause: 'natural' } })).ok).toBe(true);
  expect((await endOf(early, ago(20).toISOString())).own).toBe(true);

  const late = await playingSet();
  await engine.boundary({ userId: late.userId, payload: { v: 3, setId: late.setId, toIndex: 1, cause: 'natural' } });
  const at = new Date();
  await new Promise((r) => { setTimeout(r, 20); });
  expect((await endOf(late, at.toISOString())).endedAt).toBe(at.getTime());
});

test('a repeat with another time keeps the first end', async () => {
  const set = await playingSet();
  const at = ago(20);
  await endOf(set, at.toISOString());
  const again = await engine.end({ userId: set.userId, payload: { v: 3, setId: set.setId, reason: 'pause_timeout', at: ago(5).toISOString() } });
  expect(again).toMatchObject({ ok: true, duplicate: true });
  expect((await Moment.findById(set.setId)).endedAt.getTime()).toBe(at.getTime());
});
