'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-211: the process that took a set_start died while it built the set. The phone sends the same set_start to the next
// process, which used to answer "duplicate" and build nothing, so no set ever came. The dead process is the set engine's
// own `start` with no socket door behind it: the pending set and the stored ack are there, the build is not.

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
beforeAll(async () => { stop = await startMongo('kokonada_set_start_restart'); });
afterAll(async () => stop());
beforeEach(() => {
  live._resetMemory();
  gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
});
afterEach(() => jest.restoreAllMocks());

function connect(userId) {
  const handlers = new Map();
  const socket = { id: `s-${Math.random()}`, data: { user: { _id: userId }, wire: 3 }, on: (e, f) => handlers.set(e, f), emit: () => {} };
  for (const register of registers) register(socket, { io: null, resolveProvider: async () => 'spotify' });
  return { socket, call: (event, body) => new Promise((resolve) => { handlers.get(event)(body, resolve); }) };
}
const startOf = (reqId) => ({ v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
async function takenByADeadProcess(userId, reqId) {
  const res = await engine.start({ userId, payload: startOf(reqId), deps: { resolveProvider: async () => 'spotify' } });
  expect(res.ok).toBe(true);
  return res.setId;
}

test('a repeated set_start after a restart builds the pending set, once', async () => {
  const { userId } = await makeUser();
  const setId = await takenByADeadProcess(userId, 7);
  const c = connect(userId);
  expect(await c.call('set_start', startOf(7))).toEqual({ ok: true, setId, duplicate: true });
  expect(gen).toHaveBeenCalledTimes(1);
  expect(gen).toHaveBeenCalledWith(c.socket, { setId, reqId: 7 });
  expect(await c.call('set_start', startOf(7))).toEqual({ ok: true, setId, duplicate: true });
  expect(gen).toHaveBeenCalledTimes(1);
});

// SEC-BP-15: a set_start that threw after its set was taken left the process sure that it was building it.
test.each([
  ['engine.start', 'start'],
  ['the read of the pending set', 'pendingOf'],
])('%s throws once after the set was taken: the repeat builds it, once', async (_name, method) => {
  const { userId } = await makeUser();
  if (method === 'pendingOf') await takenByADeadProcess(userId, 9);
  const real = engine[method];
  jest.spyOn(engine, method).mockImplementationOnce(async (...args) => { await real(...args); throw new Error('the store went away'); });
  const c = connect(userId);
  expect((await c.call('set_start', startOf(9))).ok).toBe(false);
  expect(gen).not.toHaveBeenCalled();
  const again = await c.call('set_start', startOf(9));
  expect(again).toMatchObject({ ok: true, duplicate: true });
  expect(gen).toHaveBeenCalledTimes(1);
  expect(gen).toHaveBeenCalledWith(c.socket, { setId: again.setId, reqId: 9 });
  expect((await c.call('set_start', startOf(9))).ok).toBe(true);
  expect(gen).toHaveBeenCalledTimes(1);
});

test('a repeat that throws while the first is being built does not make a second build', async () => {
  const { userId } = await makeUser();
  const c = connect(userId);
  expect((await c.call('set_start', startOf(10))).ok).toBe(true);
  jest.spyOn(engine, 'start').mockRejectedValueOnce(new Error('the store went away'));
  expect((await c.call('set_start', startOf(10))).ok).toBe(false);
  expect((await c.call('set_start', startOf(10))).ok).toBe(true);
  expect(gen).toHaveBeenCalledTimes(1);
});

test.each([
  ['already built', async (userId, setId) => { await engine.recordBuilt(userId, setId, [{ id: 't1' }]); }],
  ['already playing', async (userId, setId) => { expect((await engine.playing({ userId, payload: { v: 3, setId } })).ok).toBe(true); }],
])('a set %s is not built again', async (_name, reach) => {
  const { userId } = await makeUser();
  const setId = await takenByADeadProcess(userId, 8);
  await reach(userId, setId);
  expect(await connect(userId).call('set_start', startOf(8))).toEqual({ ok: true, setId, duplicate: true });
  expect(gen).not.toHaveBeenCalled();
});
