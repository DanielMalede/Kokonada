'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// S-01…S-07 at the socket door (sockets/handlers.d/set.js, seam SM-2), with a real Mongo and the real engine.
// Every v3 request is acked with { ok, … } or { ok:false, code } from the closed list; a payload without v:3 is
// UNSUPPORTED_VERSION; an exception's text never reaches a payload. set_start answers with the setId and hands
// the pending set to the generation, which reports on the v2 events; set_playback has no ack and answers a
// refusal with wire_error.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const registers = require('../app/sockets/handlers.d/set');
const biometric = require('../app/sockets/biometricHandler');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');

jest.setTimeout(120000);

let stop;
beforeAll(async () => { stop = await startMongo('kokonada_set_socket'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

function connect(userId, { provider = 'spotify', wire = 3, now } = {}) {
  const handlers = new Map();
  const emitted = [];
  const socket = { id: `s-${Math.random()}`, data: { user: { _id: userId }, wire }, on: (e, f) => handlers.set(e, f), emit: (e, p) => emitted.push([e, p]) };
  const deps = Object.freeze({ io: null, resolveProvider: async () => provider, ...(now ? { now } : {}) });
  for (const register of registers) register(socket, deps);
  const call = (event, payload) => new Promise((resolve) => handlers.get(event)(payload, resolve));
  return { socket, handlers, emitted, call };
}

test('the set file registers the six v3 set events', async () => {
  const { userId } = await makeUser();
  const { handlers } = connect(userId);
  for (const ev of ['set_start', 'set_playing', 'set_playback', 'set_boundary', 'steer_set', 'set_end']) expect(handlers.has(ev)).toBe(true);
});

test('set_start acks the setId and starts the generation for that pending set; the whole set runs over the socket', async () => {
  const { userId } = await makeUser();
  const gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
  try {
    const c = connect(userId);
    const ack = await c.call('set_start', { v: 3, reqId: 3, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: 'commuting', lang: 'he' });
    expect(ack).toEqual({ ok: true, setId: expect.any(String) });
    expect(gen).toHaveBeenCalledTimes(1);
    expect(gen).toHaveBeenCalledWith(c.socket, { setId: ack.setId, reqId: 3 });
    const again = await c.call('set_start', { v: 3, reqId: 3, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: 'commuting', lang: 'he' });
    expect(again).toEqual({ ok: true, setId: ack.setId, duplicate: true });
    expect(gen).toHaveBeenCalledTimes(1); // a repeat does not build twice

    const playing = await c.call('set_playing', { v: 3, setId: ack.setId, startedAt: new Date().toISOString() });
    expect(playing).toMatchObject({ ok: true, momentId: ack.setId, offerToken: null });
    expect(await c.call('steer_set', { v: 3, setId: ack.setId, dir: 'softer', reqId: 'r1', msToTrackEnd: 30000 })).toEqual({ ok: true, appliesFrom: 'next', shift: -1, rev: 0, fromIndex: 1, changed: false });
    expect(await c.call('set_boundary', { v: 3, setId: ack.setId, toIndex: 1, cause: 'natural' })).toEqual({ ok: true, appliedShifts: 1 });
    c.handlers.get('set_playback')({ v: 3, setId: ack.setId, state: 'paused', at: new Date().toISOString() });
    await new Promise((r) => setTimeout(r, 20));
    expect((await live.get(engine.keyOf.live(userId, ack.setId))).playback).toBe('paused');
    expect(await c.call('set_end', { v: 3, setId: ack.setId, reason: 'user_stopped' })).toEqual({ ok: true, momentId: ack.setId, fitAsk: expect.any(Boolean) });
    expect((await Moment.findById(ack.setId)).status).toBe('ended');
  } finally {
    gen.mockRestore();
  }
});

test('refusals: version, provider, bad payloads; nothing is built', async () => {
  const { userId } = await makeUser();
  const gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
  try {
    const c = connect(userId, { provider: null });
    expect(await c.call('set_start', { v: 2, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0, y: 0 }] })).toEqual({ ok: false, code: 'UNSUPPORTED_VERSION' });
    expect(await c.call('set_start', { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0, y: 0 }] })).toEqual({ ok: false, code: 'NO_PROVIDER' });
    expect(await c.call('set_start', null)).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
    expect(await c.call('steer_set', { v: 3, setId: 'nope', dir: 'softer', reqId: 'x' })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
    expect(gen).not.toHaveBeenCalled();
    c.handlers.get('set_playback')({ v: 3, setId: 'nope', state: 'paused' });
    await new Promise((r) => setTimeout(r, 20));
    expect(c.emitted).toContainEqual(['wire_error', { v: 3, event: 'set_playback', code: 'BAD_PAYLOAD' }]);
  } finally {
    gen.mockRestore();
  }
});

// BE-860: Spotify's 429 pause holds every search of the app, so no set can be built for anyone.
test('set_start while the shared Spotify pause is on: PROVIDER_DOWN with the wait, and nothing is built; the same reqId starts after it', async () => {
  const spotify = require('../app/services/spotify');
  const { userId } = await makeUser();
  const gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
  const start = (reqId) => ({ v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
  const pause = jest.spyOn(spotify, 'sharedPauseMs').mockReturnValue({ search: 0, discovery: 0 });
  try {
    const c = connect(userId);
    const first = await c.call('set_start', start(51));
    expect(first).toEqual({ ok: true, setId: expect.any(String) });
    pause.mockReturnValue({ search: 89_400, discovery: 89_400 });
    expect(await c.call('set_start', start(52))).toEqual({ ok: false, code: 'PROVIDER_DOWN', retryAfterSec: 90 });
    expect(await c.call('set_start', start(51))).toEqual({ ...first, duplicate: true }); // the set that was taken before it is still answered
    expect(gen).toHaveBeenCalledTimes(1);
    expect(await connect(userId, { provider: 'youtube' }).call('set_start', start(53))).toMatchObject({ ok: true }); // not Spotify's
    pause.mockReturnValue({ search: 0, discovery: 300_000 }); // a stall stops discovery alone: the build may still try
    expect(await c.call('set_start', start(52))).toMatchObject({ ok: true });
  } finally {
    pause.mockRestore();
    gen.mockRestore();
  }
});

// F-17: a refused set_start left no trace on the server. One line, the code alone.
test('a refused set_start is one log line with its code; an accepted one is none', async () => {
  const { userId } = await makeUser();
  const gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const lines = () => warn.mock.calls.map((c) => c.join(' ')).filter((l) => l.startsWith('[set] set_start'));
  const start = (reqId) => ({ v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
  try {
    expect(await connect(userId).call('set_start', start(71))).toMatchObject({ ok: true });
    expect(lines()).toEqual([]);
    expect(await connect(userId, { provider: null }).call('set_start', start(72))).toEqual({ ok: false, code: 'NO_PROVIDER' });
    expect(await connect(userId).call('set_start', null)).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
    expect(lines()).toEqual(['[set] set_start refused: NO_PROVIDER', '[set] set_start refused: BAD_PAYLOAD']);
  } finally {
    warn.mockRestore();
    gen.mockRestore();
  }
});

test('an internal fault answers SERVER_ERROR and never its text; an event without an ack function is dropped', async () => {
  const { userId } = await makeUser();
  const boom = jest.spyOn(engine, 'steer').mockRejectedValue(new Error('secret internal detail'));
  try {
    const c = connect(userId);
    const ack = await c.call('steer_set', { v: 3, setId: '64b000000000000000000001', dir: 'softer', reqId: 'x' });
    expect(ack).toEqual({ ok: false, code: 'SERVER_ERROR' });
    expect(() => c.handlers.get('steer_set')({ v: 3 })).not.toThrow();
  } finally {
    boom.mockRestore();
  }
});

// SEC-379-8: another user's set is not there. Every door answers it exactly as it answers an id that names no set:
// SET_NOT_FOUND, never NOT_OWNER (which would confirm the set exists), and the owner's set is untouched.
test('another user\'s set answers SET_NOT_FOUND at every door, never NOT_OWNER', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
  try {
    const ca = connect(a.userId);
    const cb = connect(b.userId);
    const pend = await ca.call('set_start', { v: 3, reqId: 41, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
    expect(await cb.call('set_playing', { v: 3, setId: pend.setId })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    expect((await ca.call('set_playing', { v: 3, setId: pend.setId })).ok).toBe(true);
    const setId = pend.setId;

    const NF = { ok: false, code: 'SET_NOT_FOUND' };
    expect(await cb.call('steer_set', { v: 3, setId, dir: 'softer', reqId: 'x1', msToTrackEnd: 30000 })).toEqual(NF);
    expect(await cb.call('set_boundary', { v: 3, setId, toIndex: 1, cause: 'natural' })).toEqual(NF);
    expect(await cb.call('set_end', { v: 3, setId, reason: 'user_stopped' })).toEqual(NF);
    cb.handlers.get('set_playback')({ v: 3, setId, state: 'paused', at: new Date().toISOString() });
    await new Promise((r) => setTimeout(r, 20));
    expect(cb.emitted).toContainEqual(['wire_error', { v: 3, event: 'set_playback', code: 'SET_NOT_FOUND' }]);
    expect(JSON.stringify(cb.emitted)).not.toMatch(/NOT_OWNER/);

    const s = await live.get(engine.keyOf.live(a.userId, setId));
    expect(s).toMatchObject({ status: 'playing', trackIndex: 0, playback: 'playing', pendingShifts: [] });
    expect(await ca.call('set_end', { v: 3, setId, reason: 'user_stopped' })).toMatchObject({ ok: true });
  } finally {
    gen.mockRestore();
  }
});

test('set_playing: a pending set older than its window is SET_EXPIRED; an id that names no set is SET_NOT_FOUND', async () => {
  const { userId } = await makeUser();
  const c = connect(userId);
  const old = require('mongoose').Types.ObjectId.createFromTime(Math.floor(Date.now() / 1000) - 3600).toString();
  expect(await c.call('set_playing', { v: 3, setId: old })).toEqual({ ok: false, code: 'SET_EXPIRED' });
  const fresh = new (require('mongoose').Types.ObjectId)().toString();
  expect(await c.call('set_playing', { v: 3, setId: fresh })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
});

// SEC-379-4 (socket.md: RATE_LIMITED is a common refusal). A token bucket per socket and one per user, before any
// work: a flood is refused, a normal pace is not, and the buckets refill with time.
describe('rate limits (SEC-379-4)', () => {
  const P = require('../app/services/set/params');
  const bad = { v: 3, setId: 'nope', dir: 'softer', reqId: 'x' }; // cheap: refused at validation when admitted

  test('a flood on one socket gets RATE_LIMITED after its burst; time refills the bucket', async () => {
    const { userId } = await makeUser();
    let t = 1_000_000;
    const c = connect(userId, { now: () => t });
    const acks = [];
    for (let i = 0; i < P.SOCKET_RATE.burst + 10; i += 1) acks.push(await c.call('steer_set', bad));
    expect(acks.slice(0, P.SOCKET_RATE.burst).every((a) => a.code === 'BAD_PAYLOAD')).toBe(true);
    expect(acks.slice(P.SOCKET_RATE.burst)).toEqual(Array(10).fill({ ok: false, code: 'RATE_LIMITED' }));
    c.handlers.get('set_playback')({ v: 3, setId: 'nope', state: 'paused' });
    await new Promise((r) => setTimeout(r, 20));
    expect(c.emitted).toContainEqual(['wire_error', { v: 3, event: 'set_playback', code: 'RATE_LIMITED' }]);
    t += 10_000;
    expect(await c.call('steer_set', bad)).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  });

  test('many sockets of one user share the user\'s bucket', async () => {
    const { userId } = await makeUser();
    const t = 2_000_000;
    const sockets = Array.from({ length: Math.ceil(P.USER_RATE.burst / P.SOCKET_RATE.burst) + 1 }, () => connect(userId, { now: () => t }));
    const acks = [];
    for (const c of sockets) for (let i = 0; i < P.SOCKET_RATE.burst; i += 1) acks.push(await c.call('steer_set', bad));
    expect(acks.filter((a) => a.code === 'BAD_PAYLOAD')).toHaveLength(P.USER_RATE.burst);
    expect(acks.filter((a) => a.code === 'RATE_LIMITED').length).toBe(acks.length - P.USER_RATE.burst);
    // Another user is not slowed by it.
    const other = await makeUser();
    expect(await connect(other.userId, { now: () => t }).call('steer_set', bad)).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  });
});

describe('one set at a time (SEC-379-4)', () => {
  test('set_start while a set plays is SET_ALREADY_PLAYING; after set_end a new set starts; a newer pending set replaces an older one', async () => {
    const { userId } = await makeUser();
    const gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
    try {
      const c = connect(userId);
      const start = (reqId) => c.call('set_start', { v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
      const first = await start(51);
      const second = await start(52);
      expect(second.ok).toBe(true);
      expect(await c.call('set_playing', { v: 3, setId: first.setId })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
      expect((await c.call('set_playing', { v: 3, setId: second.setId })).ok).toBe(true);
      expect(await start(53)).toEqual({ ok: false, code: 'SET_ALREADY_PLAYING' });
      expect(await start(51)).toEqual({ ok: true, setId: first.setId, duplicate: true }); // a repeat is still its first ack
      expect((await c.call('set_end', { v: 3, setId: second.setId, reason: 'user_stopped' })).ok).toBe(true);
      expect((await start(54)).ok).toBe(true);
    } finally {
      gen.mockRestore();
    }
  });
});
