'use strict';

// BE-016 (DEC-111, DEC-118) R-A — a generation that is already running when consent is withdrawn, on
// REAL MongoDB. The withdrawal erases the session health data before it answers, but a generation's
// writes are fire-and-forget: a session, a serve batch or a buffer can land AFTER the erasure ran. So
// once all of a health-shaped run's writes have settled, consent is read again (from the primary) and,
// when it is not current or cannot be read, exactly that run's writes are undone — never the user's
// history.
//
// The writes are HELD, deterministically, until the withdrawal has run (the HX-1 held-write fixture),
// then released into the REAL model, the REAL serve ledger and the REAL buffer repository.
//
// Real: the consent router behind the real auth, the real withdrawConsent and its erasure, the
// biometric socket handler, PlaylistSession / ServeEvent / ConsentRecord / MedicalProfile, serveLedger,
// shadowBufferRepo, candidatePool. Faked: Redis (a small STATEFUL store), the socket.io server, and the
// generation's outside dependencies (the LLM, Spotify, the selection engine), as in the HX-1 suites.

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

jest.mock('../app/config/redis', () => {
  const strings = new Map();
  const zsets = new Map();
  const glob = (pattern) => new RegExp(`^${pattern.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  const keys = () => [...strings.keys(), ...zsets.keys()];
  const fake = {
    strings, zsets, keys,
    dels: [],
    async get(k) { return strings.has(k) ? strings.get(k) : null; },
    async set(k, v) { strings.set(k, v); return 'OK'; },
    async exists(k) { return strings.has(k) || zsets.has(k) ? 1 : 0; },
    async expire() { return 1; },
    async del(...ks) { fake.dels.push(...ks.flat()); return ks.flat().reduce((n, k) => n + ((strings.delete(k) | zsets.delete(k)) ? 1 : 0), 0); },
    async scan(_c, _m, pattern) { const re = glob(pattern); return ['0', keys().filter((k) => re.test(k))]; },
    async zadd(k, ...rest) { if (!zsets.has(k)) zsets.set(k, new Map()); for (let i = 0; i < rest.length; i += 2) zsets.get(k).set(rest[i + 1], Number(rest[i])); return rest.length / 2; }, // real ZADD: score and member pairs (BE-899 writes one per key)
    async renamenx(from, to) { if (zsets.has(to)) return 0; zsets.set(to, zsets.get(from)); zsets.delete(from); return 1; }, // BE-910
    async zremrangebyscore(k, _min, max) {
      const z = zsets.get(k); if (!z) return 0;
      let n = 0; for (const [m, s] of z) if (s <= Number(max)) { z.delete(m); n += 1; }
      return n;
    },
    async zrangebyscore(k, min) { const z = zsets.get(k); return z ? [...z].filter(([, s]) => s >= Number(min)).map(([m]) => m) : []; },
  };
  return { getRedis: () => fake, connectRedis: jest.fn(), createConnection: jest.fn(), __fake: fake };
});

// The live socket server: sockets register themselves; the user room lists them.
const mockLive = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    in: (room) => ({ fetchSockets: async () => mockLive.filter((s) => `user:${s.data.user._id}` === room).map((s) => ({ id: s.id })) }),
    to: () => ({ emit: () => {} }),
  }),
}));

jest.mock('../app/models/MusicProfile', () => ({
  findOne: jest.fn(() => {
    const profile = {
      topGenres: ['pop'], genreSet: ['pop'], knownArtistIds: ['artist-a'],
      library: [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', provider: 'spotify', genres: ['pop'], artist: 'Artist A' }],
    };
    const q = Promise.resolve(profile);
    q.lean = () => Promise.resolve(profile);
    return q;
  }),
}));
jest.mock('../app/services/spotify', () => ({
  getValidToken: jest.fn(async () => 'spotify-access-token'),
  fetchVibeDiscovery: jest.fn(async () => []),
  getArtistsGenres: jest.fn(async () => ({})),
  artistGenresAvailable: jest.fn(() => true), artistTagsAvailable: jest.fn(() => true), discoveryPaused: jest.fn(() => false),
  markDiscoveryUnavailable: jest.fn(),
}));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn() }));
jest.mock('../app/services/geminiEngine', () => ({
  buildEmotionPlaylist: jest.fn(async () => ({ params: { target_bpm: 96, target_energy: 0.4, target_valence: 0.55, seed_genres: ['ambient'] }, tracks: [] })),
}));
jest.mock('../app/services/playlistMixer', () => ({ personalizeWhitelist: jest.fn((t) => t) }));
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({})) }));
jest.mock('../app/services/generation/orchestrator', () => ({
  generateV2: jest.fn(async () => ({
    familiar: [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1', artist: 'Artist A' }],
    discovery: [],
    merged: [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1', artist: 'Artist A' }],
    targets: { bpmCenter: 100 },
  })),
  buildTargets: jest.fn(async () => ({ bpmCenter: 100 })),
}));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn(async () => null) }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn(async () => []) }));
jest.mock('../app/services/discovery/discoveryFetch', () => ({ vectorDiscoveryFetch: jest.fn(async () => []) }));
jest.mock('../app/services/discovery/captionService', () => ({ captionDiscovery: jest.fn(async () => new Map()) }));
jest.mock('../app/agents/runtime/physiology/liveStateAdapter', () => ({ onlineUpdate: jest.fn(async () => ({ regimeChanged: false })) }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/services/crossPlatform', () => ({
  ...jest.requireActual('../app/services/crossPlatform'),
  translateToSpotify: jest.fn(async (tracks) => ({ tracks, translated: 0, missed: 0 })),
}));
jest.mock('../app/services/spotifySessionPlaylist', () => ({
  writeSessionPlaylist: jest.fn(async () => { throw new Error('no Spotify in tests'); }),
}));

const express = require('express');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const BiometricLog = require('../app/models/BiometricLog');
const ConsentRecord = require('../app/models/ConsentRecord');
const MedicalProfile = require('../app/models/MedicalProfile');
const PlaylistSession = require('../app/models/PlaylistSession');
const ServeEvent = require('../app/models/ServeEvent');
const { __fake: redis } = require('../app/config/redis');
const { signToken } = require('../app/utils/jwt');
const { recordConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const {
  registerBiometricHandler, _resetDebounceState, _debounceMap, _settleLiveWrites,
} = require('../app/sockets/biometricHandler');
const shadowBufferRepo = require('../app/repositories/shadowBufferRepo');
const serveLedger = require('../app/services/ledger/serveLedger');
const candidatePool = require('../app/services/selection/candidatePool');
const { undoRunWrites } = require('../app/services/privacy/sessionHealthErasure');
const consentRouter = require('../app/routes/consent');

jest.setTimeout(120000);

const app = express();
app.use(express.json());
app.use('/api/consent', consentRouter);

const DAY = 24 * 3600_000;

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_session_health_race_it' });
});
afterAll(async () => {
  // BE-842: a reading pushed above starts a fire-and-forget live write (biometricHandler); let it finish before the database goes,
  // or it logs "Cannot log after tests are done" ten seconds later in whatever file runs then (the same cure as sim.replay, BE-813).
  await _settleLiveWrites();
  await mongoose.disconnect();
  await mem.stop();
});

let logged;
beforeEach(async () => {
  mockLive.length = 0;
  redis.strings.clear();
  redis.zsets.clear();
  redis.dels.length = 0;
  await Promise.all([User, BiometricLog, ConsentRecord, MedicalProfile, PlaylistSession, ServeEvent].map((M) => M.deleteMany({})));
  logged = [];
  for (const level of ['log', 'info', 'warn', 'error']) {
    jest.spyOn(console, level).mockImplementation((...args) => { logged.push({ level, line: args.map(String).join(' ') }); });
  }
});
afterEach(() => {
  jest.restoreAllMocks();
  _resetDebounceState();
});

const stripLines = () => logged.filter((l) => l.line.includes('compensating-strip')).map((l) => l.line);

async function until(check, label, timeoutMs = 5000) {
  const start = Date.now();
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

// One held write: the next call of `target` waits for release(), then runs the REAL method.
function hold(obj, method) {
  const real = obj[method].bind(obj);
  const gate = { holding: false, landed: false, release: null };
  let armed = true;
  jest.spyOn(obj, method).mockImplementation(async (...args) => {
    if (!armed) return real(...args);
    armed = false;
    await new Promise((resolve) => { gate.release = resolve; gate.holding = true; });
    try { return await real(...args); } finally { gate.landed = true; }
  });
  return gate;
}

async function consentingListener(tag) {
  const user = new User({ ssoProvider: 'google', ssoId: `sso-${tag}`, email: `${tag}@example.com` });
  user.setToken('spotifyToken', { accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 3600_000 });
  await user.save();
  await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  return user;
}

function appSocket(user) {
  const handlers = {};
  const socket = {
    id: `sock-${user._id}`,
    data: { user: { _id: user._id } },
    emit: jest.fn(),
    on: (event, fn) => { handlers[event] = fn; },
    _trigger: (event, payload) => handlers[event]?.(payload),
  };
  registerBiometricHandler(socket);
  mockLive.push(socket);
  return socket;
}
const ready = (socket) => socket.emit.mock.calls.some(([e]) => e === 'playlist_ready');

async function withdraw(user) {
  const res = await request(app)
    .post('/api/consent/withdraw')
    .set('Authorization', `Bearer ${signToken({ userId: String(user._id) })}`)
    .send({ purpose: HEALTH_CONSENT_PURPOSE });
  expect(res.status).toBe(200);
  expect(res.body.granted).toBe(false);
}

const sessionsOf = (user) => PlaylistSession.collection.find({ userId: user._id }).sort({ createdAt: 1 }).toArray();
const servesOf = (user) => ServeEvent.collection.find({ userId: user._id }).toArray();

// DEC-208 / R-04 (2026-12-17): heart rate never shapes a set, a reading never serves the warm
// buffer, and the stored health profile is never read by a generation. No run is health-shaped
// any more, so the race this suite pinned (a health-shaped write landing after the withdrawal and
// being undone) has nothing left to undo. Each pin below now asserts the new contract on the same
// real models: a heart request writes nothing at all, and a mood run that straddles a withdrawal
// keeps what it wrote from the listener's own choices, never reads consent a second time and
// never writes a compensating line. The undo's own key contract stays pinned at the end.

const HELD_MS = 300;
const settle = (ms = HELD_MS) => new Promise((r) => setTimeout(r, ms));

// A heart request: DEC-208 removed its door, so the handler has no listener for it.
async function sendHeartRequest(user) {
  const socket = appSocket(user);
  await socket._trigger('request_heart_playlist', { mode: 'live', reqId: 1, heartRate: 131 });
  return socket;
}

// A reading the watch pushes: accepted under the grant, and it shapes nothing (DEC-208). Its own
// lane (the BiometricLog write and that write's consent re-check) is let settle before returning,
// so a consent read seen afterwards can only come from the run under test.
async function pushReading(socket) {
  await socket._trigger('biometric_push', {
    source: 'garmin', raw: { heartRate: 131, activityType: 0, startTimeLocal: new Date(Date.now() - 60_000).toISOString() },
  });
  await until(async () => (await BiometricLog.countDocuments({ userId: socket.data.user._id })) > 0, 'the persisted reading');
  await settle();
}

function startMoodRun(socket, reqId, activity) {
  socket._trigger('emotion_update', { taps: [{ x: 0.3, y: 0.4 }], textPrompt: '', ...(activity ? { activity } : {}), mode: 'live' });
  socket._trigger('request_playlist', { mode: 'live', reqId });
}

// The mood run's own targets, from the engine's answer to the listener's choices.
const CHOICE_TARGETS = { targetBpm: 96, targetEnergy: 0.4, targetValence: 0.55 };

describe('R1–R3 — a heart request writes nothing a withdrawal would have to undo (DEC-208)', () => {
  it('R1: no session write is started, so none can land after the withdrawal', async () => {
    const user = await consentingListener('r1');
    const gate = hold(PlaylistSession, 'create');
    const socket = await sendHeartRequest(user);
    await settle();
    expect(gate.holding).toBe(false);
    expect(socket.emit).not.toHaveBeenCalled();

    await withdraw(user);
    await settle();
    expect(await PlaylistSession.countDocuments({ userId: user._id })).toBe(0);
    expect(stripLines()).toEqual([]);
  });

  it('R2: no serve batch and no band-named ledger window are written', async () => {
    const user = await consentingListener('r2');
    const gate = hold(ServeEvent, 'insertMany');
    await sendHeartRequest(user);
    await settle();
    expect(gate.holding).toBe(false);

    await withdraw(user);
    await settle();
    expect(await servesOf(user)).toEqual([]);
    expect(redis.keys().filter((k) => k.startsWith(`ledger:${user._id}:mood:bio:`))).toEqual([]);
    expect(stripLines()).toEqual([]);
  });

  it('R3: no buffer and no band-named key are written', async () => {
    const user = await consentingListener('r3');
    const gate = hold(shadowBufferRepo, 'setBuffer');
    await sendHeartRequest(user);
    await settle();
    expect(gate.holding).toBe(false);

    await withdraw(user);
    await settle();
    expect(redis.keys().filter((k) => k.includes(String(user._id)) && k.includes(':bio:'))).toEqual([]);
    expect(stripLines()).toEqual([]);
  });
});

describe('R4 — control: no withdrawal, a run with a reading held keeps everything and reads consent once at most', () => {
  it('the run is not re-checked: rows keep their values, no strip or delete is issued, no line', async () => {
    const user = await consentingListener('r4');
    const socket = appSocket(user);
    await pushReading(socket);
    const latestFor = jest.spyOn(ConsentRecord, 'latestFor');
    const strips = jest.spyOn(PlaylistSession, 'updateOne');
    const scrubs = jest.spyOn(ServeEvent, 'updateMany');
    startMoodRun(socket, 4);
    await until(() => ready(socket), 'playlist_ready');
    const [row] = await until(async () => { const rows = await sessionsOf(user); return rows.length ? rows : null; }, 'the session');
    await settle();

    expect(latestFor).not.toHaveBeenCalled();
    expect(row).toMatchObject({ ...CHOICE_TARGETS, biometricSnapshot: { heartRate: null, activity: null } });
    expect(row.moodKey.startsWith('bio:')).toBe(false);
    expect(strips).not.toHaveBeenCalled();
    expect(scrubs).not.toHaveBeenCalled();
    expect(redis.dels).toEqual([]);
    expect(stripLines()).toEqual([]);
  });
});

describe('R5 — a consent read error cannot touch a run that never reads consent', () => {
  it('the armed read error is never reached; the run, an older heart session, older serves and other keys all stay', async () => {
    const user = await consentingListener('r5');
    const older = await PlaylistSession.create({
      userId: user._id, emotionTaps: [{ x: 0, y: 0 }], moodKey: 'bio:active:walking',
      biometricSnapshot: { heartRate: 101, activity: 'walking' }, targetBpm: 110, musicProvider: 'spotify',
    });
    const olderBefore = await PlaylistSession.collection.findOne({ _id: older._id });
    await ServeEvent.create({ userId: user._id, canonicalKey: 'isrc:OLD', moodKey: 'bio:active:walking', bioState: { tempoBand: 'active', activity: 'walking' }, servedAt: new Date(Date.now() - DAY) });
    await redis.set(`buffer:${user._id}:bio:active:walking`, '{}');
    const socket = appSocket(user);
    await pushReading(socket);
    const readError = Object.assign(new Error('connection 5 to 127.0.0.1:27017 closed (heartRate=131)'), { name: 'MongoNetworkError' });
    const latestFor = jest.spyOn(ConsentRecord, 'latestFor').mockRejectedValueOnce(readError);
    const gate = hold(PlaylistSession, 'create');
    startMoodRun(socket, 5);
    await until(() => gate.holding, 'the held session write');

    gate.release();
    await until(() => gate.landed, 'the released session write');
    await settle();

    expect(latestFor).not.toHaveBeenCalled();
    expect(stripLines()).toEqual([]);
    const rows = await sessionsOf(user);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => String(r._id) === String(older._id))).toEqual(olderBefore);
    expect(rows.find((r) => String(r._id) !== String(older._id))).toMatchObject({ ...CHOICE_TARGETS, biometricSnapshot: { heartRate: null } });
    expect((await ServeEvent.collection.findOne({ canonicalKey: 'isrc:OLD' })).bioState).toEqual({ tempoBand: 'active', activity: 'walking' });
    expect(redis.strings.has(`buffer:${user._id}:bio:active:walking`)).toBe(true);
    expect(logged.map((l) => l.line).join('\n')).not.toContain('127.0.0.1');
  });
});

describe('R6 — a mood-only generation is not health-shaped: no consent re-read at all', () => {
  it('no heart rate held, no stored health profile: the run writes, and consent is never read again', async () => {
    const user = await consentingListener('r6');
    const socket = appSocket(user);
    const latestFor = jest.spyOn(ConsentRecord, 'latestFor');
    socket._trigger('emotion_update', { taps: [{ x: 0.3, y: 0.4 }], textPrompt: '', activity: 'running', mode: 'live' });
    socket._trigger('request_playlist', { mode: 'live', reqId: 6 });
    await until(() => ready(socket), 'playlist_ready');
    await until(async () => (await sessionsOf(user)).length === 1 && (await servesOf(user)).length > 0, 'the run\'s writes');
    await new Promise((r) => setTimeout(r, 100));

    expect(latestFor).not.toHaveBeenCalled();
    expect((await sessionsOf(user))[0]).toMatchObject({ biometricSnapshot: { heartRate: null, activity: 'running' } });
  });
});

describe('R7 — a mood run with a stored health profile lands after the withdrawal (R-04: the profile shapes nothing)', () => {
  it('its targets, the chosen chip and the mood all stay: nothing health-shaped was written, so nothing is stripped', async () => {
    const user = await consentingListener('r7');
    await MedicalProfile.create({ userId: user._id, restingHeartRate: 58, hrv: 42 });
    const socket = appSocket(user);
    const gate = hold(PlaylistSession, 'create');
    startMoodRun(socket, 7, 'running');
    await until(() => gate.holding, 'the held session write');

    await withdraw(user);
    gate.release();
    await until(() => gate.landed, 'the released session write');
    await settle();

    const [row] = await sessionsOf(user);
    expect(row).toMatchObject({ ...CHOICE_TARGETS, biometricSnapshot: { heartRate: null, activity: 'running' } });
    expect(row.moodKey).not.toBeNull();
    expect(row.moodKey.startsWith('bio:')).toBe(false);
    expect(stripLines()).toEqual([]);
  });
});

describe('N2 (round 1) — a mood run after a reading, with the withdrawal mid-run', () => {
  // Before DEC-208 the reading was held (stableHR) and only that held heart rate marked the run as
  // health-shaped, so its stored watch activity was stripped. A reading is now held by nothing:
  // the run stores no heart rate and no watch activity in the first place.
  it('the reading holds no heart rate or watch activity, and the run stores neither, with no strip line', async () => {
    const user = await consentingListener('n2');
    const socket = appSocket(user);
    await pushReading(socket);
    const state = _debounceMap.get(socket.id);
    expect(state.stableHR).toBeNull();
    expect(state.latestActivity).toBeNull();
    const { buildEmotionPlaylist } = require('../app/services/geminiEngine');
    const gate = { holding: false, release: null };
    buildEmotionPlaylist.mockImplementationOnce(async () => {
      await new Promise((resolve) => { gate.release = resolve; gate.holding = true; });
      return { params: { target_bpm: 96, target_energy: 0.4, target_valence: 0.55, seed_genres: ['ambient'] }, tracks: [] };
    });
    startMoodRun(socket, 21); // no chip
    await until(() => gate.holding, 'the held LLM step');

    await withdraw(user);
    expect(state.stableHR).toBeNull();
    gate.release();

    const [row] = await until(async () => { const rows = await sessionsOf(user); return rows.length === 1 ? rows : null; }, 'the session');
    await settle();
    expect(row).toMatchObject({ ...CHOICE_TARGETS, biometricSnapshot: { heartRate: null, activity: null } });
    expect(row.moodKey.startsWith('bio:')).toBe(false);
    expect(stripLines()).toEqual([]);
  });
});

describe('R8 — a stale grant cannot touch a run that never reads consent', () => {
  it('this run keeps its values; an older heart session keeps its values', async () => {
    const user = await consentingListener('r8');
    const older = await PlaylistSession.create({
      userId: user._id, emotionTaps: [{ x: 0, y: 0 }], moodKey: 'bio:active:walking',
      biometricSnapshot: { heartRate: 101, activity: 'walking' }, targetBpm: 110, musicProvider: 'spotify',
    });
    const olderBefore = await PlaylistSession.collection.findOne({ _id: older._id });
    const socket = appSocket(user);
    await pushReading(socket);
    const gate = hold(PlaylistSession, 'create');
    startMoodRun(socket, 8);
    await until(() => gate.holding, 'the held session write');
    // The grant on file becomes stale (an older contract version is the latest row).
    await ConsentRecord.create({ userId: user._id, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: 0, status: 'granted', grantedAt: new Date() });

    gate.release();
    await until(() => gate.landed, 'the released session write');
    await settle();

    expect(stripLines()).toEqual([]);
    const rows = await sessionsOf(user);
    expect(rows.find((r) => String(r._id) === String(older._id))).toEqual(olderBefore);
    expect(rows.find((r) => String(r._id) !== String(older._id))).toMatchObject(CHOICE_TARGETS);
  });
});

describe('the buffer-serve lane is gone — a reading in Live serves no warm buffer (DEC-208)', () => {
  it('no serve batch, no ready, the buffer untouched by the reading, and no buffer-serve line after a withdrawal', async () => {
    const user = await consentingListener('buffer');
    const socket = appSocket(user);
    socket._trigger('live_mode', { enabled: true });
    const key = 'bio:peak:resting';
    const buffered = JSON.stringify({ v: shadowBufferRepo.BUFFER_SCHEMA, tracks: [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1', uri: 'spotify:track:lib1', provider: 'spotify' }], familiar: 1, discovery: 0 });
    await redis.set(`buffer:${user._id}:${key}`, buffered);
    const gate = hold(ServeEvent, 'insertMany');
    const getBuffer = jest.spyOn(shadowBufferRepo, 'getBuffer');

    await pushReading(socket);
    await settle();
    expect(gate.holding).toBe(false);
    expect(getBuffer).not.toHaveBeenCalled();
    expect(ready(socket)).toBe(false);
    expect(redis.strings.get(`buffer:${user._id}:${key}`)).toBe(buffered);

    await withdraw(user);
    await settle();
    expect(await servesOf(user)).toEqual([]);
    expect(logged.filter((l) => l.line.includes('lane=buffer-serve'))).toEqual([]);
  });
});

describe('no run writes a compensating line', () => {
  it('a heart request and a mood run straddling a withdrawal log no compensating-strip line, and nothing with a vital', async () => {
    const user = await consentingListener('line');
    await sendHeartRequest(user);
    const socket = appSocket(user);
    await pushReading(socket);
    const gate = hold(PlaylistSession, 'create');
    startMoodRun(socket, 9);
    await until(() => gate.holding, 'the held session write');
    await withdraw(user);
    gate.release();
    await until(() => gate.landed, 'the released session write');
    await settle();

    expect(stripLines()).toEqual([]);
    expect(logged.map((l) => l.line).join('\n')).not.toMatch(/heartRate=|bpm=|\bhr=/);
  });

  it('an armed strip failure is never reached, so no failed line and no error text is written', async () => {
    const user = await consentingListener('fail');
    const socket = appSocket(user);
    const gate = hold(PlaylistSession, 'create');
    startMoodRun(socket, 10);
    await until(() => gate.holding, 'the held session write');
    await withdraw(user);
    const strip = jest.spyOn(PlaylistSession, 'updateOne').mockRejectedValueOnce(Object.assign(new Error('heartRate=131 at 10.0.0.9'), { name: 'MongoServerError' }));
    gate.release();
    await until(() => gate.landed, 'the released session write');
    await settle();

    expect(strip).not.toHaveBeenCalled();
    expect(stripLines()).toEqual([]);
    expect(logged.map((l) => l.line).join('\n')).not.toMatch(/10\.0\.0\.9|heartRate=131/);
  });
});

describe('the keys the undo deletes are the keys their writers write', () => {
  it('buffer, pool and per-mood ledger window, built by the real writers, are exactly what undoRunWrites removes', async () => {
    const user = await consentingListener('keys');
    const id = String(user._id);
    const key = 'bio:active:walking';
    await shadowBufferRepo.setBuffer(id, key, { tracks: [] });
    await candidatePool.buildPool({ userId: id, moodKey: key, musicProfile: { library: [{ id: 'x', provider: 'spotify', name: 'X', artist: 'Y' }] } });
    await serveLedger.recordServes({ userId: id, entries: [{ canonicalKey: 'isrc:K', moodKey: key }] });
    await new Promise((r) => setImmediate(r)); // the pool write is fire-and-forget
    const written = redis.keys().filter((k) => k.includes(key)).sort();
    expect(written).toHaveLength(3);

    await undoRunWrites({ userId: user._id, moodKey: key });

    expect(redis.keys().filter((k) => k.includes(key))).toEqual([]);
    expect(redis.keys()).toContain(`ledger:${id}:served`); // not band-named: kept
  });
});
