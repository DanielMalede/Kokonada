'use strict';

// Pins for the resilience audit of #362 (RA-1, RA-2, RA-3, RA-4, RA-7): the one-slot waiting run
// (C-P2-2, RA-66) and the Live buffer (C-P4-1). The leaf-fake setup is playlistWireV2.test.js's,
// verbatim: the REAL handler, generation view, selection core, targets builder and regulator run;
// only leaf I/O is faked.

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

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
const musicProfileView = require('../app/services/musicProfileView');
const musicProfileService = require('../app/services/musicProfileService');
const handler = require('../app/sockets/biometricHandler');

const {
  generateAndEmitPlaylist, registerBiometricHandler,
  _resetDebounceState, _settleDiscoveryRefreshes, _debounceMap,
} = handler;

const REAL_RESOLVE_AFFECT  = jest.requireActual('../app/services/biosonic/affectService').resolveAffect;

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
const flush  = () => new Promise((r) => setImmediate(r));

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

const serveLedger = require('../app/services/ledger/serveLedger');

// A deterministic settle signal: the socket's runs are over when no run holds the lock and no run
// waits in the slot. A run frees the lock only after its ready emit landed (the finally awaits it),
// and a waiting run takes the lock synchronously when it starts, so this state is terminal. The
// iteration cap is a failsafe against a wedge, not a wait the assertion depends on.
async function settled(state) {
  for (let i = 0; i < 2000 && (state.generating || state.waitingRun); i += 1) {
    await new Promise((r) => setTimeout(r, 1));
  }
  expect(state.generating).toBe(false);
  expect(state.waitingRun ?? null).toBeNull();
}
async function until(cond) {
  for (let i = 0; i < 2000 && !cond(); i += 1) await new Promise((r) => setTimeout(r, 1));
  expect(cond()).toBe(true);
}

describe('RA-1: a same-reqId building retry after the run dropped an unadmitted note joins the run', () => {
  // R-24 (2026-12-17): the door no longer holds a note, so there is nothing to drop; the retry still joins.
  it('one answer for reqId 1, and buildEmotionPlaylist runs once, with no note', async () => {
    noGrant();
    let releaseToken;
    spotify.getValidToken.mockReturnValueOnce(new Promise((r) => { releaseToken = r; }));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A], textPrompt: 'feeling tense' });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await until(() => spotify.getValidToken.mock.calls.length > 0);
    expect(state.lastTextPrompt).toBe(''); // the door never held it

    // The client's building retry: the SAME reqId, no emotion_update (socketClient.ts).
    socket._trigger('request_playlist', { reqId: 1 });
    expect(state.waitingRun ?? null).toBeNull();

    releaseToken('spotify-access-token');
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([1]);
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    expect(geminiEngine.buildEmotionPlaylist.mock.calls[0][0]).not.toHaveProperty('textPrompt');
    expect(JSON.stringify(geminiEngine.buildEmotionPlaylist.mock.calls[0][0])).not.toContain('feeling tense');
  });

  it('a withdrawal mid-run clears the note, and the same-reqId retry still joins', async () => {
    let releaseToken;
    spotify.getValidToken.mockReturnValueOnce(new Promise((r) => { releaseToken = r; }));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A], textPrompt: 'feeling tense' });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await until(() => spotify.getValidToken.mock.calls.length > 0);
    handler.withholdSocketBiometrics(socket.id);
    expect(state.lastTextPrompt).toBe('');

    socket._trigger('request_playlist', { reqId: 1 });
    releaseToken('spotify-access-token');
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([1]);
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
  });

  it('after the run dropped the note, a NEWER reqId with no emotion_update is the same intent and joins', async () => {
    noGrant();
    let releaseToken;
    spotify.getValidToken.mockReturnValueOnce(new Promise((r) => { releaseToken = r; }));
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A], textPrompt: 'feeling tense' });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await until(() => spotify.getValidToken.mock.calls.length > 0);
    socket._trigger('request_playlist', { reqId: 2 });
    releaseToken('spotify-access-token');
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([2]);
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
  });
});

describe('RA-2: a run superseded by a live waiting run records no serve side effects', () => {
  it('PlaylistSession.create once, with the newer taps; one ledger write; the superseded run emits no ready', async () => {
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
    releaseUser(SPOTIFY_USER);
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([2]);
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(PlaylistSession.create.mock.calls[0][0].emotionTaps).toEqual([TAP_B]);
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
  });

  it('the deterministic fallback ready point skips them too', async () => {
    let releaseUser;
    User.findById.mockReturnValueOnce(new Promise((r) => { releaseUser = r; }));
    geminiEngine.buildEmotionPlaylist.mockRejectedValueOnce(new Error('LLM timeout'));
    spotify.fetchVibeDiscovery.mockResolvedValue([]); // BE-669: Spotify gives nothing, so it is the deterministic fallback's ready point
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await flush();
    socket._trigger('emotion_update', { taps: [TAP_B] });
    socket._trigger('request_playlist', { reqId: 2 });
    releaseUser(SPOTIFY_USER);
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([2]);
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(PlaylistSession.create.mock.calls[0][0].emotionTaps).toEqual([TAP_B]);
  });

  it('the no-playback familiar-only ready point skips them too', async () => {
    let releaseUser;
    User.findById.mockReturnValueOnce(new Promise((r) => { releaseUser = r; }));
    User.findById.mockResolvedValue(NO_PLAYBACK);
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 1 });
    const state = _debounceMap.get(socket.id);
    await flush();
    socket._trigger('emotion_update', { taps: [TAP_B] });
    socket._trigger('request_playlist', { reqId: 2 });
    releaseUser(NO_PLAYBACK);
    await settled(state);

    expect(ready(socket).map((p) => p.reqId)).toEqual([2]);
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(PlaylistSession.create.mock.calls[0][0].emotionTaps).toEqual([TAP_B]);
  });
});

describe('RA-3: a request back to the running intent clears the waiting slot', () => {
  it('A, B, A mid-run → one generation, ready reqIds [3]', async () => {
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
    socket._trigger('emotion_update', { taps: [TAP_A] });
    socket._trigger('request_playlist', { reqId: 3 });
    releaseUser(SPOTIFY_USER);
    await settled(state);

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    expect(ready(socket).map((p) => p.reqId)).toEqual([3]);
  });
});

describe('RA-4: the waiting run starts without the ending run awaiting it', () => {
  it('the first run settles while the waiting run\'s body hangs', async () => {
    let releaseUser;
    User.findById.mockReturnValueOnce(new Promise((r) => { releaseUser = r; }));
    let profileReads = 0;
    let releaseProfile;
    const hung = new Promise((r) => { releaseProfile = r; });
    MusicProfile.findOne.mockImplementation(() => {
      profileReads += 1;
      return profileReads === 1 ? profileQuery(profile()) : { lean: () => hung };
    });
    const socket = makeSocket();
    const state = makeState({ lastEmotionTaps: [TAP_A], lastReqId: 1 });

    let firstSettled = false;
    generateAndEmitPlaylist(socket, 'emotion', state).then(() => { firstSettled = true; });
    await flush();
    state.lastEmotionTaps = [TAP_B];
    state.lastReqId = 2;
    await generateAndEmitPlaylist(socket, 'emotion', state); // waits in the slot
    expect(state.waitingRun).toEqual({ trigger: 'emotion' });

    releaseUser(SPOTIFY_USER);
    await until(() => profileReads === 2); // the waiting run started and hangs on its profile read
    for (let i = 0; i < 20 && !firstSettled; i += 1) await flush();
    expect(firstSettled).toBe(true);
    expect(state.generating).toBe(true); // the waiting run holds the lock

    // The waiting run is ended here, so its 30 s wall clock does not fire inside a later suite.
    releaseProfile(profile());
    await settled(state);
  });
});

// DEC-208 / R-02 (2026-12-17): the Live buffer was warmed by heart-rate runs, which are gone. No run writes it,
// so no estimate field (or anything else) can reach it, a heart-rate run with an estimate available included.
describe('RA-7: no run writes the Live buffer, so no estimate field can reach it', () => {
  it('a run on the old heart trigger, with an estimate available, answers and never calls setBuffer', async () => {
    affectService.resolveAffect.mockResolvedValue(estimate('post-exertion-recovery', 0.9));
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'heart', makeState({ stableHR: 137, latestActivity: 'walking', lastReqId: 4 }));
    await flush();

    expect(ready(socket)).toHaveLength(1);
    expect(shadowBufferRepo.setBuffer).not.toHaveBeenCalled();
  });
});
