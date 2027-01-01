'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-807: a set was built while the phone had no connection, so its playlist_ready reached nobody. The phone's repeat of
// the same set_start gets it again: the same set, from the pending set's own record, with no build and nothing asked of
// the provider. Real Mongo, the real door, engine and in-process live store; only the generation is replaced, and counted.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const registers = require('../app/sockets/handlers.d/set');
const biometric = require('../app/sockets/biometricHandler');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');

jest.setTimeout(120000);
let stop;
let gen;
beforeAll(async () => { stop = await startMongo('kokonada_set_ready_again'); });
afterAll(async () => stop());
beforeEach(() => {
  live._resetMemory();
  gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
});
afterEach(() => jest.restoreAllMocks());

function connect(userId) {
  const handlers = new Map();
  const seen = [];
  const socket = { id: `s-${Math.random()}`, data: { user: { _id: userId }, wire: 3 }, on: (e, f) => handlers.set(e, f), emit: (e, p) => seen.push([e, p]) };
  for (const register of registers) register(socket, { io: null, resolveProvider: async () => 'spotify' });
  const call = (event, body) => new Promise((resolve) => { handlers.get(event)(body, (a) => { seen.push(['ack', a]); resolve(a); }); });
  return { seen, call, ready: () => seen.filter(([e]) => e === 'playlist_ready').map(([, p]) => p) };
}
const settle = () => new Promise((r) => setTimeout(r, 20));
const startOf = (reqId) => ({ v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
const TRACKS = [{ id: 't1', uri: 'spotify:track:t1', title: 'A', artist: 'B' }, { id: 't2', uri: 'spotify:track:t2', title: 'C', artist: 'D' }];
const AIMS = { tempoBand: null, cadenceLocked: false, activityDriven: false, confidenceWord: null, shapedByReadings: false, liveSource: null };
const READY = { trigger: 'emotion', mode: 'live', reqId: 1, params: { seed_genres: ['jazz'] }, tracks: TRACKS, familiar: 1, discovery: 1, aims: AIMS, contextUri: 'spotify:playlist:x' };

async function built(reqId, ready = READY) {
  const { userId } = await makeUser();
  const first = connect(userId);
  const { setId } = await first.call('set_start', startOf(reqId));
  await engine.recordBuilt(userId, setId, TRACKS, ready);
  gen.mockClear();
  return { userId, setId };
}

test('the repeat gets the same ready, after its ack, on the socket that asked; nothing is built', async () => {
  const { userId, setId } = await built(21);
  const c = connect(userId);
  expect(await c.call('set_start', startOf(21))).toEqual({ ok: true, setId, duplicate: true });
  await settle();
  expect(c.seen.map(([e]) => e)).toEqual(['ack', 'playlist_ready']);
  expect(c.ready()[0]).toMatchObject({ reqId: 21, setId, tracks: TRACKS, mode: 'live', contextUri: 'spotify:playlist:x', aims: AIMS });
  expect(c.ready()[0].plan).toMatchObject({ v: 1, lang: 'he' });
  expect(c.ready()[0].plan).not.toHaveProperty('consentGrantId');
  expect(gen).not.toHaveBeenCalled();
  expect((await c.call('set_playing', { v: 3, setId })).ok).toBe(true); // it is a set that can be played
});

test.each([
  ['still being built', async () => {}],
  ['playing', async (userId, setId) => { await engine.recordBuilt(userId, setId, TRACKS, READY); expect((await engine.playing({ userId, payload: { v: 3, setId } })).ok).toBe(true); }],
  ['dropped with its provider', async (userId, setId) => { await engine.recordBuilt(userId, setId, TRACKS, READY); await engine.dropPendingSet({ userId, provider: 'spotify' }); }],
])('a set %s is not sent', async (_name, reach) => {
  const { userId } = await makeUser();
  const c = connect(userId);
  const { setId } = await c.call('set_start', startOf(22));
  await reach(userId, setId);
  gen.mockClear();
  expect(await c.call('set_start', startOf(22))).toEqual({ ok: true, setId, duplicate: true });
  await settle();
  expect(c.ready()).toEqual([]);
  expect(gen).not.toHaveBeenCalled();
});

test('another user\'s repeat of the reqId never gets this set', async () => {
  const { setId } = await built(23);
  const other = await makeUser();
  const c = connect(other.userId);
  expect((await c.call('set_start', startOf(23))).setId).not.toBe(setId);
  await settle();
  expect(c.ready()).toEqual([]);
});

test.each([
  ['a reading shaped', { ...AIMS, shapedByReadings: true }],
  ['a confidence word', { ...AIMS, confidenceWord: 'high' }],
])('aims with %s are not held: a withdrawal has nothing to erase there', async (_name, aims) => {
  const { userId, setId } = await built(24, { ...READY, aims });
  expect((await engine.pendingOf(userId, setId)).ready.aims).toBeNull();
  const c = connect(userId);
  await c.call('set_start', startOf(24));
  await settle();
  expect(c.ready()[0].aims).toBeNull();
});
