'use strict';

// SUPERSEDED IN PART by DEC-215 / R-24 (2026-12-17): the note is no longer kept under a current grant either, nor sent
// to the model. The history below explains the suite's setup; the assertions at the end are the rule now.

// DAN-131 — REAL-Mongo evidence for the owner's ruling of 2026-10-28: a user with no CURRENT health
// consent can write a note, the note shapes that generation's music, and it is never stored.
//
// Before: the handler held the note in socket state and wrote it to PlaylistSession.contextPrompt
// (encrypted, kept up to 31 days by the daily trim) for every user, with or without a grant. Under the
// owner's reading a note about sleep is medical information, so a user without the grant had it kept.
//
// Now, per generation and from the CURRENT consent status (healthConsentGate's one definition, fail
// closed): no current grant -> the note still reaches buildEmotionPlaylist, the session row stores ''
// (never null: null is the trim's own fingerprint, sessionHealthPolicy.js), and the socket drops the
// held note once its generation has read it. A current grant -> stored as before. A withdrawal on the
// still-open socket drops the held note at once, and the next generation stores none.
//
// Real: the biometric socket handler, the consent service and its ConsentRecord rows, the consent
// router behind the real auth middleware (a real JWT for a real User), the withdrawal with its erasure
// cascade, and the User / PlaylistSession documents on an in-memory MongoDB. Faked: the socket.io server
// (a stateful stand-in whose user room lists the registered sockets) and the generation's outside
// dependencies, as in consentWithdrawalLiveState.integration.test.js.

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: jest.fn(), createConnection: jest.fn() }));

const mockLive = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    in: (room) => ({
      fetchSockets: async () => mockLive.filter((s) => `user:${s.data.user._id}` === room).map((s) => ({ id: s.id })),
    }),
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
  buildEmotionPlaylist: jest.fn(async () => ({ params: { target_bpm: 100 }, tracks: [] })),
}));
jest.mock('../app/services/playlistMixer', () => ({ personalizeWhitelist: jest.fn((t) => t) }));
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({})) }));
jest.mock('../app/services/generation/orchestrator', () => ({
  generateV2: jest.fn(async () => ({
    familiar: [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1' }],
    discovery: [],
    merged: [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1' }],
    targets: { bpmCenter: 100 },
  })),
  buildTargets: jest.fn(async () => ({ bpmCenter: 100 })),
}));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn(async () => null) }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn(async () => []) }));
jest.mock('../app/services/discovery/discoveryFetch', () => ({ vectorDiscoveryFetch: jest.fn(async () => []) }));
jest.mock('../app/services/discovery/captionService', () => ({ captionDiscovery: jest.fn(async () => new Map()) }));
jest.mock('../app/services/ledger/serveLedger', () => ({ recordServes: jest.fn(async () => ({ recorded: 0 })) }));
jest.mock('../app/repositories/shadowBufferRepo', () => ({
  getBuffer: jest.fn(async () => null),
  setBuffer: jest.fn(async () => true),
}));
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
const ConsentRecord = require('../app/models/ConsentRecord');
const PlaylistSession = require('../app/models/PlaylistSession');
const { signToken } = require('../app/utils/jwt');
const { recordConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const { buildEmotionPlaylist } = require('../app/services/geminiEngine');
const shadowBufferRepo = require('../app/repositories/shadowBufferRepo');
const { captureException } = require('../app/config/sentry');
const { registerBiometricHandler, generateAndEmitPlaylist, _resetDebounceState, _debounceMap } = require('../app/sockets/biometricHandler');
const consentRouter = require('../app/routes/consent');

jest.setTimeout(120000);

const app = express();
app.use(express.json());
app.use('/api/consent', consentRouter);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_note_consent_storage_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  jest.clearAllMocks();
  mockLive.length = 0;
  await Promise.all([User.deleteMany({}), ConsentRecord.deleteMany({}), PlaylistSession.deleteMany({})]);
});
afterEach(() => { _resetDebounceState(); });

// Every console line this suite's runs print, kept so a test can prove the note reached none of them.
let printed;
let quiet;
beforeEach(() => {
  printed = [];
  quiet = ['warn', 'info', 'log', 'error'].map((m) => jest.spyOn(console, m).mockImplementation((...args) => {
    printed.push(args.map(String).join(' '));
  }));
});
afterEach(() => { quiet.forEach((s) => s.mockRestore()); });

const NOTE = 'could not sleep last night, need something gentle';

let seq = 0;
async function listener(grant) {
  seq += 1;
  const user = new User({ ssoProvider: 'google', ssoId: `sso-note-${seq}`, email: `note-${seq}@example.com` });
  user.setToken('spotifyToken', { accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 3600_000 });
  await user.save();
  if (grant === 'current') {
    await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  } else if (grant === 'stale') {
    // A grant at an older contract version than the server's: granted, but not CURRENT.
    await ConsentRecord.create({
      userId: user._id, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: 0,
      dataCategories: ['heart_rate'], status: 'granted', grantedAt: new Date(),
    });
  }
  return user;
}

function openSocket(user) {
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

async function until(check, label, timeoutMs = 5000) {
  const start = Date.now();
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

// What the app sends on Generate: its intent, then the request. Resolves once the run has answered,
// its lock is free (the run has fully settled) and its session row is written.
async function generateWith(socket, user, textPrompt, reqId) {
  const before = await PlaylistSession.countDocuments({ userId: user._id });
  const readyBefore = socket.emit.mock.calls.filter(([e]) => e === 'playlist_ready').length;
  socket._trigger('emotion_update', { taps: [{ x: 0.2, y: -0.3 }], textPrompt, activity: null, mode: 'manual' });
  socket._trigger('request_playlist', { mode: 'manual', reqId });
  await until(() => socket.emit.mock.calls.filter(([e]) => e === 'playlist_ready').length > readyBefore, 'playlist_ready');
  await until(() => _debounceMap.get(socket.id)?.generating === false, 'the generation lock to free');
  await until(async () => (await PlaylistSession.countDocuments({ userId: user._id })) > before, 'the PlaylistSession write');
  return PlaylistSession.findOne({ userId: user._id }).sort({ createdAt: -1, _id: -1 });
}

const held = (socket) => _debounceMap.get(socket.id).lastTextPrompt;
const reachedSentry = (text) => JSON.stringify(captureException.mock.calls).includes(text);
const reachedConsole = (text) => printed.some((line) => line.includes(text));

// DEC-215 / R-24 supersede DAN-131's split: the note is now withheld under EVERY consent state. It never reaches the
// generation, the session stores '' (never null: null is only the trim's fingerprint), and the socket never holds it.
// The consent read that used to decide storage is gone with the storage, so no consent state can change the outcome.
const sentNote = (text) => JSON.stringify(buildEmotionPlaylist.mock.calls).includes(text);

describe('R-24 — a note is never sent, stored or held, whatever the consent state (real Mongo)', () => {
  it.each([
    ['no grant on file', 'none'],
    ['a stale grant (older contract version)', 'stale'],
    ['a current grant', 'current'],
  ])('%s: the generation never receives the note, the session stores "", the socket holds nothing', async (_label, grant) => {
    const user = await listener(grant);
    const socket = openSocket(user);
    const session = await generateWith(socket, user, NOTE, 1);
    expect(buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    expect(sentNote(NOTE)).toBe(false);
    expect(buildEmotionPlaylist.mock.calls[0][0]).not.toHaveProperty('textPrompt');
    expect(session.contextPrompt).toBe('');
    expect(held(socket)).toBe('');
    expect(reachedConsole(NOTE)).toBe(false);
    expect(reachedSentry(NOTE)).toBe(false);
    expect(JSON.stringify(shadowBufferRepo.setBuffer.mock.calls)).not.toContain(NOTE);
  });

  it('the consent store cannot be read: the note is still neither sent nor stored, and nothing is reported with it', async () => {
    const user = await listener('current');
    const socket = openSocket(user);
    const latestFor = jest.spyOn(ConsentRecord, 'latestFor').mockRejectedValue(new Error('MongoServerSelectionError'));
    try {
      const session = await generateWith(socket, user, NOTE, 3);
      expect(sentNote(NOTE)).toBe(false);
      expect(session.contextPrompt).toBe('');
      expect(held(socket)).toBe('');
      expect(reachedSentry(NOTE)).toBe(false);
    } finally {
      latestFor.mockRestore();
    }
  });

  it('a withdrawal on the still-open socket finds no note to drop, and the next generation stores none', async () => {
    const user = await listener('current');
    const socket = openSocket(user);
    const first = await generateWith(socket, user, NOTE, 5);
    expect(first.contextPrompt).toBe('');
    expect(held(socket)).toBe('');
    const res = await request(app)
      .post('/api/consent/withdraw')
      .set('Authorization', `Bearer ${signToken({ userId: String(user._id) })}`)
      .send({ purpose: HEALTH_CONSENT_PURPOSE });
    expect(res.status).toBe(200);
    expect(res.body.granted).toBe(false);
    const second = await generateWith(socket, user, 'before bed, slow please', 6);
    expect(sentNote('before bed, slow please')).toBe(false);
    expect(second.contextPrompt).toBe('');
    expect(held(socket)).toBe('');
  });

  it('a grant given mid-session changes nothing: the next generation stores no note either', async () => {
    const user = await listener('none');
    const socket = openSocket(user);
    const first = await generateWith(socket, user, NOTE, 7);
    expect(first.contextPrompt).toBe('');
    await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
    const second = await generateWith(socket, user, 'rainy walk', 8);
    expect(second.contextPrompt).toBe('');
    expect(sentNote('rainy walk')).toBe(false);
  });

  // The non-mood runs (biometric, heart, skip_loop) that RA-1 on #289 guarded are deleted (DEC-208, R-02, R-03, R-05);
  // what remains of that case is the app's building retry, which re-sends request_playlist with no emotion_update.
  it('a retried request with no fresh emotion_update sends no note either: none was ever held', async () => {
    const user = await listener('current');
    const socket = openSocket(user);
    socket._trigger('emotion_update', { taps: [], textPrompt: NOTE, activity: null, mode: 'manual' });
    expect(held(socket)).toBe('');
    const state = _debounceMap.get(socket.id);
    await generateAndEmitPlaylist(socket, 'emotion', state);
    await generateAndEmitPlaylist(socket, 'emotion', state);
    expect(buildEmotionPlaylist).toHaveBeenCalledTimes(2);
    expect(sentNote(NOTE)).toBe(false);
    const rows = await until(async () => {
      const r = await PlaylistSession.find({ userId: user._id });
      return r.length >= 2 ? r : null;
    }, 'both session rows');
    for (const row of rows) expect(row.contextPrompt).toBe('');
  });
});
