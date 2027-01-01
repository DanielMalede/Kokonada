'use strict';

// The playlist wire v2 (design v2 B2): C-P2-2 (P2 charter §2) and C-P4-1 (P4 charter §2).
//
//   C-P2-2  every `playlist_error` carries a closed `reason` the P2 failure map reads (failureKeys.ts),
//           and no error's text interpolates an exception's message any more; every progress signal
//           (`playlist_building`, `live_assembling`) carries a closed `code`. `message` stays for v1.
//           (RA-66) A request whose intent differs from the running run's waits in one slot (latest
//           wins) and runs when the current run ends; the running run answers under its own reqId.
//   C-P4-1  per track `receipt.codes = {kind, basis, targetBpm|null, whyKey|null, activitySource}`,
//           per set `aims` (coarse codes on a set readings shaped, scalars only on a set nothing
//           health-derived shaped), `aims:null` on the fallback paths. Additive: every v1 field stays.
//
// The REAL handler, the REAL generation view, the REAL selection core, the REAL targets builder,
// regulator and taxonomy and the REAL receipt builder run. Only leaf I/O is faked (models answer
// from fixtures, Redis is absent, the ledger and feature store are empty, the LLM returns a fixed
// set), and the affect read is the real one unless a test hands it an estimate.

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

const fs   = require('fs');
const path = require('path');

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn(), connectRedis: jest.fn() }));
jest.mock('../app/models/User', () => ({ findById: jest.fn() }));
jest.mock('../app/models/MusicProfile', () => ({ findOne: jest.fn() }));
jest.mock('../app/models/BiometricLog', () => ({ find: jest.fn() }));
jest.mock('../app/models/PlaylistSession', () => ({
  create:         jest.fn().mockResolvedValue({}),
  find:           jest.fn(),
  countDocuments: jest.fn().mockResolvedValue(0),
}));
jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn().mockResolvedValue(null) }));
jest.mock('../app/utils/biometricAudit', () => ({ logBiometricAccess: jest.fn(), auditedDecrypt: jest.fn() }));
jest.mock('../app/services/spotify', () => ({
  getValidToken:            jest.fn(),
  getRecommendations:       jest.fn(),
  fetchVibeDiscovery:       jest.fn(),
  getArtistsGenres:         jest.fn(),
  artistGenresAvailable:    jest.fn(() => true), artistTagsAvailable: jest.fn(() => true), discoveryPaused: jest.fn(() => false),
  markDiscoveryUnavailable: jest.fn(),
}));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn(), searchRecommendations: jest.fn() }));
jest.mock('../app/services/geminiEngine', () => ({
  buildEmotionPlaylist:    jest.fn(),
  adjustBiometricPlaylist: jest.fn(),
  critiqueTrackVibe:       jest.fn(),
}));
jest.mock('../app/services/features/featureService', () => ({
  hydrate:          jest.fn(),
  enqueueHydration: jest.fn().mockResolvedValue({ queued: true }),
}));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn() }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn() }));
jest.mock('../app/services/biosonic/affectService', () => {
  const actual = jest.requireActual('../app/services/biosonic/affectService');
  return { ...actual, resolveAffect: jest.fn(actual.resolveAffect) };
});
jest.mock('../app/services/learning/rewardDispatch', () => {
  const actual = jest.requireActual('../app/services/learning/rewardDispatch');
  return { ...actual, dispatchReward: jest.fn(async () => ({ dispatched: true })) };
});
jest.mock('../app/services/discovery/discoveryFetch', () => ({ vectorDiscoveryFetch: jest.fn(async () => []) }));
jest.mock('../app/services/discovery/captionService', () => ({ captionDiscovery: jest.fn(async () => new Map()) }));
jest.mock('../app/services/ledger/serveLedger', () => ({
  recordServes: jest.fn().mockResolvedValue({ recorded: 0 }),
  hardExcluded: jest.fn().mockResolvedValue(new Set()),
  moodExcluded: jest.fn().mockResolvedValue(new Set()),
  getExposure:  jest.fn().mockResolvedValue(new Map()),
}));
jest.mock('../app/repositories/shadowBufferRepo', () => ({
  getBuffer: jest.fn().mockResolvedValue(null),
  setBuffer: jest.fn().mockResolvedValue(true),
}));
jest.mock('../app/agents/runtime/physiology/liveStateAdapter', () => ({ onlineUpdate: jest.fn() }));
jest.mock('../app/config/sentry', () => ({
  initSentry: jest.fn(), getSentry: jest.fn(() => null), captureException: jest.fn(), scrubEvent: jest.fn((e) => e),
}));
jest.mock('../app/services/crossPlatform', () => ({
  ...jest.requireActual('../app/services/crossPlatform'),
  translateToSpotify: jest.fn(async (tracks) => ({ tracks, translated: 0, missed: 0 })),
}));
jest.mock('../app/repositories/trackCatalogRepo', () => ({
  updateResolvedUris:    jest.fn(async () => ({ updated: 0 })),
  invalidateResolvedUri: jest.fn(async () => ({ invalidated: false })),
  upsertMany:            jest.fn(async () => ({ upserted: 0 })),
  getMany:               jest.fn(async () => new Map()),
}));
jest.mock('../app/services/vector/vectorIndex', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn(), queryNear: jest.fn(), use: jest.fn(),
}));
jest.mock('../app/repositories/audioFeatureRepo', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn(), missingKeys: jest.fn(),
}));
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus:       jest.fn(),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));
jest.mock('../app/services/musicProfileService', () => {
  const real = jest.requireActual('../app/services/musicProfileService');
  return { ...real, withoutYoutube: jest.fn(real.withoutYoutube) };
});
jest.mock('../app/services/musicProfileView', () => {
  const real = jest.requireActual('../app/services/musicProfileView');
  return { ...real, withoutSpotifyTaste: jest.fn(real.withoutSpotifyTaste) };
});

const User             = require('../app/models/User');
const MusicProfile     = require('../app/models/MusicProfile');
const BiometricLog     = require('../app/models/BiometricLog');
const PlaylistSession  = require('../app/models/PlaylistSession');
const spotify          = require('../app/services/spotify');
const geminiEngine     = require('../app/services/geminiEngine');
const baselines        = require('../app/services/biosonic/baselines');
const affectService    = require('../app/services/biosonic/affectService');
const sleepHistoryRepo = require('../app/repositories/sleepHistoryRepo');
const shadowBufferRepo = require('../app/repositories/shadowBufferRepo');
const liveStateAdapter = require('../app/agents/runtime/physiology/liveStateAdapter');
const consent          = require('../app/services/privacy/consent');
const orchestrator     = require('../app/services/generation/orchestrator');
const musicProfileView = require('../app/services/musicProfileView');
const musicProfileService = require('../app/services/musicProfileService');
const { byId, STATES } = require('../app/agents/runtime/knowledge/stateTaxonomy');
const { explainFor, explainKeyFor, EXPLAIN_MIN_MASS } = require('../app/agents/runtime/knowledge/explain');
const { buildTargets, confidenceWordOf } = require('../app/services/generation/targetsBuilder');
const handler = require('../app/sockets/biometricHandler');

const {
  generateAndEmitPlaylist, registerBiometricHandler,
  _resetDebounceState, _settleDiscoveryRefreshes, _debounceMap,
  PLAYLIST_ERROR_REASONS, PROGRESS_CODES,
} = handler;

const REAL_VIEW            = jest.requireActual('../app/services/musicProfileView').withoutSpotifyTaste;
const REAL_WITHOUT_YOUTUBE = jest.requireActual('../app/services/musicProfileService').withoutYoutube;
const REAL_GENERATE_V2     = jest.requireActual('../app/services/generation/orchestrator').generateV2;
const REAL_RESOLVE_AFFECT  = jest.requireActual('../app/services/biosonic/affectService').resolveAffect;

const FIXTURE = path.join(__dirname, 'fixtures', 'playlistReady.v2.json');

// ── the client grammars the payload must satisfy (mobile, read at their committed state) ──
// P2 failureKeys.ts SERVER map and session.ts GenerationProgressCode. PROVIDER_DOWN is BE-860's (providerDown.test.js) and RATE_LIMITED BE-624's
// (generation.rateLimit.test.js), additive.
const CLIENT_REASONS = ['TIMEOUT', 'USER_NOT_FOUND', 'NO_PROVIDER', 'TOKEN_REFRESH_FAILED', 'EMPTY', 'NO_PLAYABLE_PROVIDER', 'GENERIC', 'NO_HEART_RATE', 'PROVIDER_DOWN', 'RATE_LIMITED'];
const CLIENT_PROGRESS = ['IN_FLIGHT', 'WARMING_UP', 'LIBRARY_BUILDING', 'ASSEMBLING'];
// A whyKey both parsers keep: playbackQueue.ts CODE_KEY and playlistReady.ts token, intersected.
const CODE_KEY = /^[A-Za-z][A-Za-z0-9.]{0,63}$/;
const TOKEN    = /^[a-z][a-z0-9_]{0,47}$/;
const BANDS    = ['resting', 'active', 'peak'];          // setAimsStore.ts, P4 TEMPO_BAND_KEYS
const WORDS    = ['low', 'medium', 'high'];              // P4 CONFIDENCE_KEYS
const CODE_KEYS = ['activitySource', 'basis', 'kind', 'targetBpm', 'whyKey'];
const COARSE    = ['activityDriven', 'cadenceLocked', 'confidenceWord', 'liveSource', 'shapedByReadings', 'tempoBand'];
const SCALARS   = ['energyCeiling', 'energyFloor', 'acousticnessBias', 'instrumentalBias', 'valenceTarget'];

// ── fixtures ──
const libRow = (i) => ({
  id: `lib${i}`, provider: 'youtube_music', uri: `youtube:lib${i}`, name: `Library Song ${i}`,
  canonicalKey: `at:library artist ${i}|library song ${i}`, artist: `Library Artist ${i}`, artistIds: [],
  genres: ['indie'], affinity: 10 - i, tempo: null, energy: null, valence: null,
});
function profile() {
  return {
    userId: 'user-123', lastAnalyzed: new Date('2026-11-01T00:00:00Z'),
    topGenres: ['indie'], topArtists: [], genreSet: ['indie'], knownArtistIds: [],
    library: Array.from({ length: 8 }, (_, i) => libRow(i)),
  };
}
const SPOTIFY_USER = {
  _id: 'user-123', spotifyToken: { blob: 'encrypted-spotify' }, youtubeMusicToken: null,
  getToken: jest.fn(), save: jest.fn().mockResolvedValue(true),
};
const NO_PLAYBACK = { ...SPOTIFY_USER, spotifyToken: null, youtubeMusicToken: { blob: 'encrypted-youtube' } };
const NO_PROVIDER = { ...SPOTIFY_USER, spotifyToken: null, youtubeMusicToken: null };

const AI_PARAMS = { target_bpm: 118, target_energy: 0.6, target_valence: 0.5, target_acousticness: 0.2, seed_genres: [], seed_artists: [] };
const DISCOVERY = [
  { id: 'disc1ZZZZZZZZZZZZZZZZZ', name: 'Discovery One', artist: 'New Artist 1', uri: 'spotify:track:disc1ZZZZZZZZZZZZZZZZZ', isDiscovery: true },
  { id: 'disc2ZZZZZZZZZZZZZZZZZ', name: 'Discovery Two', artist: 'New Artist 2', uri: 'spotify:track:disc2ZZZZZZZZZZZZZZZZZ', isDiscovery: true },
];
const TAP_A = { x: 0.5, y: 0.4 };
const TAP_B = { x: -0.6, y: -0.3 };

function profileQuery(value) {
  const q = Promise.resolve(value);
  q.lean = () => Promise.resolve(value);
  return q;
}
function makeSocket() {
  const handlers = {};
  return {
    id: `socket-${Math.random()}`,
    data: { user: { _id: 'user-123' } },
    emit: jest.fn(),
    on: jest.fn((event, fn) => { handlers[event] = fn; }),
    _trigger: (event, payload) => handlers[event](payload),
  };
}
function makeState(overrides = {}) {
  return {
    stableHR: null, pendingHR: null, latestActivity: null, timer: null,
    consecutiveSkips: 0, lastEmotionTaps: [], lastTextPrompt: '', lastActivity: null, ...overrides,
  };
}
const events = (socket, name) => socket.emit.mock.calls.filter(([e]) => e === name).map(([, p]) => p);
const ready  = (socket) => events(socket, 'playlist_ready');
const errors = (socket) => events(socket, 'playlist_error');
const flush  = () => new Promise((r) => setImmediate(r));
// RA-8 (#362): a deterministic settle signal in place of fixed waits. The socket's runs are over when
// no run holds the lock and no run waits in the slot: a run frees the lock only after its ready emit
// landed, and a waiting run takes the lock synchronously when it starts, so the state is terminal.
// The cap is a failsafe against a wedge, never a wait an assertion depends on.
async function settled(state) {
  for (let i = 0; i < 2000 && (state.generating || state.waitingRun); i += 1) {
    await new Promise((r) => setTimeout(r, 1));
  }
  expect(state.generating).toBe(false);
  expect(state.waitingRun ?? null).toBeNull();
}

const grant   = () => consent.getConsentStatus.mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false });
const noGrant = () => consent.getConsentStatus.mockResolvedValue({ granted: false });

// A confident estimate of a taxonomy state whose claimed axes all carry evidence.
function estimate(label, confidence = 0.9) {
  const axes = {};
  for (const a of ['arousal', 'stress', 'exertion', 'recovery', 'fatigue', 'valence', 'circadianAlertness']) {
    axes[a] = { value: 0.5, mass: 0.9 };
  }
  return { label, confidence, axes };
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const m of ['log', 'warn', 'info']) jest.spyOn(console, m).mockImplementation(() => {});
  delete process.env.GENERATION_TIMEOUT_MS;
  User.findById.mockResolvedValue(SPOTIFY_USER);
  MusicProfile.findOne.mockReturnValue(profileQuery(profile()));
  spotify.getValidToken.mockResolvedValue('spotify-access-token');
  spotify.getRecommendations.mockResolvedValue(DISCOVERY);
  spotify.fetchVibeDiscovery.mockResolvedValue(DISCOVERY);
  spotify.getArtistsGenres.mockResolvedValue({});
  geminiEngine.adjustBiometricPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY });
  geminiEngine.buildEmotionPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY });
  geminiEngine.critiqueTrackVibe.mockImplementation(async ({ tracks }) => tracks);
  baselines.peekBaselines.mockResolvedValue(null);
  sleepHistoryRepo.readNightHistory.mockResolvedValue([]);
  affectService.resolveAffect.mockImplementation(REAL_RESOLVE_AFFECT);
  shadowBufferRepo.getBuffer.mockResolvedValue(null);
  BiometricLog.find.mockReturnValue({ sort: () => ({ limit: () => Promise.resolve([]) }) });
  const chain = { sort: () => chain, limit: () => chain, select: () => chain, lean: () => Promise.resolve([]) };
  PlaylistSession.find.mockReturnValue(chain);
  PlaylistSession.countDocuments.mockResolvedValue(0);
  liveStateAdapter.onlineUpdate.mockResolvedValue({ ok: false, transitioned: false, from: null, to: null, band: null, regimeChanged: false });
  // The stored library is handed to the path as it is, so the library-only paths have rows to serve.
  musicProfileView.withoutSpotifyTaste.mockImplementation((p) => p);
  musicProfileService.withoutYoutube.mockImplementation((p) => p);
  grant();
});

afterEach(async () => {
  await _settleDiscoveryRefreshes();
  _resetDebounceState();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// ═════════════════════════════════════════ C-P2-2 ═════════════════════════════════════════

describe('C-P2-2: the closed vocabularies are exactly the client\'s', () => {
  it('PLAYLIST_ERROR_REASONS is the P2 failure map\'s key set', () => {
    expect([...PLAYLIST_ERROR_REASONS].sort()).toEqual([...CLIENT_REASONS].sort());
    expect(Object.isFrozen(PLAYLIST_ERROR_REASONS)).toBe(true);
  });
  it('PROGRESS_CODES is the P2 session port\'s progress set', () => {
    expect([...PROGRESS_CODES].sort()).toEqual([...CLIENT_PROGRESS].sort());
    expect(Object.isFrozen(PROGRESS_CODES)).toBe(true);
  });
});

describe('C-P2-2: every playlist_error carries a closed reason, and keeps its v1 message', () => {
  const run = async (trigger = 'emotion', state = makeState({ lastEmotionTaps: [TAP_A], lastReqId: 41 })) => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, trigger, state);
    return socket;
  };
  const onlyError = (socket) => {
    const errs = errors(socket);
    expect(errs).toHaveLength(1);
    expect(typeof errs[0].message).toBe('string'); // v1 keeps reading `message`
    expect(errs[0].message.length).toBeGreaterThan(0);
    expect(CLIENT_REASONS).toContain(errs[0].reason);
    return errs[0];
  };

  it('USER_NOT_FOUND', async () => {
    User.findById.mockResolvedValue(null);
    const e = onlyError(await run());
    expect(e).toEqual({ reqId: 41, reason: 'USER_NOT_FOUND', message: 'User not found' });
  });

  it('NO_PROVIDER', async () => {
    User.findById.mockResolvedValue(NO_PROVIDER);
    const e = onlyError(await run());
    expect(e).toEqual({ reqId: 41, reason: 'NO_PROVIDER', message: 'No music provider connected' });
  });

  it('TOKEN_REFRESH_FAILED, and the exception text never reaches the client', async () => {
    spotify.getValidToken.mockRejectedValue(new Error('refresh exploded for user-123 at https://internal.example/x'));
    const e = onlyError(await run());
    expect(e.reason).toBe('TOKEN_REFRESH_FAILED');
    expect(e.reqId).toBe(41);
    expect(JSON.stringify(e)).not.toMatch(/exploded|user-123|internal\.example/);
  });

  it('EMPTY (a playback user, nothing playable), and the pipeline\'s exception text never reaches the client', async () => {
    musicProfileView.withoutSpotifyTaste.mockImplementation(REAL_VIEW);
    musicProfileService.withoutYoutube.mockImplementation(REAL_WITHOUT_YOUTUBE);
    MusicProfile.findOne.mockReturnValue(profileQuery({ ...profile(), library: [] }));
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('LLM said something about user-123'));
    spotify.fetchVibeDiscovery.mockResolvedValue([]); // BE-669: the mood-only search finds nothing here, so EMPTY stays the answer
    const e = onlyError(await run());
    expect(e.reason).toBe('EMPTY');
    expect(JSON.stringify(e)).not.toMatch(/LLM said|user-123/);
  });

  it('EMPTY on the main path\'s empty playable set too', async () => {
    geminiEngine.buildEmotionPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: [] });
    MusicProfile.findOne.mockReturnValue(profileQuery({ ...profile(), library: [] }));
    const e = onlyError(await run());
    expect(e.reason).toBe('EMPTY');
  });

  it('NO_PLAYABLE_PROVIDER (unchanged)', async () => {
    User.findById.mockResolvedValue(NO_PLAYBACK);
    MusicProfile.findOne.mockReturnValue(profileQuery({ ...profile(), library: [] }));
    const e = onlyError(await run());
    expect(e.reason).toBe('NO_PLAYABLE_PROVIDER');
  });

  it('GENERIC for a fault outside the pipeline\'s own recovery', async () => {
    MusicProfile.findOne.mockImplementation(() => { throw new Error('profile read broke for user-123'); });
    const e = onlyError(await run());
    expect(e).toEqual({ reqId: 41, reason: 'GENERIC', message: 'Generation failed — please try again' });
  });

  it('TIMEOUT when the wall clock abandons the run', async () => {
    process.env.GENERATION_TIMEOUT_MS = '20';
    User.findById.mockReturnValue(new Promise(() => {}));
    const socket = makeSocket();
    generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [TAP_A], lastReqId: 41 }));
    await new Promise((r) => setTimeout(r, 120));
    const e = onlyError(socket);
    expect(e).toEqual({ reqId: 41, reason: 'TIMEOUT', message: 'Generation timed out — please try again' });
  });

  // DEC-208 / R-03 (2026-12-17): the heart request is deleted, so nothing emits NO_HEART_RATE any more. The
  // reason stays in the closed vocabulary the installed clients parse; no door is registered to send it.
  it('NO_HEART_RATE stays in the closed vocabulary, and no heart request is registered to emit it', async () => {
    expect(PLAYLIST_ERROR_REASONS).toContain('NO_HEART_RATE');
    const socket = makeSocket();
    registerBiometricHandler(socket);
    expect(socket.on.mock.calls.map(([event]) => event)).not.toContain('request_heart_playlist');
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it('the always-on [gen] error line names the reason', async () => {
    User.findById.mockResolvedValue(null);
    await run();
    const lines = console.warn.mock.calls.map((c) => c.join(' ')).filter((l) => l.includes('emit playlist_error'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/reason=USER_NOT_FOUND/);
  });
});

describe('C-P2-2: every progress signal carries a closed code, and keeps its v1 message', () => {
  it('IN_FLIGHT: a retry that collapses into the running run', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ generating: true, lastReqId: 7, lastEmotionTaps: [TAP_A] }));
    expect(events(socket, 'playlist_building')).toEqual([
      { reqId: 7, code: 'IN_FLIGHT', message: expect.any(String) },
    ]);
  });

  it('LIBRARY_BUILDING: the profile is not built yet', async () => {
    MusicProfile.findOne.mockReturnValue(profileQuery(null));
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [TAP_A], lastReqId: 3 }));
    expect(events(socket, 'playlist_building')).toEqual([
      { reqId: 3, code: 'LIBRARY_BUILDING', message: expect.any(String) },
    ]);
  });

  it('WARMING_UP: the warmup heartbeat on a fresh library', async () => {
    MusicProfile.findOne.mockReturnValue(profileQuery({ ...profile(), createdAt: new Date() }));
    spotify.getValidToken.mockReturnValue(new Promise(() => {}));
    jest.useFakeTimers();
    const socket = makeSocket();
    generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [TAP_A], lastReqId: 5 }));
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(31_000);
    expect(events(socket, 'playlist_building')[0]).toEqual({ reqId: 5, code: 'WARMING_UP', message: expect.any(String) });
  });

  // DEC-208 / R-02 (2026-12-17): the Live band serve that assembled a cold buffer is deleted. ASSEMBLING stays
  // in the closed vocabulary; a run on a Live socket holding a heart rate never emits live_assembling.
  it('ASSEMBLING stays in the vocabulary, and a Live socket holding a heart rate never assembles', async () => {
    expect(PROGRESS_CODES).toContain('ASSEMBLING');
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ liveMode: true, stableHR: 120, latestActivity: 'walking', lastEmotionTaps: [TAP_A] }));
    expect(ready(socket)).toHaveLength(1);
    expect(events(socket, 'live_assembling')).toEqual([]);
    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
  });
});

describe('C-P2-2 (RA-66): a request with a different intent waits for the running run', () => {
  it('emotion_update(A), request(1), emotion_update(B), request(2) mid-run → reqId 2\'s set is built from B', async () => {
    let releaseUser;
    User.findById.mockReturnValueOnce(new Promise((r) => { releaseUser = r; }));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await flush();
    socket._trigger('emotion_update', { taps: [TAP_B] });
    socket._trigger('request_playlist', { reqId: 2 });
    await flush();

    // The waiting request is told it is in flight, under its own reqId.
    expect(events(socket, 'playlist_building')).toEqual([{ reqId: 2, code: 'IN_FLIGHT', message: expect.any(String) }]);

    releaseUser(SPOTIFY_USER);
    await settled(state);

    const payloads = ready(socket);
    // RA-2 (#362): run 1, superseded by the waiting run, sends no ready (the client would drop it).
    expect(payloads.map((p) => p.reqId)).toEqual([2]);
    const calls = geminiEngine.buildEmotionPlaylist.mock.calls.map(([a]) => a.emotionTaps);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual([TAP_B]);
    expect(_debounceMap.get(socket.id).generating).toBe(false);
  });

  it('latest wins: three requests mid-run run the running one and then only the newest', async () => {
    let releaseUser;
    User.findById.mockReturnValueOnce(new Promise((r) => { releaseUser = r; }));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await flush();
    socket._trigger('emotion_update', { taps: [TAP_B] });
    socket._trigger('request_playlist', { reqId: 2 });
    socket._trigger('emotion_update', { taps: [{ x: 0.1, y: 0.9 }] });
    socket._trigger('request_playlist', { reqId: 3 });
    await flush();

    releaseUser(SPOTIFY_USER);
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([3]); // RA-2: the superseded run 1 sends none
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(2);
    expect(geminiEngine.buildEmotionPlaylist.mock.calls[1][0].emotionTaps).toEqual([{ x: 0.1, y: 0.9 }]);
  });

  it('a retry of the SAME intent still collapses into the running run and is answered by it (D-6)', async () => {
    let releaseUser;
    User.findById.mockReturnValueOnce(new Promise((r) => { releaseUser = r; }));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await flush();
    socket._trigger('request_playlist', { reqId: 2 });
    await flush();

    releaseUser(SPOTIFY_USER);
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([2]);
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
  });

  it('a disconnect drops the waiting request: no run starts for a socket that is gone', async () => {
    let releaseUser;
    User.findById.mockReturnValueOnce(new Promise((r) => { releaseUser = r; }));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id); // held past the disconnect, which drops it from the map
    await flush();
    socket._trigger('emotion_update', { taps: [TAP_B] });
    socket._trigger('request_playlist', { reqId: 2 });
    await flush();
    socket._trigger('disconnect');

    releaseUser(SPOTIFY_USER);
    await settled(state);

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    expect(ready(socket).map((p) => p.reqId)).toEqual([1]);
  });

  it('a wall-clock abort starts the waiting request, and answers its own reqId with the timeout', async () => {
    process.env.GENERATION_TIMEOUT_MS = '30';
    User.findById.mockReturnValueOnce(new Promise(() => {}));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 1 });
    await flush();
    socket._trigger('emotion_update', { taps: [TAP_B] });
    socket._trigger('request_playlist', { reqId: 2 });
    for (let i = 0; i < 60 && ready(socket).length < 1; i += 1) await new Promise((r) => setTimeout(r, 5));

    expect(errors(socket)).toEqual([{ reqId: 1, reason: 'TIMEOUT', message: expect.any(String) }]);
    expect(ready(socket).map((p) => p.reqId)).toEqual([2]);
    expect(geminiEngine.buildEmotionPlaylist.mock.calls[0][0].emotionTaps).toEqual([TAP_B]);
  });
});

// ═════════════════════════════════════════ C-P4-1 ═════════════════════════════════════════

function expectCodesShape(codes) {
  expect(Object.keys(codes).sort()).toEqual(CODE_KEYS);
  expect([null, 'discovery']).toContain(codes.kind);
  expect([null, 'mood', 'heart']).toContain(codes.basis);
  if (codes.targetBpm !== null) {
    expect(Number.isInteger(codes.targetBpm)).toBe(true);
    expect(codes.targetBpm).toBeGreaterThanOrEqual(40);
    expect(codes.targetBpm).toBeLessThanOrEqual(220);
  }
  if (codes.whyKey !== null) {
    expect(codes.whyKey).toMatch(CODE_KEY);
    expect(codes.whyKey).toMatch(TOKEN);
  }
  expect([null, 'chip', 'watch', 'note']).toContain(codes.activitySource);
}

function expectAimsShape(aims) {
  for (const k of COARSE) expect(aims).toHaveProperty(k);
  for (const k of Object.keys(aims)) expect([...COARSE, ...SCALARS]).toContain(k);
  expect([null, ...BANDS]).toContain(aims.tempoBand);
  expect(typeof aims.cadenceLocked).toBe('boolean');
  expect(typeof aims.activityDriven).toBe('boolean');
  expect(typeof aims.shapedByReadings).toBe('boolean');
  expect([null, ...WORDS]).toContain(aims.confidenceWord);
  expect(aims.liveSource).toBeNull();
  for (const k of SCALARS) {
    if (k in aims) {
      expect(Number.isFinite(aims[k])).toBe(true);
      expect(aims[k]).toBeGreaterThanOrEqual(0);
      expect(aims[k]).toBeLessThanOrEqual(1);
    }
  }
  if (aims.shapedByReadings) for (const k of SCALARS) expect(aims).not.toHaveProperty(k);
}

const moodRun = async (stateOverrides = {}) => {
  const socket = makeSocket();
  await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [TAP_A], lastReqId: 12, ...stateOverrides }));
  const payloads = ready(socket);
  expect(payloads).toHaveLength(1);
  return payloads[0];
};

// BE-854 (wire audit W-1): a second set_start on the same socket while the first set is still building. The second set is its own set:
// the answer must carry ITS setId and plan, or the phone starts music for a set the server already deleted (SET_NOT_FOUND).
describe('BE-854: a set_start pressed while the first set builds is answered by its own build', () => {
  const setEngine = require('../app/services/set/setEngine');
  const { buildPlanSnapshot } = require('../app/services/set/planSnapshot');
  const SET = { A: 'a'.repeat(24), B: 'b'.repeat(24), C: 'c'.repeat(24) };
  const planFor = (taps) => buildPlanSnapshot({
    nextPlan: { persistent: { setLenMin: 40, dir: 'auto', variety: 'middle', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } },
    taps, lang: 'he', now: new Date('2026-12-26T10:00:00Z'),
  });
  let pending;
  beforeEach(() => {
    pending = {};
    jest.spyOn(setEngine, 'pendingOf').mockImplementation(async (_u, id) => pending[id] ?? null);
    jest.spyOn(setEngine, 'recordBuilt').mockResolvedValue(undefined);
  });
  const press = (socket, key, taps, reqId) => {
    pending[SET[key]] = { taps, contextKey: null, plan: planFor(taps), hrBias: 0 };
    return handler.startSetGeneration(socket, { setId: SET[key], reqId });
  };
  const holdFirstBuild = () => {
    let release;
    User.findById.mockReturnValueOnce(new Promise((r) => { release = r; }));
    return () => release(SPOTIFY_USER);
  };
  const stateOf = (socket) => _debounceMap.get(socket.id);
  const lastReady = (socket) => ready(socket).at(-1);

  it('(a) the same points: the last ready is the second set\'s, with its plan', async () => {
    const release = holdFirstBuild();
    const socket = makeSocket();
    press(socket, 'A', [TAP_A], 1);
    await flush();
    press(socket, 'B', [TAP_A], 2);
    await flush();
    release();
    await settled(stateOf(socket));
    expect(ready(socket).map((p) => [p.reqId, p.setId])).toEqual([[2, SET.B]]);
    expect(lastReady(socket).plan).toEqual(expect.objectContaining({ v: expect.anything() }));
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(2);
  });

  it('(b) other points: the waiting build keeps its set, so its ready has the setId and the plan', async () => {
    const release = holdFirstBuild();
    const socket = makeSocket();
    press(socket, 'A', [TAP_A], 1);
    await flush();
    press(socket, 'B', [TAP_B], 2);
    await flush();
    release();
    await settled(stateOf(socket));
    const last = lastReady(socket);
    expect([last.reqId, last.setId]).toEqual([2, SET.B]);
    expect(last.plan).toBeTruthy();
    expect(geminiEngine.buildEmotionPlaylist.mock.calls[1][0].emotionTaps).toEqual([TAP_B]);
  });

  it('(c) three in a row: only the last set is answered, with its own setId and plan', async () => {
    const release = holdFirstBuild();
    const socket = makeSocket();
    press(socket, 'A', [TAP_A], 1);
    await flush();
    press(socket, 'B', [TAP_B], 2);
    press(socket, 'C', [TAP_A], 3);
    await flush();
    release();
    await settled(stateOf(socket));
    expect(ready(socket).map((p) => [p.reqId, p.setId])).toEqual([[3, SET.C]]);
    expect(lastReady(socket).plan).toBeTruthy();
  });

  it('a repeat of the SAME set (same reqId, same setId) while it builds is the running build: one build, one ready', async () => {
    const release = holdFirstBuild();
    const socket = makeSocket();
    press(socket, 'A', [TAP_A], 1);
    await flush();
    await handler.startSetGeneration(socket, { setId: SET.A, reqId: 1 });
    await flush();
    release();
    await settled(stateOf(socket));
    expect(ready(socket).map((p) => [p.reqId, p.setId])).toEqual([[1, SET.A]]);
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
  });

  it('once nobody waits for the first build, its Spotify pass is stopped', async () => {
    let signalOfFirst;
    let releaseFetch;
    spotify.fetchVibeDiscovery.mockImplementationOnce(async (_t, _q, opts) => {
      signalOfFirst = opts.signal;
      await new Promise((r) => { releaseFetch = r; });
      return DISCOVERY;
    });
    geminiEngine.buildEmotionPlaylist.mockImplementationOnce(async ({ fetchTracks }) => {
      const tracks = await fetchTracks(AI_PARAMS, { seed_genres: ['pop'], mood_keywords: [], playlist_queries: ['calm'] });
      return { params: AI_PARAMS, tracks };
    });
    delete process.env.VECTOR_DISCOVERY;
    const socket = makeSocket();
    press(socket, 'A', [TAP_A], 1);
    for (let i = 0; i < 200 && !signalOfFirst; i += 1) await flush();
    expect(signalOfFirst).toBeDefined();
    expect(signalOfFirst.aborted).toBe(false);
    press(socket, 'B', [TAP_B], 2);
    await flush();
    expect(signalOfFirst.aborted).toBe(true);
    releaseFetch();
    await settled(stateOf(socket));
    expect(ready(socket).map((p) => [p.reqId, p.setId])).toEqual([[2, SET.B]]);
  });
});

describe('C-P4-1: per-track receipt.codes and per-set aims on the main path', () => {
  it('a mood set nothing health-derived shaped: mood basis, its tempo, coarse codes plus the scalars', async () => {
    const p = await moodRun({ lastActivity: 'focus' });
    expect(p.tracks.length).toBeGreaterThan(0);
    for (const t of p.tracks) {
      expectCodesShape(t.receipt.codes);
      expect(t.receipt.codes).toEqual({
        kind: t.uri.startsWith('spotify:track:disc') ? 'discovery' : null,
        basis: 'mood', targetBpm: 118, whyKey: null, activitySource: 'chip',
      });
    }
    expect(p.tracks.some((t) => t.receipt.codes.kind === 'discovery')).toBe(true);
    expectAimsShape(p.aims);
    expect(p.aims).toMatchObject({
      shapedByReadings: false, confidenceWord: null, liveSource: null, activityDriven: true, cadenceLocked: false,
    });
    for (const k of SCALARS) expect(p.aims).toHaveProperty(k); // taps shaped it, so valenceTarget too
  });

  it('valenceTarget appears only on a set shaped by taps', async () => {
    const p = await moodRun({ lastEmotionTaps: [], lastActivity: 'focus' });
    expect(p.aims.shapedByReadings).toBe(false);
    expect(p.aims).toHaveProperty('energyCeiling');
    expect(p.aims).not.toHaveProperty('valenceTarget');
  });

  // DEC-208 (2026-12-17): a held heart rate no longer reaches the targets, so it changes nothing about the
  // set: the aims, scalars included, equal those of the same run without it.
  it('a mood set while a heart rate is held: the same aims as without it, nothing reading-shaped', async () => {
    const held = await moodRun({ stableHR: 92 });
    const plain = await moodRun({ stableHR: null });
    expectAimsShape(held.aims);
    expect(held.aims.shapedByReadings).toBe(false);
    expect(held.aims).toEqual(plain.aims);
  });

  it('a run on the old heart trigger: never a heart basis, never the watch activity, nothing reading-shaped', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'heart', makeState({ stableHR: 137, latestActivity: 'walking', lastReqId: 4 }));
    const [p] = ready(socket);
    for (const t of p.tracks) {
      expectCodesShape(t.receipt.codes);
      expect(t.receipt.codes.basis).not.toBe('heart');
      expect(t.receipt.codes.activitySource).not.toBe('watch');
    }
    expectAimsShape(p.aims);
    expect(p.aims).toMatchObject({ shapedByReadings: false, liveSource: null });
  });

  it('(shadow.aimsNoVital) a heart run at HR 137 puts no number within 2 of 0.85·137 + 12.5 in its aims or codes', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'heart', makeState({ stableHR: 137, latestActivity: null, lastReqId: 4 }));
    const [p] = ready(socket);
    const vital = 0.85 * 137 + 12.5;
    const numbers = [];
    const walk = (v) => {
      if (typeof v === 'number') numbers.push(v);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(p.aims);
    for (const t of p.tracks) walk(t.receipt.codes);
    for (const n of numbers) expect(Math.abs(n - vital)).toBeGreaterThan(2);
    expect(p.aims.shapedByReadings).toBe(false); // DEC-208: the reading shaped nothing
  });

  it('a heart request without a current grant: no heart basis, nothing reading-shaped claimed', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'heart', makeState({ stableHR: null, latestActivity: null, lastReqId: 4 }));
    const [p] = ready(socket);
    for (const t of p.tracks) expect(t.receipt.codes).toMatchObject({ basis: null, activitySource: null });
    expect(p.aims.shapedByReadings).toBe(false);
  });

  // R-24 (2026-12-17): the note never reaches a set, so its activity is never `note`, granted or not.
  it('a note left on the state never sets the activity source, with or without a current grant', async () => {
    let p = await moodRun({ lastTextPrompt: 'going for a run' });
    for (const t of p.tracks) expect(t.receipt.codes.activitySource).toBeNull();
    noGrant();
    p = await moodRun({ lastTextPrompt: 'going for a run' });
    for (const t of p.tracks) expect(t.receipt.codes.activitySource).toBeNull();
  });

  it('every v1 field stays: the receipt text, the counts and the params', async () => {
    const p = await moodRun();
    expect(p).toMatchObject({ trigger: 'emotion', mode: 'live', reqId: 12, params: AI_PARAMS });
    expect(typeof p.familiar).toBe('number');
    expect(typeof p.discovery).toBe('number');
    for (const t of p.tracks) {
      expect(t.receipt.detail).toBe('Matched to your mood · 118 BPM');
      if (t.receipt.codes.kind === 'discovery') expect(t.receipt.label).toBe('New discovery');
      for (const k of ['id', 'uri', 'recordingKey', 'title', 'artist', 'receipt']) expect(t).toHaveProperty(k);
    }
  });
});

// DEC-208 / R-04 (2026-12-17): the affect estimate no longer shapes or decorates a set's targets, so the word
// and the why key are null on every set, a current grant included, and the estimate is not even resolved.
describe('C-P4-1: the estimate (confidenceWord and whyKey) never rides a set (DEC-208)', () => {
  beforeEach(() => {
    affectService.resolveAffect.mockResolvedValue(estimate('post-exertion-recovery', 0.9));
  });

  it('with an estimate available and a current grant: no word, no key, no estimate read', async () => {
    const p = await moodRun();
    expect(p.aims.confidenceWord).toBeNull();
    for (const t of p.tracks) expect(t.receipt.codes.whyKey).toBeNull();
    expect(JSON.stringify(p)).not.toMatch(/Coming down/);
    expect(affectService.resolveAffect).not.toHaveBeenCalled();
  });

  it('without a current grant both are null', async () => {
    noGrant();
    const p = await moodRun();
    expect(p.aims.confidenceWord).toBeNull();
    for (const t of p.tracks) expect(t.receipt.codes.whyKey).toBeNull();
  });

  it('a consent read that fails is no grant (fails closed)', async () => {
    consent.getConsentStatus.mockRejectedValue(new Error('store down'));
    const p = await moodRun();
    expect(p.aims.confidenceWord).toBeNull();
    for (const t of p.tracks) expect(t.receipt.codes.whyKey).toBeNull();
  });

  it('no estimate shaped the targets: no word, no key, and the grant is not even read', async () => {
    affectService.resolveAffect.mockResolvedValue(null);
    const p = await moodRun();
    expect(p.aims.confidenceWord).toBeNull();
    for (const t of p.tracks) expect(t.receipt.codes.whyKey).toBeNull();
    expect(consent.getConsentStatus).not.toHaveBeenCalled();
  });
});

describe('C-P4-1: the fallback paths send aims:null; the buffered Live serve sends coarse aims', () => {
  // BE-669: a model failure goes on to Spotify first; these cases are the library ladder that runs when Spotify gives nothing.
  beforeEach(() => { spotify.fetchVibeDiscovery.mockResolvedValue([]); });
  it('the deterministic fallback', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('LLM timeout'));
    // The Spotify sink delivers only spotify:track: URIs (RA-11), so the stored library must be Spotify rows.
    MusicProfile.findOne.mockReturnValue(profileQuery({
      ...profile(),
      library: profile().library.map((r, i) => ({ ...r, provider: 'spotify', id: `sp${i}ZZZZZZZZZZZZZZZZZZZ`, uri: `spotify:track:sp${i}ZZZZZZZZZZZZZZZZZZZ` })),
    }));
    const p = await moodRun();
    expect(p.fallback).toBe(true);
    expect(p.aims).toBeNull();
    for (const t of p.tracks) {
      expectCodesShape(t.receipt.codes);
      expect(t.receipt.codes.whyKey).toBeNull();
    }
  });

  it('the unfeatured fallback claims nothing', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('LLM timeout'));
    let calls = 0;
    jest.spyOn(orchestrator, 'generateV2').mockImplementation(async (args) => {
      calls += 1;
      if (calls <= 2) throw new Error('selection failed (test)');
      return REAL_GENERATE_V2(args);
    });
    // Tier 2 is the top-affinity builder, which keeps only rows of the Spotify sink's own provider.
    MusicProfile.findOne.mockReturnValue(profileQuery({
      ...profile(),
      library: profile().library.map((r, i) => ({ ...r, provider: 'spotify', id: `sp${i}ZZZZZZZZZZZZZZZZZZZ`, uri: `spotify:track:sp${i}ZZZZZZZZZZZZZZZZZZZ` })),
    }));
    const p = await moodRun({ lastActivity: 'focus' });
    expect(p.fallbackTier).toBe(2);
    for (const t of p.tracks) {
      expect(t.receipt.codes).toEqual({ kind: null, basis: null, targetBpm: null, whyKey: null, activitySource: null });
    }
  });

  it('the no-playback familiar-only path', async () => {
    User.findById.mockResolvedValue(NO_PLAYBACK);
    const p = await moodRun();
    expect(p.fallback).toBe(true);
    expect(p.aims).toBeNull();
    for (const t of p.tracks) expectCodesShape(t.receipt.codes);
  });

  // DEC-208 / R-02 (2026-12-17): the buffered Live serve is deleted with recalibrateForBand. A warm buffer is
  // never read, so it can never answer a run in place of a build.
  it('a warm Live buffer is never served: the run builds, reads no buffer, and answers unbuffered', async () => {
    shadowBufferRepo.getBuffer.mockResolvedValue({
      tracks: [{ id: 'b1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:b1ZZZZZZZZZZZZZZZZZZZZ', title: 'B', artist: 'A', recordingKey: null, receipt: { detail: 'Tuned to your heart rate' } }],
      familiar: 1, discovery: 0,
      targets: { tempoBand: 'active', cadenceLocked: false, activityDriven: true, energyCeiling: 0.7, confidenceWord: 'high', bpmCenter: 118 },
      builtAt: Date.now(),
    });
    const p = await moodRun({ liveMode: true, stableHR: 120, latestActivity: 'walking' });
    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
    expect(p.buffered).toBeUndefined();
    expect(p.tracks.map((t) => t.id)).not.toContain('b1ZZZZZZZZZZZZZZZZZZZZ');
    expect(p.aims.shapedByReadings).toBe(false);
  });
});

describe('C-P4-1: the opaque why key (stateTaxonomy, explain)', () => {
  it('every state carries a unique key both client grammars keep, which never names the state', () => {
    const keys = STATES.map((s) => s.explainTemplate.key);
    expect(new Set(keys).size).toBe(STATES.length);
    for (const s of STATES) {
      expect(s.explainTemplate.key).toMatch(CODE_KEY);
      expect(s.explainTemplate.key).toMatch(TOKEN);
      expect(s.explainTemplate.key).not.toBe(s.id);
      for (const part of s.id.split('-')) expect(s.explainTemplate.key).not.toContain(part);
    }
  });

  it('explainKeyFor answers exactly when explainFor does', () => {
    const state = byId('post-exertion-recovery');
    const good = estimate('post-exertion-recovery');
    expect(explainFor(good)).toBe(state.explainTemplate.text);
    expect(explainKeyFor(good)).toBe(state.explainTemplate.key);
    const thin = estimate('post-exertion-recovery');
    thin.axes[state.explainTemplate.claims[0]] = { value: 0.5, mass: EXPLAIN_MIN_MASS / 2 };
    expect(explainFor(thin)).toBeNull();
    expect(explainKeyFor(thin)).toBeNull();
    expect(explainKeyFor(null)).toBeNull();
    expect(explainKeyFor({ label: 'constructor' })).toBeNull();
  });
});

describe('C-P4-1: targetsBuilder publishes no estimate word (DEC-208)', () => {
  it('confidenceWordOf maps a confidence to its word, never a number', () => {
    expect(confidenceWordOf(0.3)).toBe('low');
    expect(confidenceWordOf(0.5)).toBe('medium');
    expect(confidenceWordOf(0.74)).toBe('medium');
    expect(confidenceWordOf(0.75)).toBe('high');
    expect(confidenceWordOf(1)).toBe('high');
    expect(confidenceWordOf(NaN)).toBeNull();
    expect(confidenceWordOf(undefined)).toBeNull();
  });

  // DEC-208 / R-04 (2026-12-17): buildTargets reads the choices only; the estimate never decorates it.
  it('targets carry neither confidenceWord nor explainKey, with an estimate available or not, and say no health input', async () => {
    affectService.resolveAffect.mockResolvedValue(estimate('post-exertion-recovery', 0.6));
    const t = await buildTargets({ userId: 'user-123', live: {}, moodKey: null });
    expect(t).not.toHaveProperty('confidenceWord');
    expect(t).not.toHaveProperty('explainKey');
    expect(t).toMatchObject({ healthInputs: false, healthShaped: false });
    expect(affectService.resolveAffect).not.toHaveBeenCalled();
    affectService.resolveAffect.mockResolvedValue(null);
    const u = await buildTargets({ userId: 'user-123', live: {}, moodKey: null });
    expect(u).not.toHaveProperty('confidenceWord');
    expect(u).not.toHaveProperty('explainKey');
  });
});

describe('C-P4-1: the committed v2 fixture is a real payload of this wire (RA-75)', () => {
  let fixture;
  beforeAll(() => { fixture = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')); });
  const keysOf = (o) => Object.keys(o).sort();

  it('the fixture satisfies the client grammars', () => {
    expect(Array.isArray(fixture.tracks)).toBe(true);
    expect(fixture.tracks.length).toBeGreaterThan(0);
    for (const t of fixture.tracks) expectCodesShape(t.receipt.codes);
    expectAimsShape(fixture.aims);
    expect(fixture.tracks.some((t) => t.receipt.codes.kind === 'discovery')).toBe(true);
  });

  it('the live main-path payload has the fixture\'s shape, key for key', async () => {
    affectService.resolveAffect.mockResolvedValue(null);
    MusicProfile.findOne.mockReturnValue(profileQuery({
      ...profile(),
      library: profile().library.map((r, i) => ({ ...r, provider: 'spotify', id: `sp${i}ZZZZZZZZZZZZZZZZZZZ`, uri: `spotify:track:sp${i}ZZZZZZZZZZZZZZZZZZZ` })),
    }));
    const p = await moodRun({ lastActivity: 'focus' });
    // Regenerating the fixture is deliberate: WRITE_PLAYLIST_READY_V2_FIXTURE=1 writes this very payload.
    if (process.env.WRITE_PLAYLIST_READY_V2_FIXTURE === '1') {
      fs.writeFileSync(FIXTURE, `${JSON.stringify(p, null, 2)}\n`);
      fixture = p;
    }
    expect(keysOf(p)).toEqual(keysOf(fixture));
    expect(keysOf(p.aims)).toEqual(keysOf(fixture.aims));
    expect(keysOf(p.tracks[0])).toEqual(keysOf(fixture.tracks[0]));
    expect(keysOf(p.tracks[0].receipt.codes)).toEqual(keysOf(fixture.tracks[0].receipt.codes));
    const discovery = p.tracks.find((t) => t.receipt.codes.kind === 'discovery');
    const fixtureDiscovery = fixture.tracks.find((t) => t.receipt.codes.kind === 'discovery');
    expect(keysOf(discovery.receipt)).toEqual(keysOf(fixtureDiscovery.receipt));
    // The coarse codes and the track codes are fixed by the inputs; the scalars move with the hour
    // (translate's wind-down), so only their presence is compared above.
    for (const k of COARSE) expect(p.aims[k]).toEqual(fixture.aims[k]);
    expect(discovery.receipt.codes).toEqual(fixtureDiscovery.receipt.codes);
  });
});
