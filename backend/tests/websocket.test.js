'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET      = 'test-jwt-secret-for-tests-only';
process.env.JWT_EXPIRES_IN  = '1h';
process.env.NODE_ENV        = 'test';

const http = require('http');
const { io: Client } = require('socket.io-client');
const { signToken, COOKIE_NAME } = require('../app/utils/jwt');

// ── Mocks ──────────────────────────────────────────────────────────────────────
const mockSelect  = jest.fn();
const mockFindById = jest.fn(() => ({ select: mockSelect }));
jest.mock('../app/models/User', () => ({ findById: (...a) => mockFindById(...a) }));

// biometricHandler now imports these — mock them to prevent mongoose load errors
// and to make generateAndEmitPlaylist a no-op in these state-machine tests
// findOne returns a Mongoose Query: awaitable directly AND chainable .lean() (the
// generation path calls .lean() to keep hydrated subdocs out of candidatePool).
jest.mock('../app/models/MusicProfile',    () => ({ findOne: jest.fn(() => { const q = Promise.resolve(null); q.lean = () => Promise.resolve(null); return q; }) }));
jest.mock('../app/models/PlaylistSession', () => ({ create: jest.fn().mockResolvedValue({}) }));
jest.mock('../app/services/spotify',       () => ({ getValidToken: jest.fn(), getRecommendations: jest.fn() }));
jest.mock('../app/services/youtube',       () => ({ getValidToken: jest.fn(), searchRecommendations: jest.fn() }));
// DEC-208: adjustBiometricPlaylist is deleted; the mock carries only what the engine still exports.
jest.mock('../app/services/geminiEngine',  () => ({ buildEmotionPlaylist: jest.fn() }));
jest.mock('../app/services/playlistMixer', () => ({ mixPlaylist: jest.fn() }));
// W4-003: handleBiometricReading now fire-and-forgets a D10 persistence attempt against
// BiometricLog. This suite never connects to Mongo (it is a state-machine test over the
// socket handler), so an unmocked model would buffer the command against no connection —
// a lingering handle W4-D06's guard would (correctly) flag. Mocked resolved so persistence
// is a harmless no-op here, exactly as the other DB models above are mocked.
jest.mock('../app/models/BiometricLog', () => ({
  exists:     jest.fn().mockResolvedValue(false),
  insertMany: jest.fn().mockResolvedValue({ acknowledged: true, insertedCount: 1, insertedIds: {}, mongoose: { validationErrors: [] } }),
}));
// Art.9 consent gate for the socket biometric_push path (audit H-9 follow-up). Default to a current
// grant so the existing state-machine tests are transparent to the gate; the dedicated no-consent
// test overrides it. Mocking it also keeps the real consent service (mongoose) out of these tests.
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus:       jest.fn().mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false }),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));
const { getConsentStatus } = require('../app/services/privacy/consent');

// ── Helpers ───────────────────────────────────────────────────────────────────
function waitFor(socket, event, timeoutMs = 1000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for "${event}"`)), timeoutMs);
    socket.once(event, (data) => { clearTimeout(t); resolve(data); });
  });
}

function connectSocket(port, opts = {}) {
  return Client(`http://localhost:${port}`, {
    forceNew: true,
    transports: ['websocket'],
    ...opts,
  });
}

// ── Suite ─────────────────────────────────────────────────────────────────────
describe('WebSocket auth', () => {
  let httpServer, io, port;
  const MOCK_USER = { _id: 'user123', deletedAt: null };

  beforeAll(done => {
    const express = require('express');
    const app = express();
    httpServer = http.createServer(app);
    const { createSocketServer } = require('../app/sockets');
    io = createSocketServer(httpServer);
    httpServer.listen(0, () => {
      port = httpServer.address().port;
      done();
    });
  });

  afterAll(done => {
    // io.close() already closes the underlying httpServer; calling
    // httpServer.close() again would fire done(err) with "Server is not running"
    io.close(done);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockSelect.mockResolvedValue(MOCK_USER);
  });

  it('disconnects immediately when no token is provided', done => {
    const client = connectSocket(port);
    client.on('connect_error', err => {
      expect(err.message).toBe('unauthorized');
      client.close();
      done();
    });
  });

  it('disconnects when token is invalid', done => {
    const client = connectSocket(port, { auth: { token: 'bad.token.here' } });
    client.on('connect_error', err => {
      expect(err.message).toBe('unauthorized');
      client.close();
      done();
    });
  });

  it('disconnects when user is not found in DB', done => {
    mockSelect.mockResolvedValue(null);
    const token = signToken({ userId: 'ghost' });
    const client = connectSocket(port, { auth: { token } });
    client.on('connect_error', err => {
      expect(err.message).toBe('unauthorized');
      client.close();
      done();
    });
  });

  it('disconnects when user is soft-deleted', done => {
    mockSelect.mockResolvedValue({ _id: 'user123', deletedAt: new Date() });
    const token = signToken({ userId: 'user123' });
    const client = connectSocket(port, { auth: { token } });
    client.on('connect_error', err => {
      expect(err.message).toBe('unauthorized');
      client.close();
      done();
    });
  });

  it('connects successfully with a valid Bearer token in handshake.auth', done => {
    const token = signToken({ userId: MOCK_USER._id });
    const client = connectSocket(port, { auth: { token } });
    client.on('connect', () => {
      expect(mockFindById).toHaveBeenCalledWith(MOCK_USER._id);
      expect(mockSelect).toHaveBeenCalledWith('-spotifyToken -youtubeMusicToken -wearableToken');
      client.close();
      done();
    });
    client.on('connect_error', done);
  });

  // BE-008 — INVERTED. This asserted that a bare `Cookie:` header opened a socket, which was
  // the cross-site WebSocket hijacking hole: `SameSite=None` means a browser attaches that
  // cookie to CROSS-site requests, a WS upgrade is exempt from the same-origin policy, and
  // `/socket.io/` never reaches `csrfOriginGuard`. Any page on the internet could open an
  // authenticated duplex socket and read Art.9 biometric payloads. The handshake now takes
  // `auth.token` only. Kept and flipped rather than deleted so the hole cannot quietly return.
  it('REJECTS a valid token supplied only via the cookie header', done => {
    const token = signToken({ userId: MOCK_USER._id });
    const client = connectSocket(port, {
      extraHeaders: { cookie: `${COOKIE_NAME}=${token}` },
    });
    client.on('connect', () => {
      client.close();
      done(new Error('handshake accepted an ambient cookie — BE-008 has regressed'));
    });
    client.on('connect_error', (err) => {
      expect(err.message).toBe('unauthorized');
      client.close();
      done();
    });
  });
});

// ── Biometric handler unit tests ───────────────────────────────────────────────
// These tests use a mock socket object — no network needed.
describe('biometricHandler — normalize + ack', () => {
  const { registerBiometricHandler, _debounceMap, _resetDebounceState } = require('../app/sockets/biometricHandler');

  function makeMockSocket(userId = 'user-abc') {
    const handlers = {};
    return {
      data: { user: { _id: userId } },
      emit: jest.fn(),
      on: jest.fn((event, fn) => { handlers[event] = fn; }),
      _trigger: (event, payload) => handlers[event]?.(payload),
    };
  }

  afterEach(() => {
    _resetDebounceState(); // W4-D06: releases armed 60 s timers, then clears
  });

  it('emits biometric_ack with normalized data on valid garmin push', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', {
      source: 'garmin',
      raw: { heartRate: 75, activityType: 1, startTimeLocal: '2026-01-01T10:00:00' },
    });

    expect(socket.emit).toHaveBeenCalledWith('biometric_ack', {
      normalized: expect.objectContaining({
        heartRate: 75,
        activity: 'running',
        source: 'garmin',
      }),
    });
  });

  it('emits biometric_ack with normalized data on valid apple_health push', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', {
      source: 'apple_health',
      raw: {
        value: 88,
        workoutType: 'HKWorkoutActivityTypeRunning',
        startDate: '2026-01-01T10:00:00',
      },
    });

    expect(socket.emit).toHaveBeenCalledWith('biometric_ack', {
      normalized: expect.objectContaining({ heartRate: 88, source: 'apple_health' }),
    });
  });

  it('emits connection_error and does NOT disconnect on unknown source', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', { source: 'fitbit', raw: {} });

    expect(socket.emit).toHaveBeenCalledWith('connection_error', {
      message: expect.stringContaining('Unknown wearable source'),
    });
    // biometric_ack must NOT have been emitted
    const ackCall = socket.emit.mock.calls.find(([e]) => e === 'biometric_ack');
    expect(ackCall).toBeUndefined();
  });

  // Art.9 consent gate (audit H-9 follow-up): biometric_push is live special-category processing
  // (transient/in-memory, but still Art.9). A reading from a user with no current consent grant must
  // be DROPPED before any processing — no ack, no state — and the socket must stay connected.
  it('[FIX5] drops biometric_push when the user has no current Art.9 consent (no ack, no processing)', async () => {
    getConsentStatus.mockResolvedValueOnce({ granted: false, currentVersion: 1, staleVersion: false });
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', {
      source: 'garmin',
      raw: { heartRate: 75, activityType: 1, startTimeLocal: '2026-01-01T10:00:00' },
    });

    const ackCall = socket.emit.mock.calls.find(([e]) => e === 'biometric_ack');
    expect(ackCall).toBeUndefined();
    expect(getConsentStatus).toHaveBeenCalledWith('user-abc', 'health_biometric_processing');
  });

  // H3a (DT-S3 Q-A): a denied push no longer just drops THIS reading — whatever the socket already
  // holds from earlier (granted) readings is withheld too, so a withdrawn user's last heart rate can
  // never feed the next generation. And it must not CREATE state for a socket that has none.
  it('[FIX5] a denied biometric_push withholds previously held biometric state and creates none for an unknown socket', async () => {
    const recent = (msAgo) => new Date(Date.now() - msAgo).toISOString();
    const held = { ...makeMockSocket('user-held'), id: 'sock-held' };
    registerBiometricHandler(held);
    await held._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 75, activityType: 1, startTimeLocal: recent(120_000) } });
    const state = _debounceMap.get('sock-held');
    // DEC-208 / R-02: a granted reading confirms no heart rate and no watch activity; what the socket
    // holds from it is the anomaly filter's trace, which the denied push below must withhold.
    expect(state.stableHR).toBeNull();
    expect(state.latestActivity).toBeNull();
    expect(state.filterState.acceptedCount).toBe(1);

    getConsentStatus.mockResolvedValueOnce({ granted: false, currentVersion: 1, staleVersion: false });
    await held._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 140, activityType: 1, startTimeLocal: recent(60_000) } });
    expect(state.stableHR).toBeNull();
    expect(state.latestActivity).toBeNull();
    expect(state.filterState).toBeNull();

    const fresh = { ...makeMockSocket('user-fresh'), id: 'sock-fresh' };
    registerBiometricHandler(fresh);
    getConsentStatus.mockResolvedValueOnce({ granted: false, currentVersion: 1, staleVersion: false });
    await fresh._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 80, activityType: 1, startTimeLocal: recent(30_000) } });
    expect(_debounceMap.has('sock-fresh')).toBe(false);
  });

  it('[FIX5] processes biometric_push normally when consent is current (ack emitted)', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', {
      source: 'garmin',
      raw: { heartRate: 75, activityType: 1, startTimeLocal: '2026-01-01T10:00:00' },
    });

    expect(socket.emit).toHaveBeenCalledWith('biometric_ack', expect.objectContaining({
      normalized: expect.objectContaining({ heartRate: 75 }),
    }));
  });
});

// DEC-208 / R-02 (2026-12-17): the 60-second debounce and the recalibration it confirmed are deleted. A
// reading is acked and persisted; no rise, however large or sustained, arms a timer, emits a
// recalibration event or starts a generation.
describe('biometricHandler — no debounce, no recalibration (DEC-208)', () => {
  const { registerBiometricHandler, _debounceMap, _resetDebounceState } = require('../app/sockets/biometricHandler');
  const { buildEmotionPlaylist } = require('../app/services/geminiEngine');
  const RECAL_EVENTS = ['recalibration_pending', 'recalibration_cancelled', 'playlist_recalibration', 'playlist_ready', 'playlist_error'];
  const recalEmits = (socket) => socket.emit.mock.calls.filter(([e]) => RECAL_EVENTS.includes(e));

  function makeMockSocket(userId = 'user-debounce') {
    const handlers = {};
    return {
      data: { user: { _id: userId } },
      emit: jest.fn(),
      on: jest.fn((event, fn) => { handlers[event] = fn; }),
      _trigger: (event, payload) => handlers[event]?.(payload),
    };
  }

  const GARMIN_RAW_BASE_MS = Date.now() - 3 * 3600_000;
  const GARMIN_RAW_STEP_MS = 6 * 60_000;
  let garminRawSeq = 0;
  const GARMIN_RAW = (hr, activityType = 0) => {
    garminRawSeq += 1;
    return {
      source: 'garmin',
      raw: {
        heartRate: hr, activityType,
        startTimeLocal: new Date(GARMIN_RAW_BASE_MS + garminRawSeq * GARMIN_RAW_STEP_MS).toISOString(),
      },
    };
  };

  beforeEach(() => {
    jest.useFakeTimers();
    _resetDebounceState();
    buildEmotionPlaylist.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
    _resetDebounceState();
  });

  it('a 5 bpm rise emits nothing but the acks', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', GARMIN_RAW(70));
    await socket._trigger('biometric_push', GARMIN_RAW(75));

    expect(socket.emit.mock.calls.map(([e]) => e)).toEqual(['biometric_ack', 'biometric_ack']);
  });

  it('a 15 bpm rise emits no recalibration_pending and arms no timer', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', GARMIN_RAW(70));
    await socket._trigger('biometric_push', GARMIN_RAW(85));

    expect(recalEmits(socket)).toEqual([]);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('a rise held for a full minute starts no generation', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', GARMIN_RAW(70));
    await socket._trigger('biometric_push', GARMIN_RAW(85));
    await socket._trigger('biometric_push', GARMIN_RAW(90));

    jest.advanceTimersByTime(60_000);
    await Promise.resolve();

    expect(recalEmits(socket)).toEqual([]);
    expect(buildEmotionPlaylist).not.toHaveBeenCalled();
  });

  it('a rise and a fall back emit no recalibration_cancelled, because nothing was pending', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', GARMIN_RAW(70));
    await socket._trigger('biometric_push', GARMIN_RAW(85));
    await socket._trigger('biometric_push', GARMIN_RAW(72));
    jest.advanceTimersByTime(60_000);

    expect(recalEmits(socket)).toEqual([]);
  });

  it('deletes state on disconnect — no event fires after', async () => {
    const socket = makeMockSocket('user-disconnect-test');
    registerBiometricHandler(socket);

    await socket._trigger('biometric_push', GARMIN_RAW(70));
    await socket._trigger('biometric_push', GARMIN_RAW(85));

    socket._trigger('disconnect');

    jest.advanceTimersByTime(60_000);

    expect(recalEmits(socket)).toEqual([]);
    expect(_debounceMap.has('user-disconnect-test')).toBe(false);
  });
});

describe('biometricHandler — skip loop', () => {
  const { registerBiometricHandler, _debounceMap, _resetDebounceState } = require('../app/sockets/biometricHandler');

  function makeMockSocket(userId = 'user-skip') {
    const handlers = {};
    return {
      data: { user: { _id: userId } },
      emit: jest.fn(),
      on: jest.fn((event, fn) => { handlers[event] = fn; }),
      _trigger: (event, payload) => handlers[event]?.(payload),
    };
  }

  beforeEach(() => {
    jest.useFakeTimers();
    _resetDebounceState(); // W4-D06: releases armed 60 s timers, then clears
  });

  afterEach(() => {
    jest.useRealTimers();
    _resetDebounceState(); // W4-D06: releases armed 60 s timers, then clears
  });

  // DEC-213 / R-05 (2026-12-17): skips are never learned and never regenerate a set. The skip loop is
  // deleted; track_skipped is accepted and ignored for one release.
  const { buildEmotionPlaylist } = require('../app/services/geminiEngine');
  beforeEach(() => { buildEmotionPlaylist.mockClear(); });

  it('a single skip emits nothing and starts nothing', () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    socket._trigger('track_skipped', {});

    expect(socket.emit).not.toHaveBeenCalled();
    expect(buildEmotionPlaylist).not.toHaveBeenCalled();
  });

  it('any number of consecutive skips emits nothing and starts no generation', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    for (let i = 0; i < 6; i += 1) socket._trigger('track_skipped', {});
    jest.advanceTimersByTime(60_000);
    await Promise.resolve();

    expect(socket.emit).not.toHaveBeenCalled();
    expect(buildEmotionPlaylist).not.toHaveBeenCalled();
  });

  it('skips hold no counter on the socket', () => {
    const socket = { ...makeMockSocket(), id: 'sock-skip-state' };
    registerBiometricHandler(socket);

    socket._trigger('track_skipped', {});
    socket._trigger('track_skipped', {});

    expect(_debounceMap.has('sock-skip-state')).toBe(false);
  });

  it('skips around biometric pushes still emit nothing but the acks', async () => {
    const socket = makeMockSocket();
    registerBiometricHandler(socket);

    socket._trigger('track_skipped', {});
    await socket._trigger('biometric_push', {
      source: 'garmin',
      raw: { heartRate: 70, activityType: 0, startTimeLocal: new Date(Date.now() - 60_000).toISOString() },
    });
    socket._trigger('track_skipped', {});
    socket._trigger('track_skipped', {});
    jest.advanceTimersByTime(60_000);

    expect(socket.emit.mock.calls.filter(([e]) => e !== 'biometric_ack')).toEqual([]);
    expect(buildEmotionPlaylist).not.toHaveBeenCalled();
  });
});
