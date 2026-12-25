'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-781 (SEC-BP-6, row BE-765): biometric_push has no rate limit. One signed-in user could send packets without bound,
// and each one cost a consent read on the Mongo primary (and, with a rising sampleAt, Redis reads and writes), which
// slows every user. The existing socket gate now stands before the consent read. A strap sends about one reading a
// second and Health Connect far fewer, so a real phone is never refused; a burst above the bucket is dropped before
// anything is read. Through the REAL registered handler on a socket; only the consent store is a counting fake.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
const mockAdmit = jest.fn(async () => true);
jest.mock('../app/services/privacy/healthConsentGate', () => ({
  ...jest.requireActual('../app/services/privacy/healthConsentGate'),
  admitHealthProcessing: (...a) => mockAdmit(...a),
}));

const setBus = require('../app/services/set/setBus');
const { _resetUsers } = require('../app/services/set/rateLimit');
const handler = require('../app/sockets/biometricHandler');
const P = require('../app/services/set/params');
const P_BURST = P.BIOMETRIC_PUSH_SOCKET_RATE.burst;
const P_USER_BURST = P.BIOMETRIC_PUSH_USER_RATE.burst;

let nowMs;
function fakeSocket(userId = 'user-1') {
  const handlers = {};
  return { id: `s-${userId}-${Math.random()}`, data: { user: { _id: userId } }, emit: jest.fn(), on: (e, fn) => { handlers[e] = fn; }, _push: (p) => handlers.biometric_push(p) };
}
const strap = (n) => ({ source: 'ble_strap', raw: { bpm: 70 + (n % 10), sampleAt: new Date(1_900_000_000_000 + n * 1000).toISOString(), settled: true } });

let samples;
let listener;
beforeEach(() => {
  mockAdmit.mockClear();
  mockAdmit.mockResolvedValue(true);
  _resetUsers();
  nowMs = 1_900_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => nowMs);
  samples = [];
  listener = (e) => samples.push(e);
  setBus.on(setBus.EVENTS.HR_SAMPLE, listener);
});
afterEach(() => { setBus.off(setBus.EVENTS.HR_SAMPLE, listener); jest.restoreAllMocks(); });

test('a strap at its own pace (one reading a second, for ten minutes) is never refused: every reading is read and reaches the bus', async () => {
  const s = fakeSocket();
  handler.registerBiometricHandler(s);
  for (let i = 0; i < 600; i += 1) { nowMs += 1000; await s._push(strap(i)); }
  expect(mockAdmit).toHaveBeenCalledTimes(600);
  expect(samples).toHaveLength(600);
});

test('Health Connect (a few readings a minute) and a strap on the same account together are not refused either', async () => {
  const strapSock = fakeSocket();
  const hcSock = fakeSocket();
  handler.registerBiometricHandler(strapSock);
  handler.registerBiometricHandler(hcSock);
  for (let i = 0; i < 120; i += 1) {
    nowMs += 1000;
    await strapSock._push(strap(i));
    if (i % 20 === 0) await hcSock._push({ source: 'health_connect', raw: { bpm: 64, sampleAt: new Date(nowMs).toISOString(), settled: true } });
  }
  expect(mockAdmit).toHaveBeenCalledTimes(120 + 6);
  expect(samples).toHaveLength(120 + 6);
});

test('a burst above the limit causes no more consent reads than the limit allows, and the rest are dropped unread', async () => {
  const s = fakeSocket();
  handler.registerBiometricHandler(s);
  const flood = 5000;
  for (let i = 0; i < flood; i += 1) await s._push(strap(i)); // the same millisecond: no refill
  const reads = mockAdmit.mock.calls.length;
  expect(reads).toBe(P_BURST); // exactly the bucket, no more
  expect(samples).toHaveLength(reads);
  // the bucket refills with time: a pause brings the phone's own pace back
  nowMs += 60_000;
  await s._push(strap(flood));
  expect(mockAdmit).toHaveBeenCalledTimes(reads + 1);
});

test('a caller that owns the clock (the replay harness) hands the gate that clock: hours of readings at a fixed wall clock are not one burst', async () => {
  // Date.now() is pinned by this file; the replay's own clock moves one minute per reading.
  let simNow = nowMs;
  const s = fakeSocket('user-e');
  handler.registerBiometricHandler(s, { now: () => simNow });
  for (let i = 0; i < 288; i += 1) { simNow += 60_000; await s._push(strap(i)); }
  expect(mockAdmit).toHaveBeenCalledTimes(288);
  // and without a clock of its own the same 288 readings at one instant are a burst: the production default is Date.now()
  const t = fakeSocket('user-f');
  handler.registerBiometricHandler(t);
  mockAdmit.mockClear();
  for (let i = 0; i < 288; i += 1) await t._push(strap(i));
  expect(mockAdmit).toHaveBeenCalledTimes(P_BURST);
});

test('the limit is per user across sockets, and one user\'s flood does not refuse another user', async () => {
  const a1 = fakeSocket('user-a');
  const a2 = fakeSocket('user-a');
  const b = fakeSocket('user-b');
  for (const s of [a1, a2, b]) handler.registerBiometricHandler(s);
  for (let i = 0; i < 3000; i += 1) { await a1._push(strap(i)); await a2._push(strap(i)); }
  const readsOfA = mockAdmit.mock.calls.length;
  expect(readsOfA).toBeLessThanOrEqual(P_USER_BURST);
  await b._push(strap(1));
  expect(mockAdmit).toHaveBeenCalledTimes(readsOfA + 1);
  expect(samples[samples.length - 1]).toMatchObject({ userId: 'user-b' });
});

test('the set doors\' bucket is not shared: a biometric flood leaves the same user\'s set_start budget alone', () => {
  const { socketGate } = require('../app/services/set/rateLimit');
  // a flood of pushes on this user first ...
  const s = fakeSocket('user-c');
  handler.registerBiometricHandler(s);
  return (async () => {
    for (let i = 0; i < 3000; i += 1) await s._push(strap(i));
    // ... then the set gate for the same user still has its whole burst
    const gate = socketGate({ socketRate: P.SOCKET_RATE, userRate: P.USER_RATE });
    let taken = 0;
    while (gate.take('user-c') && taken < 1000) taken += 1;
    expect(taken).toBe(P.SOCKET_RATE.burst);
  })();
});

test('a push the consent store refuses is dropped before the bus, as before the gate (the gate moved nothing after it)', async () => {
  const s = fakeSocket('user-d');
  handler.registerBiometricHandler(s);
  mockAdmit.mockResolvedValue(false);
  await s._push(strap(1));
  expect(mockAdmit).toHaveBeenCalledTimes(1);
  expect(samples).toHaveLength(0); // dropped, nothing reached the bus
});
