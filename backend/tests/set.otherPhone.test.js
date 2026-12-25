'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-871 (rehearsal R-2): a set that played on phone one stayed alive when the account moved to phone two, and refused every
// set there (SET_ALREADY_PLAYING) for its length plus 2 h. Real: MongoDB in memory, the Google sign-in and "sign out the other
// phones" routes, phones that sign with their keys, the set socket door, the set engine and its in-process store. A list of
// fake sockets stands in for Socket.IO.

const mockSockets = [];
const mockRoom = (room) => ({ fetchSockets: async () => mockSockets.filter((s) => s.room === room && s.open) });
jest.mock('../app/sockets/index', () => ({ getIo: () => ({ in: mockRoom, local: { in: mockRoom } }) }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { startMongo } = require('./helpers/setTrackHarness');
const { many } = require('./helpers/tailFixtures');
const { newPhone, signedInstallation } = require('./helpers/installationProof');
const registers = require('../app/sockets/handlers.d/set');
const biometric = require('../app/sockets/biometricHandler');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const tailReserve = require('../app/services/set/tailReserve');
const devices = require('../app/services/auth/devices');
const Moment = require('../app/models/Moment');
const MomentTracks = require('../app/models/MomentTracks');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(120000);
const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass, nonceLimiter: pass }));

let stop;
const ended = [];
const onEnded = (e) => { ended.push(e); };
beforeAll(async () => { stop = await startMongo('kokonada_set_other_phone'); setBus.on(setBus.EVENTS.SET_ENDED, onEnded); });
afterAll(async () => { setBus.off(setBus.EVENTS.SET_ENDED, onEnded); await stop(); });
beforeEach(async () => {
  live._resetMemory();
  mockSockets.length = 0;
  ended.length = 0;
  for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({});
  jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
});
afterEach(async () => { await engine._drain(); await tailReserve._drain(); jest.restoreAllMocks(); });

async function signIn(phone) {
  mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'dana', email: 'dana@example.test', email_verified: true, name: 'dana' }) });
  const installation = signedInstallation(phone, { nonce: (await devices.issueNonce()).nonce, account: 'google:dana' });
  const res = await request(app).post('/api/auth/google').send({ idToken: 't', installation });
  expect(res.status).toBe(200);
  return res.body;
}
/** The phone's socket, as sockets/index.js leaves it after the handshake on this session's token. */
function connect(session) {
  const { userId, ep, did } = jwt.decode(session.token);
  const handlers = new Map();
  const socket = {
    id: `s-${Math.random()}`, room: `user:${userId}`, open: true, got: [], data: { user: { _id: userId }, wire: 3, ep, did },
    on: (e, f) => handlers.set(e, f), emit(e, p) { this.got.push([e, p]); }, disconnect() { this.open = false; },
  };
  mockSockets.push(socket);
  for (const register of registers) register(socket, Object.freeze({ io: null, resolveProvider: async () => 'spotify' }));
  return { userId, socket, call: (event, payload) => new Promise((resolve) => { handlers.get(event)(payload, resolve); }) };
}
let req = 0;
const startOf = () => ({ v: 3, reqId: (req += 1), from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.35, y: 0.25 }], contextKey: null, lang: 'he' });
const play = (c, setId) => c.call('set_playing', { v: 3, setId, startedAt: new Date().toISOString() });
async function pending(c) {
  const s = await c.call('set_start', startOf());
  expect(s).toMatchObject({ ok: true });
  const tracks = many('b', 6);
  await engine.recordBuilt(c.userId, s.setId, tracks.map(({ id, uri, title, artist, art }) => ({ id, uri, title, artist, art })), { trigger: 'emotion', mode: 'live', familiar: 0, discovery: 6, aims: null },
    { mode: 'level', moodKey: 'focus', activity: null, hasTaste: false, allowGenres: [], excludeGenres: [], sources: tracks });
  return s.setId;
}
async function playing(c) {
  const setId = await pending(c);
  expect(await play(c, setId)).toMatchObject({ ok: true });
  return setId;
}
const isLive = async (userId, setId) => (await live.get(engine.keyOf.live(userId, setId))) !== null;
const statusOf = async (setId) => (await Moment.findById(setId).lean()).status;

it('a sign-in on phone two ends the set of phone one: the moment keeps the songs heard, phone one is told once, phone two can play', async () => {
  const one = connect(await signIn(newPhone()));
  const setId = await playing(one);
  expect(await one.call('set_boundary', { v: 3, setId, toIndex: 1, cause: 'natural' })).toMatchObject({ ok: true });

  const two = connect(await signIn(newPhone()));
  const m = await Moment.findById(setId).lean();
  expect([m.status, m.endedAt instanceof Date]).toEqual(['ended', true]);
  expect((await MomentTracks.findOne({ momentId: setId }).lean()).tracks).toHaveLength(2);
  expect(ended).toEqual([{ userId: one.userId, setId, reason: 'other_phone' }]);
  expect(one.socket.got.filter(([e]) => e === 'set_ended' || e === 'auth_revoked')).toEqual([
    ['set_ended', { v: 3, setId, reason: 'other_phone' }],
    ['auth_revoked', { v: 3, reason: 'other_phone' }],
  ]);
  expect(one.socket.open).toBe(false);
  await playing(two);
});

it('a sign-in again on the phone that plays leaves its set playing', async () => {
  const phone = newPhone();
  const one = connect(await signIn(phone));
  const setId = await playing(one);
  await signIn(phone);
  expect([await isLive(one.userId, setId), await statusOf(setId), ended]).toEqual([true, 'playing', []]);
});

it('two servers that end it at the same time end it once and tell the phone once', async () => {
  const { endOtherPhoneSet } = require('../app/services/set/otherPhoneSet');
  const one = connect(await signIn(newPhone()));
  const setId = await playing(one);
  const end = () => endOtherPhoneSet({ userId: one.userId, did: 'phone-two' });
  await Promise.all([end(), end(), end()]);
  expect(ended).toHaveLength(1);
  expect(one.socket.got.filter(([e]) => e === 'set_ended')).toHaveLength(1);
  expect(await isLive(one.userId, setId)).toBe(false);
});

describe('an end that does not work never stops the sign-in, and phone two is not stuck', () => {
  it.each([
    ['it fails', () => Promise.reject(new Error('mongo is away'))],
    ['it never answers', () => new Promise(() => {})],
  ])('%s', async (name, broken) => {
    const one = connect(await signIn(newPhone()));
    const setId = await playing(one);
    const ledger = jest.spyOn(require('../app/services/learning/ledger'), 'writeSetEnd').mockImplementation(broken);
    const two = connect(await signIn(newPhone())); // 200, asserted in signIn
    expect(await isLive(one.userId, setId)).toBe(true);
    ledger.mockRestore();
    if (name === 'it never answers') return; // the claim of the first try is held (IDEM_CLAIM_TTL_S)
    const s = await two.call('set_start', startOf());
    expect(s).toMatchObject({ ok: true });
    expect(await statusOf(setId)).toBe('ended');
    expect(ended).toEqual([{ userId: one.userId, setId, reason: 'other_phone' }]);
  });
});

it('a set of phone one that goes live after the move is ended by phone two\'s set_playing', async () => {
  const one = connect(await signIn(newPhone()));
  const two = connect(await signIn(newPhone()));
  const mine = await pending(two);
  // Phone one's set_playing was still in flight on a server that had not closed its socket yet.
  const late = new mongoose.Types.ObjectId().toString();
  await live.set(engine.keyOf.cur(one.userId), { pending: mine, live: late }, 3600);
  await live.set(engine.keyOf.live(one.userId, late), { userId: one.userId, status: 'playing', trackIndex: 0, lineShift: 0, pendingShifts: [], setLenMin: 30, did: one.socket.data.did }, 3600);
  expect(await play(two, mine)).toMatchObject({ ok: true });
  expect([await isLive(one.userId, late), await isLive(one.userId, mine)]).toEqual([false, true]);
});

it('the phone that was replaced cannot end the set of the phone that is active now, nor can a phone end its own this way', async () => {
  const one = connect(await signIn(newPhone()));
  const two = connect(await signIn(newPhone()));
  const setId = await playing(two);
  expect(await one.call('set_start', startOf())).toEqual({ ok: false, code: 'SET_ALREADY_PLAYING' });
  expect(await two.call('set_start', startOf())).toEqual({ ok: false, code: 'SET_ALREADY_PLAYING' });
  expect(await isLive(two.userId, setId)).toBe(true);
});

describe('H-42, "sign out the other phones"', () => {
  async function asked() {
    const phone = newPhone();
    const session = await signIn(phone);
    const { userId, did } = jwt.decode(session.token);
    const send = async () => request(app).post('/api/auth/sessions/revoke-others').set({ Authorization: `Bearer ${session.token}` })
      .send({ reason: 'user', installation: signedInstallation(phone, { nonce: (await devices.issueNonce()).nonce, purpose: 'sign_out_others', account: `user:${userId}` }) });
    return { session, userId, did, send };
  }

  it('ends a set another phone still plays, and tells it', async () => {
    const a = await asked();
    const other = connect(a.session);
    other.socket.data.did = 'phone-before';
    const setId = await playing(other);
    expect((await a.send()).status).toBe(200);
    expect([await statusOf(setId), await isLive(a.userId, setId)]).toEqual(['ended', false]);
    expect(other.socket.got.filter(([e]) => e === 'set_ended')).toEqual([['set_ended', { v: 3, setId, reason: 'other_phone' }]]);
  });

  // BE-909: the live state keeps an unknown phone as null, and one from before the field has none; the two are the same.
  it.each([null, undefined])('leaves a set whose phone is not known (did: %s) playing at a sign-in\'s check; only a move of the account ends it', async (did) => {
    const { endOtherPhoneSet } = require('../app/services/set/otherPhoneSet');
    const c = connect((await asked()).session);
    c.socket.data.did = undefined;
    const setId = await playing(c);
    const key = engine.keyOf.live(c.userId, setId);
    expect((await live.get(key)).did).toBeNull();
    await live.update(key, (s) => ({ ...s, did }), 3600);
    expect(await endOtherPhoneSet({ userId: c.userId, did: 'phone-two' })).toEqual({ ended: false });
    expect(await isLive(c.userId, setId)).toBe(true);
    expect(await endOtherPhoneSet({ userId: c.userId, did: 'phone-two', unknown: true })).toEqual({ ended: true });
  });

  it('leaves the set of the phone that asked playing', async () => {
    const a = await asked();
    const mine = connect(a.session);
    const setId = await playing(mine);
    expect((await a.send()).status).toBe(200);
    expect([await statusOf(setId), await isLive(a.userId, setId), ended]).toEqual(['playing', true, []]);
  });
});
