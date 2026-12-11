'use strict';

process.env.NODE_ENV       = 'test';
// These tests pin the automatic Live serve, which BIOMETRIC_AUTO_SWAP keeps restorable (off by default
// since the owner's III.3 ruling of 2026-12-11); tests/biometricTapToChange.test.js pins the default.
process.env.BIOMETRIC_AUTO_SWAP = 'true';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

// ── Mocks ─────────────────────────────────────────────────────────────────────

jest.mock('../app/models/User', () => ({
  findById: jest.fn(),
}));

jest.mock('../app/models/MusicProfile', () => ({
  findOne: jest.fn(),
}));

jest.mock('../app/models/BiometricLog', () => ({
  find: jest.fn(),
}));

jest.mock('../app/models/PlaylistSession', () => ({
  create:         jest.fn().mockResolvedValue({}),
  find:           jest.fn(),
  countDocuments: jest.fn().mockResolvedValue(0),
}));

jest.mock('../app/models/MedicalProfile', () => ({
  findOne: jest.fn().mockResolvedValue(null),
}));
jest.mock('../app/utils/biometricAudit', () => ({
  logBiometricAccess: jest.fn(),
  auditedDecrypt: jest.fn(),
}));

jest.mock('../app/services/spotify', () => ({
  getValidToken:        jest.fn(),
  getRecommendations:   jest.fn(),
  fetchVibeDiscovery:   jest.fn(),
  getArtistsGenres:     jest.fn(),
  artistGenresAvailable: jest.fn(() => true),
  markDiscoveryUnavailable: jest.fn(),
}));

jest.mock('../app/services/youtube', () => ({
  getValidToken:         jest.fn(),
  searchRecommendations: jest.fn(),
}));

jest.mock('../app/services/geminiEngine', () => ({
  buildEmotionPlaylist:    jest.fn(),
  adjustBiometricPlaylist: jest.fn(),
  critiqueTrackVibe:       jest.fn(),
}));

jest.mock('../app/services/playlistMixer', () => ({
  personalizeWhitelist: jest.fn(),
  generateFallbackPlaylist: jest.fn().mockReturnValue([{ id: 'lib-1' }, { id: 'lib-2' }]),
}));

jest.mock('../app/services/features/featureService', () => ({
  hydrate: jest.fn(),
  enqueueHydration: jest.fn().mockResolvedValue({ queued: true }),
}));

jest.mock('../app/services/generation/orchestrator', () => ({
  generateV2: jest.fn(async () => ({
    familiar:  [{ id: 'lib-1', name: 'Familiar 1' }],
    discovery: [{ id: 'd1', name: 'Discovery 1' }, { id: 'd2', name: 'Discovery 2' }],
    merged:    [{ id: 'lib-1', name: 'Familiar 1' }, { id: 'd1', name: 'Discovery 1' }, { id: 'd2', name: 'Discovery 2' }],
    telemetry: { poolSize: 3, afterFilters: 3, relaxLevel: 0, stageMs: { total: 5 } },
    targets:   { bpmCenter: 120 },
  })),
  buildTargets: jest.fn(async () => ({ bpmCenter: 120 })),
}));

// W4-016: the personal-baseline source for hrRatio on the HR branch. Defaulted to null
// (no cached baseline) so every pre-existing test in this file — none of which mocked this
// module before W4-016 — stays byte-identical unless a test opts in.
jest.mock('../app/services/biosonic/baselines', () => ({
  peekBaselines: jest.fn(),
}));

// W4-D72: the live lane's night history. Defaulted to [] in beforeEach (no consolidated nights),
// so every pre-existing pin in this file keeps forwarding the empty sleep shape it always did.
jest.mock('../app/repositories/sleepHistoryRepo', () => ({
  readNightHistory: jest.fn(),
}));

// W4-011: only the DISPATCH is mocked. `feedbackDisabled` stays real so the S11 kill-switch pins
// below exercise the actual env read, and the play window / boundary modules stay real so these
// pins prove the WIRING rather than a mock talking to a mock.
jest.mock('../app/services/learning/rewardDispatch', () => {
  const actual = jest.requireActual('../app/services/learning/rewardDispatch');
  return { ...actual, dispatchReward: jest.fn(async () => ({ dispatched: true })) };
});

jest.mock('../app/services/discovery/discoveryFetch', () => ({
  vectorDiscoveryFetch: jest.fn(async () => []),
}));

jest.mock('../app/services/discovery/captionService', () => ({
  captionDiscovery: jest.fn(async () => new Map()),
}));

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

// W4-009: the taxonomy-state adapter is mocked so the WIRING (does a reported regime change
// trigger recalibrateForBand?) can be pinned in isolation from the affect engine's own math,
// which affectEngine.test.js / liveStateAdapter.test.js already cover in depth. Defaulted to a
// no-op result in the shared beforeEach below so the other ~150 pre-existing pins in this file —
// none of which know this adapter exists — stay byte-for-byte unaffected.
jest.mock('../app/agents/runtime/physiology/liveStateAdapter', () => ({ onlineUpdate: jest.fn() }));

// Error monitor — mocked so a test can assert a swallowed generateV2 failure is reported (captured),
// not silently dropped. The real captureException is a no-op without a DSN, so this changes no behavior.
jest.mock('../app/config/sentry', () => ({
  initSentry:       jest.fn(),
  getSentry:        jest.fn(() => null),
  captureException: jest.fn(),
  scrubEvent:       jest.fn((e) => e),
}));

// Cross-platform translation (serve-time Spotify playback resolution). ONLY translateToSpotify is
// mocked so a test can drive a youtube→spotify resolution deterministically; the pure helpers
// (cleanYouTubeArtist / parseYouTubeTitle) stay REAL because trackIdentity.canonicalKey depends on
// them. Default = passthrough of the input tracks, which matches the real service's effective
// behavior for the native-Spotify fixtures the other tests use (their searchTrackUri is unmocked →
// every lookup misses → merged is left unchanged).
jest.mock('../app/services/crossPlatform', () => ({
  ...jest.requireActual('../app/services/crossPlatform'),
  translateToSpotify: jest.fn(async (tracks) => ({ tracks, translated: 0, missed: 0 })),
}));

// The anonymous, cross-user discovery catalog. Mocked so a test can assert the serve path NEVER
// caches a resolved spotify: URI back onto it (ADR-0011 containment / ADR-0010 Discovery ⊥ Resolver).
jest.mock('../app/repositories/trackCatalogRepo', () => ({
  updateResolvedUris:    jest.fn(async () => ({ updated: 0 })),
  invalidateResolvedUri: jest.fn(async () => ({ invalidated: false })),
  upsertMany:            jest.fn(async () => ({ upserted: 0 })),
  getMany:               jest.fn(async () => new Map()),
}));

// W4-D07: gives the mock the REAL adapter's shape — including `recordedAt`, derived from
// `raw.startTimeLocal` exactly the way `fromGarmin` does — rather than omitting the field
// outright. Every fixture in this file that does not set `startTimeLocal` gets `recordedAt:
// undefined`, byte-identical to before (handleBiometricReading's pass-through path for a
// caller with no usable device timestamp — see W4-003), so none of this file's ~150 existing
// pins change behaviour. A fixture that DOES set `startTimeLocal` — including a garbage one —
// now exercises the same `new Date(...)` conversion the real adapter performs, closing the
// divergence: this mock could never before prove an unparseable provider timestamp is
// rejected end-to-end, because the field it would be rejected ON did not exist.
// OPS-587: generation reads musicProfileView.withoutSpotifyTaste (after withoutYoutube), real by default. The library-fallback
// blocks below switch it to a pass-through (readStoredLibraryAsIs) to keep pinning the fallback
// ladder's mechanics on a stored library — a rung the real view leaves empty for every account
// since no profile is built from Spotify data and YouTube rows are stripped (BE-312).
jest.mock('../app/services/musicProfileView', () => {
  const real = jest.requireActual('../app/services/musicProfileView');
  return { ...real, withoutSpotifyTaste: jest.fn(real.withoutSpotifyTaste) };
});

jest.mock('../app/services/wearable/adapter', () => ({
  normalize: jest.fn((source, raw) => {
    const KNOWN = ['garmin', 'apple_watch', 'fitbit'];
    if (!KNOWN.includes(source)) throw new Error(`Unknown wearable source: ${source}`);
    const ACTIVITY_MAP = { 0: 'resting', 1: 'running', 2: 'cycling', 5: 'swimming', 6: 'walking', 13: 'strength_training' };
    return {
      heartRate: raw.heartRate,
      activity:  raw.activity || ACTIVITY_MAP[raw.activityType] || 'running',
      source,
      recordedAt: raw.startTimeLocal !== undefined ? new Date(raw.startTimeLocal) : undefined,
    };
  }),
}));

// Art.9 consent gate for the socket biometric_push path (audit H-9 follow-up) — default granted so
// the pipeline tests are transparent to the gate; also keeps the real (mongoose) consent service out.
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus:       jest.fn().mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false }),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));

const User            = require('../app/models/User');
const MusicProfile    = require('../app/models/MusicProfile');
const BiometricLog    = require('../app/models/BiometricLog');
const MedicalProfile  = require('../app/models/MedicalProfile');
const { logBiometricAccess } = require('../app/utils/biometricAudit');
const PlaylistSession = require('../app/models/PlaylistSession');
const spotify         = require('../app/services/spotify');
const youtube         = require('../app/services/youtube');
const geminiEngine    = require('../app/services/geminiEngine');
const playlistMixer   = require('../app/services/playlistMixer');

const shadowBufferRepo = require('../app/repositories/shadowBufferRepo');
const liveStateAdapter = require('../app/agents/runtime/physiology/liveStateAdapter');
const captionService   = require('../app/services/discovery/captionService');
const crossPlatform    = require('../app/services/crossPlatform');
const trackCatalogRepo = require('../app/repositories/trackCatalogRepo');
const baselines        = require('../app/services/biosonic/baselines');
const sleepHistoryRepo = require('../app/repositories/sleepHistoryRepo');
const musicProfileView = require('../app/services/musicProfileView');

// See the musicProfileView mock above: these blocks pin the library-fallback ladder on a stored
// library, so that view passes the profile through for them and is restored to the real one after.
function readStoredLibraryAsIs() {
  const real = jest.requireActual('../app/services/musicProfileView').withoutSpotifyTaste;
  beforeEach(() => musicProfileView.withoutSpotifyTaste.mockImplementation((p) => p));
  afterEach(() => musicProfileView.withoutSpotifyTaste.mockImplementation(real));
}

const {
  registerBiometricHandler,
  generateAndEmitPlaylist,
  recalibrateForBand,
  resolveBiometricContext,
  _debounceMap,
  _resetDebounceState,
  _settleDiscoveryRefreshes,
} = require('../app/sockets/biometricHandler');

// W4-D06: the streaming lane arms a 60 s debounce timer and several blocks here leave one armed.
// `--forceExit` used to hide that; the callback outlived this suite and fired inside a LATER one
// in the same in-band run. `_resetDebounceState()` releases then clears in one step —
// jest/globalTeardown.js is the run-level guard that makes a regression a non-zero exit.
// BE-231 RA-1 (resilience RA-6): every live_mode emit that turns Live on starts a background
// discovery-cache refresh against this file's shared mocks. Each one is awaited here, inside the test
// that started it (a socket that disconnected included), so none settles inside the next test.
afterEach(async () => {
  await _settleDiscoveryRefreshes();
  _resetDebounceState();
});

// ── Fixtures ───────────────────────────────────────────────────────────────────

function makeMusicProfile(overrides = {}) {
  return {
    userId: 'user-123',
    restingHeartRate: 60,
    tempoBaseline: 120,
    energy: 0.6,
    valence: 0.5,
    topGenres: ['pop', 'electronic'],
    topArtists: ['Artist A'],
    genreSet: ['pop', 'electronic'],
    knownArtistIds: ['artist-a'],
    library: [
      { id: 'lib-1', provider: 'spotify', tempo: 120, energy: 0.6, valence: 0.5, acousticness: 0.2, genres: ['pop'], artist: 'Artist A' },
      { id: 'lib-2', provider: 'spotify', tempo: 125, energy: 0.65, valence: 0.55, acousticness: 0.15, genres: ['electronic'], artist: 'Artist B' },
    ],
    ...overrides,
  };
}

// MusicProfile.findOne returns a Mongoose Query: it is awaited directly in the
// HR-resolver path and chained .lean() in the generation path (the .lean() keeps
// hydrated subdocuments out of candidatePool's JSON.stringify → prevents the heap
// OOM). This stub honours both usages, mirroring a real Query.
function musicProfileQuery(value) {
  const query = Promise.resolve(value);
  query.lean = () => Promise.resolve(value);
  return query;
}

const SPOTIFY_USER = {
  _id: 'user-123',
  spotifyToken:      { blob: 'encrypted-spotify' },
  youtubeMusicToken: null,
  getToken: jest.fn(),
  save:     jest.fn().mockResolvedValue(true),
};

const YOUTUBE_USER = {
  _id: 'user-123',
  spotifyToken:      null,
  youtubeMusicToken: { blob: 'encrypted-youtube' },
  getToken: jest.fn(),
  save:     jest.fn().mockResolvedValue(true),
};

const BOTH_PROVIDERS_USER = {
  _id: 'user-123',
  spotifyToken:      { blob: 'encrypted-spotify' },
  youtubeMusicToken: { blob: 'encrypted-youtube' },
  getToken: jest.fn(),
  save:     jest.fn().mockResolvedValue(true),
};

const AI_PARAMS = {
  target_bpm: 128, target_energy: 0.8, target_valence: 0.7,
  target_acousticness: 0.1, seed_genres: ['electronic'], seed_artists: [],
};

const DISCOVERY_TRACKS = [
  { id: 'd1', name: 'Discovery 1' },
  { id: 'd2', name: 'Discovery 2' },
];

const FAMILIAR_TRACKS  = [{ id: 'lib-1', name: 'Familiar 1' }];
const MERGED_TRACKS    = [...FAMILIAR_TRACKS, ...DISCOVERY_TRACKS];

function makeMixedPlaylist() {
  return { familiar: FAMILIAR_TRACKS, discovery: DISCOVERY_TRACKS, merged: MERGED_TRACKS };
}

// ── Socket mock ────────────────────────────────────────────────────────────────

function makeSocket(userId = 'user-123') {
  const handlers = {};
  return {
    id: `socket-${userId}-${Math.random()}`,
    data: { user: { _id: userId } },
    emit: jest.fn(),
    on:   (event, fn) => { handlers[event] = fn; },
    _trigger: (event, payload) => handlers[event]?.(payload),
  };
}

// ── State helper (mirrors biometricHandler internal state shape) ───────────────

function makeState(overrides = {}) {
  return {
    stableHR:         80,
    pendingHR:        null,
    latestActivity:   'running',
    timer:            null,
    consecutiveSkips: 0,
    lastEmotionTaps:  [],
    lastTextPrompt:   '',
    ...overrides,
  };
}

// ── Setup ──────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();

  User.findById.mockResolvedValue(SPOTIFY_USER);
  MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile()));
  spotify.getValidToken.mockResolvedValue('spotify-access-token');
  spotify.getRecommendations.mockResolvedValue(DISCOVERY_TRACKS);
  spotify.fetchVibeDiscovery.mockResolvedValue(DISCOVERY_TRACKS);
  spotify.getArtistsGenres.mockResolvedValue({});
  geminiEngine.adjustBiometricPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY_TRACKS });
  geminiEngine.buildEmotionPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY_TRACKS });
  geminiEngine.critiqueTrackVibe.mockImplementation(async ({ tracks }) => tracks);
  baselines.peekBaselines.mockResolvedValue(null);
  sleepHistoryRepo.readNightHistory.mockResolvedValue([]);
  playlistMixer.personalizeWhitelist.mockImplementation((tracks) => tracks);
  BiometricLog.find.mockReturnValue({ sort: () => ({ limit: () => Promise.resolve([]) }) });
  PlaylistSession.countDocuments.mockResolvedValue(0); // default: no repeat → normal mode
  MedicalProfile.findOne.mockResolvedValue(null);
  shadowBufferRepo.getBuffer.mockResolvedValue(null); // default: cold buffer
  shadowBufferRepo.setBuffer.mockResolvedValue(true);
  // W4-009 default: no carried posterior / no regime change, matching a Redis-down or freshly
  // cold-started user — every existing pin in this file is transparent to this by construction.
  liveStateAdapter.onlineUpdate.mockResolvedValue({
    ok: false, transitioned: false, from: null, to: null, band: null, regimeChanged: false,
  });
  captionService.captionDiscovery.mockResolvedValue(new Map());
  delete process.env.DISCOVERY_CAPTION_LLM; // caption path OFF by default (dark launch)
  mockRecentSessions([]);
});

function mockBiometricLogs(logs) {
  BiometricLog.find.mockReturnValue({ sort: () => ({ limit: () => Promise.resolve(logs) }) });
}

// Chainable session-query mock supporting BOTH cooldown reads:
//   recentTrackCooldown: find().sort().limit().select().lean()
//   recentMoodCooldown:  find().sort().select().lean()  (no .limit())
function mockRecentSessions(sessions) {
  const chain = {
    sort:   () => chain,
    limit:  () => chain,
    select: () => chain,
    lean:   () => Promise.resolve(sessions),
  };
  PlaylistSession.find.mockReturnValue(chain);
}

// ── toClientTrack — mix-receipt (Wave 2.8 payload; cover now sourced from the SDK) ──

describe('toClientTrack — receipt (no imageUrl)', () => {
  const { toClientTrack } = require('../app/sockets/biometricHandler');

  it('does NOT attach an imageUrl field — the Now Playing cover is resolved client-side from the App Remote SDK', () => {
    const t = {
      id: 's1', uri: 'spotify:track:s1', name: 'Song', artists: [{ name: 'A' }],
      album: { images: [{ url: 'https://img/cover', width: 640 }, { url: 'https://img/small', width: 64 }] },
    };
    const c = toClientTrack(t, 'spotify', { trigger: 'emotion', params: { target_bpm: 128 } });
    expect(c).not.toHaveProperty('imageUrl');
  });

  // OPS-587 (DEC-202 FK-B2-2): no receipt carries the familiar kind; a library track's receipt has
  // no label at all (playlistReady.contract.test.js pins every ready path).
  it('receipt.label is "New discovery" for a discovery track, and a library track carries no label', () => {
    const disc = toClientTrack({ id: 'd1', uri: 'spotify:track:d1', isDiscovery: true }, 'spotify', { trigger: 'emotion' });
    const fam  = toClientTrack({ id: 'f1', uri: 'spotify:track:f1' }, 'spotify', { trigger: 'emotion' });
    expect(disc.receipt.label).toBe('New discovery');
    expect(fam.receipt).not.toHaveProperty('label');
    expect(fam.receipt.detail).toContain('mood');
  });

  it('receipt.detail reflects the mood trigger and the target BPM from aiResult.params', () => {
    const c = toClientTrack({ id: 'x', uri: 'spotify:track:x' }, 'spotify', { trigger: 'emotion', params: { target_bpm: 128 } });
    expect(c.receipt.detail).toContain('mood');
    expect(c.receipt.detail).toContain('128');
  });

  it('receipt.detail reflects a heart/biometric trigger', () => {
    const c = toClientTrack({ id: 'y', uri: 'spotify:track:y' }, 'spotify', { trigger: 'biometric', params: { target_bpm: 96 } });
    expect(c.receipt.detail).toContain('heart');
  });
});

// ── toClientTrack — recordingKey passthrough (Phase 2 self-heal reporting) ──
// A discovery track carries its native recordingKey (youtube:<id>) so the client can
// report a playback failure for THAT catalog entry; a familiar track has none → null.

describe('toClientTrack — recordingKey passthrough', () => {
  const { toClientTrack } = require('../app/sockets/biometricHandler');

  it('carries a discovery track\'s recordingKey through to the client payload', () => {
    const c = toClientTrack({ id: 'd1', uri: 'spotify:track:d1', recordingKey: 'youtube:abc', isDiscovery: true }, 'spotify', { trigger: 'emotion' });
    expect(c.recordingKey).toBe('youtube:abc');
  });

  it('emits recordingKey:null for a familiar track that has none', () => {
    const c = toClientTrack({ id: 'f1', uri: 'spotify:track:f1' }, 'spotify', { trigger: 'emotion' });
    expect(c.recordingKey).toBeNull();
  });
});

// ── buildReceipt — discovery caption ─────────────────────────────────────────
// A DISCOVERY track carrying an LLM caption emits receipt.caption. The deterministic
// anchor is GONE (Step 4) — a stray anchor field is never surfaced. Familiar tracks never get a caption.

describe('toClientTrack — receipt.caption (discovery caption)', () => {
  const { toClientTrack } = require('../app/sockets/biometricHandler');

  it('emits receipt.caption for a discovery track that carries a caption', () => {
    const c = toClientTrack(
      { id: 'd1', uri: 'spotify:track:d1', isDiscovery: true, caption: 'A slow, smoky burner' },
      'spotify', { trigger: 'emotion' });
    expect(c.receipt.caption).toBe('A slow, smoky burner');
  });

  it('trims the caption and omits an empty/whitespace one', () => {
    const c = toClientTrack(
      { id: 'd1', uri: 'spotify:track:d1', isDiscovery: true, caption: '   ' },
      'spotify', { trigger: 'emotion' });
    expect(c.receipt).not.toHaveProperty('caption');
  });

  it('never emits an anchor: a discovery track carrying a legacy anchor field surfaces only the caption', () => {
    const c = toClientTrack(
      { id: 'd1', uri: 'spotify:track:d1', isDiscovery: true, caption: 'Bright and driving', anchor: { title: 'Song', artist: 'Someone' } },
      'spotify', { trigger: 'emotion' });
    expect(c.receipt.caption).toBe('Bright and driving');
    expect(c.receipt).not.toHaveProperty('anchor');
  });

  it('a familiar track never receives a caption even if one is set', () => {
    const c = toClientTrack(
      { id: 'f1', uri: 'spotify:track:f1', caption: 'should be ignored' },
      'spotify', { trigger: 'emotion' });
    expect(c.receipt).not.toHaveProperty('caption');
  });
});

// ── toClientTrack — Spotify-URI reconstruction guard (recordingKey-shaped ids) ──
// The URI rebuild must fire ONLY from a bare track id. A discovery candidate carries an
// `id` = the FULL recordingKey (spotify:<trackId>) — already colon-bearing; rebuilding it
// would mint a malformed `spotify:track:spotify:<trackId>`. The guard drops it to null.

describe('toClientTrack — Spotify-URI reconstruction guard (recordingKey-shaped ids)', () => {
  const { toClientTrack } = require('../app/sockets/biometricHandler');

  it('drops a colon-bearing id with no uri instead of minting spotify:track:spotify:<id>', () => {
    const c = toClientTrack({ id: 'spotify:abc', provider: 'spotify' }, 'spotify', { trigger: 'emotion' });
    expect(c).toBeNull();
  });

  it('still reconstructs spotify:track:<id> from a normal bare id with no uri (regression)', () => {
    const c = toClientTrack({ id: 'abc' }, 'spotify', { trigger: 'emotion' });
    expect(c).toMatchObject({ id: 'abc', uri: 'spotify:track:abc' });
  });
});

// ── generateAndEmitPlaylist — biometric trigger ───────────────────────────────

describe('generateAndEmitPlaylist — biometric trigger', () => {
  it('calls adjustBiometricPlaylist with musicProfile and heartRate', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 95 }));

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({
        musicProfile: expect.objectContaining({ userId: 'user-123' }),
        biometric:    expect.objectContaining({ heartRate: 95 }),
        fetchTracks:  expect.any(Function),
      })
    );
  });

  it('emits playlist_ready with normalized merged tracks and trigger=biometric', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call[1].trigger).toBe('biometric');
    expect(call[1].tracks).toHaveLength(MERGED_TRACKS.length);
    // Library/discovery fixtures carry only id+name; the pipeline reconstructs the
    // Spotify uri from the id and maps name → title.
    expect(call[1].tracks[0]).toMatchObject({ id: 'lib-1', uri: 'spotify:track:lib-1', title: 'Familiar 1' });
    expect(call[1].tracks.every(t => typeof t.uri === 'string')).toBe(true);
  });

  it('every emitted track carries a real mix-receipt and NO imageUrl (cover comes from the SDK player state)', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    // No Web-API album-art fetch happens at all — the dead /v1/tracks path is gone.
    expect(spotify.getTracksByIds).toBeUndefined();
    // Every emitted track carries a mix-receipt derived from real signals (isDiscovery + trigger/params)…
    // (OPS-587: only a discovery track carries a label, and it is 'New discovery'.)
    expect(call[1].tracks.every(t => t.receipt && typeof t.receipt === 'object')).toBe(true);
    expect(call[1].tracks.every(t => t.receipt.label === undefined || t.receipt.label === 'New discovery')).toBe(true);
    expect(call[1].tracks[0].receipt.detail).toContain('mood');
    // …and none carries an imageUrl — the cover is resolved on-device from App Remote.
    expect(call[1].tracks.every(t => !('imageUrl' in t))).toBe(true);
  });

  it('passes familiar and discovery counts in playlist_ready', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({
      familiar:  FAMILIAR_TRACKS.length,
      discovery: DISCOVERY_TRACKS.length,
    }));
  });

  it('routes generation through orchestrator.generateV2 with the LLM aiParams (the flip)', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(orchestrator.generateV2).toHaveBeenCalledWith(
      expect.objectContaining({ aiParams: AI_PARAMS })
    );

  });

  it('passes crossPlatform=true to generateV2 when playing on Spotify with a token (familiar YouTube tracks get translated, not dropped)', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(orchestrator.generateV2).toHaveBeenCalledWith(
      expect.objectContaining({ crossPlatform: true })
    );
  });

  it('uses Spotify provider when user has Spotify token', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(spotify.getValidToken).toHaveBeenCalled();
    expect(youtube.getValidToken).not.toHaveBeenCalled();
  });
});

// ── generateAndEmitPlaylist — Spotify resolver never recontaminates the catalog ─
// A Spotify-connected user's serve-time translation resolves youtube: discovery tracks to playable
// spotify: URIs for THIS playback (correct, and must stay). That resolution is per-user + market-
// specific and must NEVER be written back onto the anonymous cross-user TrackCatalog: persisting a
// resolved spotify: URI re-introduces Spotify Content into the shared corpus (ADR-0011 containment /
// ADR-0010 Discovery ⊥ Runtime-Resolver), where the leak monitor counts it and the purge deletes the
// whole row. youtube: discovery tracks therefore re-resolve on every serve, exactly like mbid: ones.
// OPS-587 (DEC-194 item 137): the server builds no taste profile from Spotify data (Spotify
// Developer Policy §III.13), and a profile stored before that is read through
// withoutSpotifyTaste (musicProfileView, after withoutYoutube), so no stored Spotify row, genre, artist or artist id reaches
// any generation step.
describe('generateAndEmitPlaylist — no Spotify-derived taste reaches generation (OPS-587)', () => {
  const spotifyTasteProfile = () => makeMusicProfile({
    topGenres: ['spsentinelgenre'], topArtists: ['SPSENTINEL Artist'], genreSet: ['spsentinelgenre'], knownArtistIds: ['spart-sentinel'],
    library: [{ id: 'sp-lib-1', provider: 'spotify', uri: 'spotify:track:sp-lib-1', genres: ['spsentinelgenre'], artist: 'SPSENTINEL Artist', artistIds: ['spart-sentinel'] }],
  });

  it.each(['biometric', 'emotion'])('the %s run hands every step an empty taste', async (trigger) => {
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(spotifyTasteProfile()));
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, trigger, makeState({ stableHR: 95, lastEmotionTaps: trigger === 'emotion' ? ['calm'] : [] }));

    const handedOut = [
      ...geminiEngine.adjustBiometricPlaylist.mock.calls,
      ...geminiEngine.buildEmotionPlaylist.mock.calls,
    ].map(([arg]) => arg.musicProfile);
    const orchestrator = require('../app/services/generation/orchestrator');
    handedOut.push(...orchestrator.generateV2.mock.calls.map(([arg]) => arg.musicProfile));
    expect(handedOut.length).toBeGreaterThan(0);
    for (const profile of handedOut) {
      expect(profile).toMatchObject({ library: [], topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [] });
      expect(JSON.stringify(profile)).not.toMatch(/spsentinel|spart-sentinel|sp-lib-1/i);
    }
  });
});

describe('generateAndEmitPlaylist — Spotify resolver never caches resolved URIs back to the catalog', () => {
  it('does NOT call trackCatalogRepo.updateResolvedUris even when translation resolves a youtube: track to a spotify: URI', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    // Discovery track keyed by a native youtube: recordingKey — the exact shape whose serve-time
    // resolution the old code cached back onto the anonymous catalog. generateV2 returns it as merged.
    const ytDiscovery = { id: 'd1', uri: 'youtube:d1', recordingKey: 'youtube:d1', isDiscovery: true, name: 'Disc 1' };
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [], discovery: [ytDiscovery], merged: [ytDiscovery],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });
    // The (mocked) translation resolves the youtube: track to a playable, market-specific spotify: URI —
    // precisely the value the removed cache-back wrote onto the shared youtube: catalog row.
    crossPlatform.translateToSpotify.mockResolvedValueOnce({
      tracks: [{ ...ytDiscovery, uri: 'spotify:track:resolved1', provider: 'spotify', translatedFrom: 'youtube' }],
      translated: 1, missed: 0,
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    // Playback still resolves (a spotify: URI reaches the client) — the resolver itself is untouched …
    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].tracks[0].uri).toBe('spotify:track:resolved1');
    // … but the resolved URI is NEVER written back to the cross-user catalog (the containment guarantee).
    expect(trackCatalogRepo.updateResolvedUris).not.toHaveBeenCalled();
  });
});

// ── generateAndEmitPlaylist — emotion trigger ─────────────────────────────────

describe('generateAndEmitPlaylist — emotion trigger', () => {
  it('calls buildEmotionPlaylist with stored taps and textPrompt', async () => {
    const socket = makeSocket();
    const taps = [{ x: 0.2, y: 0.7 }, { x: -0.3, y: 0.5 }];
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: taps,
      lastTextPrompt:  'Focus music',
    }));

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({
        musicProfile: expect.objectContaining({ userId: 'user-123' }),
        emotionTaps:  taps,
        textPrompt:   'Focus music',
        fetchTracks:  expect.any(Function),
      })
    );
  });

  it('emits playlist_ready with trigger=emotion and normalized tracks', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [{ x: 0.5, y: 0.5 }],
    }));

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call[1].trigger).toBe('emotion');
    expect(call[1].tracks).toHaveLength(MERGED_TRACKS.length);
    expect(call[1].tracks.every(t => typeof t.uri === 'string')).toBe(true);
  });

  it('falls back to adjustBiometricPlaylist when emotion taps are empty', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [] }));

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalled();
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
  });

  it('passes the selected activity through to buildEmotionPlaylist', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [{ x: 0.5, y: 0.5 }],
      lastActivity:    'Running',
    }));

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ activity: 'Running' })
    );
  });

  it('routes an activity-only request (no taps, no text) to the emotion pipeline', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [],
      lastTextPrompt:  '',
      lastActivity:    'Cooking',
    }));

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalled();
    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
  });

  it('passes a 24h biometric snapshot to buildEmotionPlaylist when a MedicalProfile exists', async () => {
    MedicalProfile.findOne.mockResolvedValue({
      restingHeartRate: 58, hrv: 22, bodyBattery: 70, dailyReadiness: 65,
      spO2: 98, respirationRate: 14, sleepStages: { deep: 50, light: 210, rem: 70 },
    });
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [{ x: 0.5, y: 0.5 }],
      stableHR:        88,
    }));

    const arg = geminiEngine.buildEmotionPlaylist.mock.calls.at(-1)[0];
    expect(arg.biometricContext).toMatchObject({
      restingHeartRate: 58, heartRate: 88, bodyBattery: 70,
    });
  });

  it('passes biometricContext=null when the user has no MedicalProfile', async () => {
    MedicalProfile.findOne.mockResolvedValue(null);
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [{ x: 0.5, y: 0.5 }],
    }));

    const arg = geminiEngine.buildEmotionPlaylist.mock.calls.at(-1)[0];
    expect(arg.biometricContext).toBeNull();
  });
});

// ── generateAndEmitPlaylist — discovery captions wiring (Step 2) ──────────────

describe('generateAndEmitPlaylist — discovery captions wiring', () => {
  const orchestrator = require('../app/services/generation/orchestrator');

  // A selection result whose discovery tracks carry the fields the caption path needs
  // (isDiscovery + recordingKey + features) and playable spotify: URIs (so the crossPlatform
  // pass-through preserves the same objects and the caption survives to the payload).
  // `healthInputs: false` — the targets say no health input reached them (BE-227), so the run's
  // own state is what each test varies. Pass a different targets object to vary that term instead.
  function mockPlaylistWithDiscovery(targets = { bpmCenter: 100, healthInputs: false }) {
    const familiar  = [{ id: 'lib-1', uri: 'spotify:track:lib-1' }];
    const discovery = [
      { id: 'd1', uri: 'spotify:track:d1', isDiscovery: true, recordingKey: 'youtube:d1', features: { bpm: 92, energy: 0.4, valence: 0.3 } },
      { id: 'd2', uri: 'spotify:track:d2', isDiscovery: true, recordingKey: 'youtube:d2', features: { bpm: 128, energy: 0.8, valence: 0.7 } },
    ];
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar, discovery, merged: [...familiar, ...discovery],
      telemetry: { stageMs: {} }, targets,
    });
  }

  // BE-221: captions only ever run on a mood-only session — no heart rate, no watch activity, no
  // stored health profile, no band-aware targets. MOOD_ONLY is that state.
  const MOOD_ONLY = { lastEmotionTaps: [{ x: 0.1, y: 0.95 }], stableHR: null, latestActivity: null };

  it('FLAG ON: attaches captions to the discovery tracks in the emitted payload; familiar tracks get none', async () => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    mockPlaylistWithDiscovery();
    captionService.captionDiscovery.mockResolvedValue(new Map([
      ['youtube:d1', 'A slow burner your calm needed'],
      ['youtube:d2', 'Bright, driving, wide awake'],
    ]));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState(MOOD_ONLY));

    expect(captionService.captionDiscovery).toHaveBeenCalledTimes(1);
    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    const byId = Object.fromEntries(call[1].tracks.map(t => [t.id, t]));
    expect(byId.d1.receipt.caption).toBe('A slow burner your calm needed');
    expect(byId.d2.receipt.caption).toBe('Bright, driving, wide awake');
    expect(byId['lib-1'].receipt).not.toHaveProperty('caption');
  });

  it('FLAG ON: passes ONLY features + the chosen mood, taps and chip to the caption service', async () => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    mockPlaylistWithDiscovery();

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ ...MOOD_ONLY, lastActivity: 'running' }));

    const [tracksArg, ctxArg] = captionService.captionDiscovery.mock.calls[0];
    expect(tracksArg.every(t => t.features && t.recordingKey)).toBe(true);
    // BE-221: exactly the allow-list — no hrBand, no targets (bpmCenter), and the activity is the
    // chip the user chose, never the one a watch detected.
    expect(Object.keys(ctxArg).sort()).toEqual(['activity', 'emotionTaps', 'moodKey']);
    expect(ctxArg.activity).toBe('running');
    expect(ctxArg.moodKey).toEqual(expect.any(String));
    expect(ctxArg.moodKey.startsWith('bio:')).toBe(false);
  });

  it('FLAG ON: a chip wins over the watch, and the watch activity never reaches the caption service', async () => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    mockPlaylistWithDiscovery();

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ ...MOOD_ONLY, lastActivity: 'walking', latestActivity: 'cycling' }));

    const [, ctxArg] = captionService.captionDiscovery.mock.calls[0];
    expect(ctxArg.activity).toBe('walking');
    expect(JSON.stringify(ctxArg)).not.toContain('cycling');
  });

  // BE-221 — a run that health data shaped never captions: its targets, and therefore the features
  // of the tracks it chose, carry the reading. Each case is the guard's own trigger, one at a time.
  it.each([
    // Each case trips ONE term of the guard (RA-5 on #279): a chip is set, so the watch-activity term
    // stays false; the targets say healthInputs:false.
    ['a heart rate held when the run began (mood branch)', 'emotion', { stableHR: 150, latestActivity: 'running', lastActivity: 'running' }],
    // The heart branch always carries its bio:* key with its heart rate; the bio-key term is defence in
    // depth behind hrAtStart and cannot be tripped alone. No watch activity, so that term stays false.
    ['a heart rate on the heart branch', 'biometric', { stableHR: 150, latestActivity: null, lastEmotionTaps: [] }],
    ['a watch-detected activity with no chip', 'emotion', { latestActivity: 'cycling' }],
  ])('FLAG ON: %s → the caption service is never called', async (_name, trigger, overrides) => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    mockPlaylistWithDiscovery();

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, trigger, makeState({ ...MOOD_ONLY, ...overrides }));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(captionService.captionDiscovery).not.toHaveBeenCalled();
  });

  // BE-227 (RA-1 on #279): the guard fails closed on the targets the selection used.
  it.each([
    ['say a health input reached them', { bpmCenter: 100, healthInputs: true }],
    ['do not say (no healthInputs field)', { bpmCenter: 100 }],
    ['are missing', undefined],
  ])('FLAG ON: a mood-only run whose targets %s → the caption service is never called', async (_name, targets) => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    const familiar  = [{ id: 'lib-1', uri: 'spotify:track:lib-1' }];
    const discovery = [{ id: 'd1', uri: 'spotify:track:d1', isDiscovery: true, recordingKey: 'youtube:d1', features: { bpm: 92, energy: 0.4, valence: 0.3 } }];
    orchestrator.generateV2.mockResolvedValueOnce({ familiar, discovery, merged: [...familiar, ...discovery], telemetry: { stageMs: {} }, targets });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ ...MOOD_ONLY, lastActivity: 'running' }));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(captionService.captionDiscovery).not.toHaveBeenCalled();
  });

  it('FLAG ON: a stored health profile shaping the mood run → the caption service is never called', async () => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    MedicalProfile.findOne.mockResolvedValue({ restingHeartRate: 62, hrv: 45, bodyBattery: 40 });
    mockPlaylistWithDiscovery();

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState(MOOD_ONLY));

    expect(geminiEngine.buildEmotionPlaylist.mock.calls.at(-1)[0].biometricContext).not.toBeNull();
    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(captionService.captionDiscovery).not.toHaveBeenCalled();
  });

  it('FLAG ON: band-aware targets on the mood run → the caption service is never called', async () => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    process.env.DISCOVERY_BAND_AWARE = 'true';
    orchestrator.buildTargets.mockResolvedValue({ bpmCenter: 100, bpmWidth: 20, stateId: 'exertion' });
    mockPlaylistWithDiscovery();
    try {
      const socket = makeSocket();
      await generateAndEmitPlaylist(socket, 'emotion', makeState(MOOD_ONLY));

      expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
      expect(captionService.captionDiscovery).not.toHaveBeenCalled();
    } finally {
      delete process.env.DISCOVERY_BAND_AWARE;
    }
  });

  it('FLAG OFF (default dark launch): never calls the caption service and emits no captions', async () => {
    mockPlaylistWithDiscovery();

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState(MOOD_ONLY));

    expect(captionService.captionDiscovery).not.toHaveBeenCalled();
    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call[1].tracks.every(t => !(t.receipt && 'caption' in t.receipt))).toBe(true);
  });

  it('FLAG ON: a caption-service failure never blocks generation — playlist_ready still emits', async () => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    mockPlaylistWithDiscovery();
    captionService.captionDiscovery.mockRejectedValueOnce(new Error('caption boom'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState(MOOD_ONLY));

    expect(captionService.captionDiscovery).toHaveBeenCalledTimes(1); // the failure really happened

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });
});

// ── emotion_update handler — activity capture ─────────────────────────────────

describe('emotion_update handler', () => {
  // REVERSED, signed by the owner 2026-09-30 (DEC-107; HX-7 resilience round 1, not in DEC-091): this pinned an
  // arbitrary 'Cooking' being cached. The door now admits only offered chips, so the sample is a chip;
  // a non-chip string is pinned as dropped in emotionUpdateRetiredActivity.integration.test.js.
  it('caches the selected activity on socket state', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('emotion_update', { taps: [{ x: 0.5, y: 0.5 }], textPrompt: 'x', activity: 'running' });

    expect(_debounceMap.get(socket.id).lastActivity).toBe('running');
  });

  it('normalizes a missing activity to null', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('emotion_update', { taps: [], textPrompt: '' });

    expect(_debounceMap.get(socket.id).lastActivity).toBeNull();
  });

  // HX-7 round 2 (resilience): the door compares a trimmed, lower-cased key, while the mobile drift
  // test compares the two lists as written. A chip listed on both sides in any other form (for
  // example 'Yoga') would pass the drift test and be dropped at the door. Each listed chip must pass
  // the door unchanged.
  it('admits every offered chip exactly as listed', () => {
    const { CHIP_ACTIVITY_KEYS } = require('../app/services/chipActivities');
    expect(CHIP_ACTIVITY_KEYS.length).toBeGreaterThan(0);
    for (const key of CHIP_ACTIVITY_KEYS) {
      const socket = makeSocket();
      registerBiometricHandler(socket);
      socket._trigger('emotion_update', { taps: [], textPrompt: '', activity: key });
      expect({ key, held: _debounceMap.get(socket.id).lastActivity }).toEqual({ key, held: key });
    }
  });
});

// ── resolveBiometricContext ───────────────────────────────────────────────────

describe('resolveBiometricContext', () => {
  it('returns a structured snapshot with a computed state label and HR ratio', async () => {
    MedicalProfile.findOne.mockResolvedValue({
      restingHeartRate: 60, hrv: 15, bodyBattery: 30, dailyReadiness: 40,
      spO2: 97, respirationRate: 22, sleepStages: { deep: 30, light: 180, rem: 50 },
    });

    const ctx = await resolveBiometricContext('user-123', 95);
    expect(ctx).toMatchObject({ heartRate: 95, restingHeartRate: 60, hrv: 15, bodyBattery: 30 });
    expect(ctx.hrRatio).toBeCloseTo(1.58, 2);
    expect(typeof ctx.stateLabel).toBe('string');
    expect(ctx.sleep).toEqual({ deep: 30, light: 180, rem: 50 });
  });

  it('returns null when the user has no MedicalProfile', async () => {
    MedicalProfile.findOne.mockResolvedValue(null);
    expect(await resolveBiometricContext('user-123', 80)).toBeNull();
  });

  it('returns null when the profile carries no usable scalar signal', async () => {
    MedicalProfile.findOne.mockResolvedValue({
      restingHeartRate: null, hrv: null, bodyBattery: null, dailyReadiness: null,
      spO2: null, respirationRate: null, sleepStages: { deep: null, light: null, rem: null },
    });
    expect(await resolveBiometricContext('user-123', 80)).toBeNull();
  });

  it('degrades to null when the MedicalProfile query throws', async () => {
    MedicalProfile.findOne.mockRejectedValue(new Error('db down'));
    expect(await resolveBiometricContext('user-123', 80)).toBeNull();
  });
});

// ── generateAndEmitPlaylist — skip_loop trigger ───────────────────────────────

describe('generateAndEmitPlaylist — skip_loop trigger', () => {
  it('emits playlist_ready with trigger=skip_loop', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'skip_loop', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({
      trigger: 'skip_loop',
    }));
  });

  it('calls adjustBiometricPlaylist (not emotion pipeline) on skip', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'skip_loop', makeState({ lastEmotionTaps: [] }));

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalled();
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
  });
});

// ── Provider selection ────────────────────────────────────────────────────────

describe('provider selection', () => {
  it('prefers Spotify over YouTube when both are connected', async () => {
    User.findById.mockResolvedValue(BOTH_PROVIDERS_USER);
    spotify.getValidToken.mockResolvedValue('spotify-token');

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(spotify.getValidToken).toHaveBeenCalled();
    expect(youtube.getValidToken).not.toHaveBeenCalled();
  });

  it('uses YouTube when only YouTube is connected', async () => {
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    youtube.searchRecommendations.mockResolvedValue(DISCOVERY_TRACKS);
    geminiEngine.adjustBiometricPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY_TRACKS });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(youtube.getValidToken).toHaveBeenCalled();
    expect(spotify.getValidToken).not.toHaveBeenCalled();
  });
});

// ── YouTube-only user: discovery is short-circuited (guaranteed-empty), familiar-only served ──
// A YouTube-only account has no playback sink (Spotify is the only playback engine) and the shared
// mbid corpus resolves rows to SPOTIFY URIs only (its youtube: rows were removed for ToS containment,
// #151), so a discovery candidate can NEVER be playable for such a user. The generation path now
// short-circuits BEFORE the LLM + vector query (see the "no-playback short-circuit" suite) and builds
// familiar-only via generateV2 with zero discovery input. This pins the graceful-degradation property:
// an empty discovery pool + a deliverable library still yields a familiar-only playlist_ready, never a
// playlist_error, and never a per-generation search.list.
describe('YouTube-only discovery — short-circuit to familiar-only, no search.list', () => {
  const orchestrator = require('../app/services/generation/orchestrator');
  const { vectorDiscoveryFetch } = require('../app/services/discovery/discoveryFetch');
  // Captured at collection time (factory defaults) — global beforeEach never re-establishes
  // generateV2/vectorDiscoveryFetch implementations, so restore them so this block's passthrough
  // overrides don't leak into later tests.
  const DEFAULT_GEN_V2  = orchestrator.generateV2.getMockImplementation();
  const DEFAULT_VDF     = vectorDiscoveryFetch.getMockImplementation();

  beforeEach(() => {
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
  });

  afterEach(() => {
    orchestrator.generateV2.mockImplementation(DEFAULT_GEN_V2);
    vectorDiscoveryFetch.mockImplementation(DEFAULT_VDF);
  });

  it('graceful degradation: empty discovery + deliverable library ⇒ playlist_ready (familiar-only), never playlist_error', async () => {
    vectorDiscoveryFetch.mockResolvedValue([]); // corpus yields nothing playable
    const famYt = { id: 'lib-yt-1', uri: 'youtube:libyt1', name: 'Familiar YT', artist: 'A', provider: 'youtube_music' };
    orchestrator.generateV2.mockImplementation(async ({ discoveryTracks }) => {
      const d = Array.isArray(discoveryTracks) ? discoveryTracks : [];
      return { familiar: [famYt], discovery: d, merged: [famYt, ...d], telemetry: { poolSize: 1, afterFilters: 1, relaxLevel: 0, stageMs: { total: 5 } }, targets: { bpmCenter: 120 } };
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({ discovery: 0 }));
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
    expect(youtube.searchRecommendations).not.toHaveBeenCalled(); // no per-generation search.list
  });
});

// ── YouTube-only user — no playable provider (explicit, actionable failure) ────
// Playback is Spotify-only (native App Remote; no client has a YouTube player). A
// YouTube-only account (no Spotify token) resolves provider='youtube', so every
// familiar library entry (youtube_music, uri:null) drops at the client contract in
// toClientTracks (Spotify-URI reconstruction is gated on provider==='spotify') →
// clientTracks is empty. The OLD behaviour surfaced the generic "try again" (or a raw
// error message), which is misleading — retrying can NEVER help. These pin the fix:
// a distinct NO_PLAYABLE_PROVIDER reason + a calm, actionable Connect-Spotify message,
// while a genuine empty for a user WITH a playback engine keeps its existing handling.
describe('YouTube-only user — no playable provider surfaces a clear, actionable message', () => {
  const orchestrator = require('../app/services/generation/orchestrator');

  it('MAIN PATH: an empty playlist (whole uri:null library dropped) emits NO_PLAYABLE_PROVIDER + a calm Connect-Spotify message, not a generic "try again"', async () => {
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    // Real-world familiar library: youtube_music entries stored WITHOUT a uri (the id is a
    // YouTube video id). generateV2 returns them as `merged`; toClientTracks drops every one
    // because provider==='youtube' → the Spotify-URI reconstruction never fires → empty.
    const famNoUri = { id: 'yt-vid-1', provider: 'youtube_music', name: 'Familiar YT', artist: 'A' };
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [famNoUri], discovery: [], merged: [famNoUri],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ lastReqId: 101 }));

    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(errCall[1].reason).toBe('NO_PLAYABLE_PROVIDER');
    // reqId MUST survive on this branch — both clients (mobile socketClient.ts, web useSocket.ts)
    // gate on reqId matching before showing ANY error, so a dropped reqId here would silently
    // swallow this exact message: the failure mode this fix exists to kill.
    expect(errCall[1].reqId).toBe(101);
    expect(errCall[1].message).toMatch(/spotify/i);        // names the actual fix
    expect(errCall[1].message).not.toMatch(/try again/i);  // NOT the misleading generic retry copy
  });

  it('FALLBACK PATH (AI threw): the library fallback also dropping to empty still emits NO_PLAYABLE_PROVIDER, not a raw error message', async () => {
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    // The AI pipeline throws → recovery ladder. generateFallbackPlaylist yields library entries
    // with no uri; under provider='youtube' they all drop → fallbackTracks empty → the raw-error
    // emit. The default fallback fixture ([{id:'lib-1'},{id:'lib-2'}]) already drops here.
    geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('Gemini timeout'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ lastReqId: 102 }));

    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(errCall[1].reason).toBe('NO_PLAYABLE_PROVIDER');
    expect(errCall[1].reqId).toBe(102);                       // reqId survives the AI-threw fallback branch too
    expect(errCall[1].message).toMatch(/spotify/i);
    expect(errCall[1].message).not.toMatch(/Gemini timeout/); // never leak the raw internal error
  });

  it('SPOTIFY USER: an empty result with NO personal history keeps the EXISTING generic handling — no NO_PLAYABLE_PROVIDER reason', async () => {
    // default beforeEach → SPOTIFY_USER (playback engine present). The deterministic fallback is scoped
    // to users WITH history (Fork 3); a no-history Spotify user still gets the soft generic error.
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile({ library: [] })));
    orchestrator.generateV2.mockResolvedValueOnce({ familiar: [], discovery: [], merged: [], telemetry: { stageMs: {} } });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 103 }));

    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(errCall[1].reason).toBe('EMPTY'); // C-P2-2: the generic empty case has its own closed reason
    expect(errCall[1].reqId).toBe(103);                       // the generic path must still carry reqId
    expect(errCall[1].message).toEqual(expect.any(String));
  });
});

// ── No-playback short-circuit: skip the guaranteed-empty discovery work ────────
// A YouTube-only account (no Spotify token → resolvePlaybackProvider falsy) can NEVER
// receive a playable discovery track: the shared mbid corpus resolves rows to spotify:
// URIs only (its youtube: rows were removed for ToS containment, #151) and the sole
// serve-time URI backfill is gated to Spotify-token users, so the isYoutubePlayable gate
// (#143/#150) filters discovery to EMPTY by construction — the request is 100% guaranteed
// to reach NO_PLAYABLE_PROVIDER. These pin the fix: the Groq LLM generation AND the vector-
// discovery service are SKIPPED (no wasted spend) on the way there, going straight to the
// familiar-only build (if the library is playable) or the honest NO_PLAYABLE_PROVIDER emit.
// The short-circuit is orthogonal to a Spotify user whose pool is empty for another reason —
// they keep the full LLM/vector path and the generic empty-playlist handling (proven below).
describe('generateAndEmitPlaylist — no-playback short-circuit (skip wasted LLM/vector)', () => {
  const orchestrator = require('../app/services/generation/orchestrator');
  const { vectorDiscoveryFetch } = require('../app/services/discovery/discoveryFetch');
  // Restore factory defaults (clearAllMocks keeps custom implementations) so this block's
  // persistent generateV2/vectorDiscoveryFetch overrides never leak into later suites.
  const DEFAULT_GEN_V2 = orchestrator.generateV2.getMockImplementation();
  const DEFAULT_VDF    = vectorDiscoveryFetch.getMockImplementation();

  afterEach(() => {
    orchestrator.generateV2.mockImplementation(DEFAULT_GEN_V2);
    vectorDiscoveryFetch.mockImplementation(DEFAULT_VDF);
    delete process.env.VECTOR_DISCOVERY;
  });

  // Wire the LLM mocks so that IF they ran they would invoke fetchTracks → vectorDiscoveryFetch,
  // making a leaked discovery call observable (the assertions below prove neither ever fires).
  function armLeakDetectors() {
    geminiEngine.adjustBiometricPlaylist.mockImplementation(async ({ fetchTracks }) => ({ params: AI_PARAMS, tracks: await fetchTracks(AI_PARAMS) }));
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => ({ params: AI_PARAMS, tracks: await fetchTracks(AI_PARAMS) }));
  }

  it('GUARD 1a: YouTube-only user with a deliverable library — skips the Groq LLM AND the vector-discovery service, delivering familiar-only', async () => {
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    armLeakDetectors();
    vectorDiscoveryFetch.mockResolvedValue([{ id: 'c-yt', uri: 'youtube:yt1', recordingKey: 'youtube:yt1', isDiscovery: true }]);
    // A youtube_music familiar entry that IS playable (carries a native youtube: uri) so the
    // familiar-only build returns a track; generateV2 does no discovery (discoveryTracks:[]).
    const famYt = { id: 'lib-yt-1', uri: 'youtube:libyt1', name: 'Familiar YT', artist: 'A', provider: 'youtube_music' };
    orchestrator.generateV2.mockImplementation(async ({ discoveryTracks }) => {
      const d = Array.isArray(discoveryTracks) ? discoveryTracks : [];
      return { familiar: [famYt], discovery: d, merged: [famYt, ...d], telemetry: { stageMs: {} }, targets: { bpmCenter: 120 } };
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ lastReqId: 201 }));

    // The NEW property: the expensive calls never fire.
    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
    expect(vectorDiscoveryFetch).not.toHaveBeenCalled();
    // …and the flow still delivers a familiar-only playlist (discovery:0), never an error.
    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].discovery).toBe(0);
    expect(ready[1].tracks.length).toBeGreaterThan(0);
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });

  it('GUARD 1b: YouTube-only user with an unplayable library — skips the Groq LLM AND vector-discovery, emitting NO_PLAYABLE_PROVIDER with reqId', async () => {
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    armLeakDetectors();
    vectorDiscoveryFetch.mockResolvedValue([]);
    // Real-world youtube_music familiar entries carry NO uri → all drop at the client contract.
    const famNoUri = { id: 'yt-vid-1', provider: 'youtube_music', name: 'Familiar YT', artist: 'A' };
    orchestrator.generateV2.mockResolvedValue({ familiar: [famNoUri], discovery: [], merged: [famNoUri], telemetry: { stageMs: {} }, targets: { bpmCenter: 120 } });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ lastReqId: 202 }));

    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
    expect(vectorDiscoveryFetch).not.toHaveBeenCalled();
    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(errCall[1].reason).toBe('NO_PLAYABLE_PROVIDER');
    expect(errCall[1].reqId).toBe(202);
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('GUARD 2a: Spotify user with an EMPTY pool + NO history — the LLM STILL runs and generic empty handling is unchanged (not conflated with no-playback)', async () => {
    // default beforeEach → SPOTIFY_USER (playback engine present); a legitimate no-tracks case. Empty
    // history (Fork 3) so the deterministic fallback is a no-op and the generic soft error still surfaces.
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile({ library: [] })));
    orchestrator.generateV2.mockResolvedValueOnce({ familiar: [], discovery: [], merged: [], telemetry: { stageMs: {} } });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 203 }));

    // The short-circuit MUST NOT trip for a playback-capable user — the LLM fires as normal…
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalled();
    // …and the empty result keeps the EXISTING generic handling (no NO_PLAYABLE_PROVIDER reason).
    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(errCall[1].reason).toBe('EMPTY'); // C-P2-2: the generic empty case has its own closed reason
    expect(errCall[1].reqId).toBe(203);
  });

  it('GUARD 2b: Spotify user — the vector-discovery service STILL fires (VECTOR_DISCOVERY on); the short-circuit never trips for a playback-capable user', async () => {
    process.env.VECTOR_DISCOVERY = 'true';
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => ({ params: AI_PARAMS, tracks: await fetchTracks(AI_PARAMS) }));
    vectorDiscoveryFetch.mockResolvedValue([{ id: 'sv1', uri: 'spotify:track:sv1', isDiscovery: true }]);

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 204 }));

    expect(vectorDiscoveryFetch).toHaveBeenCalled();
  });

  // GUARD 3 — side-effect parity. When the short-circuit actually DELIVERS a playlist_ready (a
  // deliverable familiar row survives toClientTracks — e.g. a legacy Spotify library entry left on
  // a since-disconnected account, which carries a real spotify: uri), the served tracks MUST record
  // the SAME session/ledger/hydration side effects the normal playlist_ready path records, or
  // anti-repetition + history silently diverge for this user class (they did NOT before this fix).
  it('GUARD 3: a delivered short-circuit playlist records the SAME serve side-effects as the normal path (session, ledger, hydration)', async () => {
    const serveLedger  = require('../app/services/ledger/serveLedger');
    const featureService = require('../app/services/features/featureService');
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    // A deliverable familiar entry (legacy Spotify row with a real uri) that survives toClientTracks.
    const famDeliverable = { id: 'legacy-1', uri: 'spotify:track:legacy1', name: 'Legacy', artist: 'A', canonicalKey: 'at:a|legacy' };
    orchestrator.generateV2.mockResolvedValue({
      familiar: [famDeliverable], discovery: [], merged: [famDeliverable],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ lastReqId: 205 }));

    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    // The served tracks are recorded — exactly as the normal playlist_ready path does.
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(featureService.enqueueHydration).toHaveBeenCalledWith([famDeliverable]);
  });

  // GUARD 4 — observability. A systemic generateV2 failure for no-playback users must NOT masquerade
  // as a plain empty playlist with zero signal: it is always-on warned AND captured (the file's
  // standard), while the user still gets the honest NO_PLAYABLE_PROVIDER (never a raw error / crash).
  it('GUARD 4: a generateV2 failure in the short-circuit is OBSERVABLE (warn + captureException), not silently swallowed', async () => {
    const { captureException } = require('../app/config/sentry');
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    orchestrator.generateV2.mockRejectedValue(new Error('selection pipeline boom'));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ lastReqId: 206 }));

    // Always-on warn (NOT a DEBUG-gated log) + Sentry capture.
    expect(warnSpy.mock.calls.flat().join(' ')).toMatch(/no-playback familiar-only build failed/);
    expect(captureException).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ scope: 'generate.noPlayback' }));
    warnSpy.mockRestore();
    // …and the user still gets the honest NO_PLAYABLE_PROVIDER (no raw error leaked, no crash).
    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(errCall[1].reason).toBe('NO_PLAYABLE_PROVIDER');
  });
});

// ── Error handling ────────────────────────────────────────────────────────────

describe('error handling', () => {
  readStoredLibraryAsIs();
  it('emits playlist_error when no music provider is connected', async () => {
    User.findById.mockResolvedValue({
      _id: 'user-123',
      spotifyToken:      null,
      youtubeMusicToken: null,
      getToken: jest.fn(),
      save:     jest.fn(),
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({
      message: expect.any(String),
    }));
    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
  });

  it('emits playlist_building (NOT a hard error) when MusicProfile does not exist yet — onboarding D-6', async () => {
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(null));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_building', expect.objectContaining({
      message: expect.any(String),
    }));
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });

  it('emits playlist_ready with fallback:true when Gemini fails and library is non-empty', async () => {
    geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('Gemini timeout'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({
      trigger:   'biometric',
      fallback:  true,
      tracks:    expect.any(Array),
      discovery: 0,
    }));
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });

  it('fallback playlist_ready carries library tracks and familiar count', async () => {
    geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('Gemini timeout'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call[1].tracks.length).toBeGreaterThan(0);
    expect(call[1].familiar).toBe(call[1].tracks.length);
  });

  // L1: the generic double-failure fallback is an off-vibe top-affinity dump — its receipt
  // must NOT overclaim a mood/heart match it never targeted (honest data, VISION).
  it('L1: generic library-fallback receipts make NO mood/heart claim (honest degradation)', async () => {
    geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('Gemini timeout'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState()); // no taps ⇒ generic (not mood) fallback

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call[1].fallback).toBe(true);
    for (const t of call[1].tracks) {
      const detail = t.receipt?.detail ?? '';
      expect(detail).not.toMatch(/mood/i);
      expect(detail).not.toMatch(/heart rate/i);
    }
  });

  it('emits playlist_error (not playlist_ready) when Gemini fails and there is NO personal history', async () => {
    geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('Gemini timeout'));
    // Fork 3: the deterministic fallback is scoped to users WITH history — an empty library keeps the soft error.
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile({ library: [] })));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({
      message: expect.any(String),
    }));
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('G-2: an empty mixed playlist WITH history falls back to a personal playlist_ready (never a bare empty error)', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    // Main path resolves to empty ONCE; the deterministic fallback then reruns selection over the
    // (non-empty) personal library and delivers — a user with history is never left empty (G-2).
    orchestrator.generateV2.mockResolvedValueOnce({ familiar: [], discovery: [], merged: [], telemetry: { stageMs: {} } });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }] }));

    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].fallback).toBe(true);
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });
});

// ── Deterministic emotion-fallback playlist (§5 Fork 4B) — G-1/G-2/G-4 wiring ──
// When normal generation FAILS or yields an EMPTY PLAYABLE set, the backend must ALWAYS
// return a playlist built ONLY from the user's personal history, honoring the emotion tap —
// never random, never the global corpus — and record the SAME serve side-effects.
describe('deterministic emotion-fallback (§5 Fork 4B)', () => {
  readStoredLibraryAsIs();
  const orchestrator = require('../app/services/generation/orchestrator');

  it('G-1: LLM throw + library>0 + Spotify sink → playlist_ready{fallback:true}, never playlist_error', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 500'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 301 }));

    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].fallback).toBe(true);
    expect(ready[1].discovery).toBe(0);                     // library-only, zero discovery
    expect(ready[1].tracks.length).toBeGreaterThan(0);
    expect(typeof ready[1].fallbackTier).toBe('number');   // telemetry surfaces the reached tier
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });

  it('G-2: main success but 0 client-playable + library>0 → playlist_ready{fallback:true} (the empty-playable guard)', async () => {
    // The main path returns a track the client contract DROPS (youtube_music, no uri on a Spotify
    // sink) → clientTracks empty. Pre-fix this emitted a bare playlist_error; now it falls back.
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [{ id: 'yt-x', provider: 'youtube_music', name: 'YT' }], discovery: [],
      merged:   [{ id: 'yt-x', provider: 'youtube_music', name: 'YT' }],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 302 }));

    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].fallback).toBe(true);
    expect(ready[1].tracks.length).toBeGreaterThan(0);
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });

  it('Fork 3: zero personal history → a soft, retryable playlist_error (never the global corpus)', async () => {
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile({ library: [] })));
    orchestrator.generateV2.mockResolvedValueOnce({ familiar: [], discovery: [], merged: [], telemetry: { stageMs: {} } });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 303 }));

    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(errCall[1].reqId).toBe(303);
    expect(errCall[1].reason).toBe('EMPTY'); // Spotify user → the generic soft error (C-P2-2: EMPTY), NOT NO_PLAYABLE_PROVIDER
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('sink semantics intact: a YouTube-only user with an unplayable library still emits NO_PLAYABLE_PROVIDER', async () => {
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 304 }));

    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(errCall[1].reason).toBe('NO_PLAYABLE_PROVIDER');
  });

  it('parity: a delivered fallback records the SAME serve side-effects (PlaylistSession + serveLedger + hydration)', async () => {
    const serveLedger    = require('../app/services/ledger/serveLedger');
    const featureService = require('../app/services/features/featureService');
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 500'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 305 }));

    expect(socket.emit.mock.calls.find(c => c[0] === 'playlist_ready')).toBeTruthy();
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
    expect(featureService.enqueueHydration).toHaveBeenCalled();
  });

  it('LOW-1: the serve ledger records EXACTLY the served (post-resolve) tracks by their true identity — a candidate dropped at resolution is NOT ledgered', async () => {
    const serveLedger  = require('../app/services/ledger/serveLedger');
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 500')); // → deterministic fallback
    // The fallback's generateV2 (discoveryTracks:[]) surfaces one playable spotify track (ISRC-keyed,
    // so an at:artist|title recompute would MISS its true identity) and one youtube_music track with
    // NO uri that the Spotify sink DROPS at the client contract.
    const served  = { id: 'keep-1', provider: 'spotify', name: 'Keep', artist: 'A', isrc: 'USRC17607839', canonicalKey: 'isrc:USRC17607839' };
    const dropped = { id: 'yt-drop', provider: 'youtube_music', name: 'Drop', artist: 'B', canonicalKey: 'at:b|drop' };
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [served, dropped], discovery: [], merged: [served, dropped],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 320 }));

    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].tracks.map(t => t.id)).toEqual(['keep-1']); // only the playable track reaches the client
    // The serve ledger records EXACTLY the served track, by its true (ISRC) identity, and NOT the dropped candidate.
    const arg = serveLedger.recordServes.mock.calls.at(-1)[0];
    const keys = arg.entries.map(e => e.canonicalKey);
    expect(keys).toEqual(['isrc:USRC17607839']);
    expect(keys).not.toContain('at:b|drop');
  });

  it('LOW-3: a throw inside the fallback ladder (affinity terminal) degrades to playlist_error, never crashes generation', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 500')); // → deterministic fallback
    // Both selection tiers throw so the ladder reaches the T2 affinity terminal (one generateV2 call
    // per tier)…
    orchestrator.generateV2.mockRejectedValueOnce(new Error('t0 down')).mockRejectedValueOnce(new Error('t1 down'));
    // …where generateFallbackPlaylist ALSO throws — the previously-unwrapped call LOW-3 guards. Pre-fix
    // this rejected emitDeterministicFallback and voided generation with NO playlist_error emitted.
    playlistMixer.generateFallbackPlaylist.mockImplementationOnce(() => { throw new Error('affinity boom'); });

    const socket = makeSocket();
    await expect(
      generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 330 })),
    ).resolves.toBeUndefined(); // never rejects/crashes

    const errCall = socket.emit.mock.calls.find(c => c[0] === 'playlist_error');
    expect(errCall).toBeTruthy();
    expect(errCall[1].reqId).toBe(330);
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('G-4: a heart-path throw honors the HR via the synthetic bio moodKey (not an emotion-blind dump)', async () => {
    geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('Groq 500'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running', lastReqId: 306 }));

    // The fallback's selection ran under the deterministic HR-derived bio moodKey, library-only.
    const bioCall = orchestrator.generateV2.mock.calls.find(
      c => c[0].moodKey === 'bio:peak:running' && Array.isArray(c[0].discoveryTracks) && c[0].discoveryTracks.length === 0);
    expect(bioCall).toBeTruthy();
    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready[1].fallback).toBe(true);
  });
});

// ── "Listen to your heart" (request_heart_playlist) ───────────────────────────

describe('request_heart_playlist', () => {
  async function fireHeart(socket, payload) {
    registerBiometricHandler(socket);
    socket._trigger('request_heart_playlist', payload);
    await new Promise(r => setTimeout(r, 50));
  }

  it('uses the averaged HR from the last 30 min of logs when available', async () => {
    mockBiometricLogs([
      { heartRate: 120, activity: 'running' },
      { heartRate: 100, activity: 'running' },
    ]);
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 1 });

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ heartRate: 110 }) }),
    );
  });

  it('falls back to the client-reported current HR when there is no logged data', async () => {
    mockBiometricLogs([]);
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 2, heartRate: 88 });

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ heartRate: 88 }) }),
    );
  });

  it('falls back to resting HR from the encrypted MedicalProfile when no logs or current HR exist (T3.3)', async () => {
    mockBiometricLogs([]);
    MedicalProfile.findOne.mockResolvedValue({ restingHeartRate: 60 }); // resting baseline now lives here
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 3 }); // no client HR, fresh state → no stableHR

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ heartRate: 60 }) }), // MedicalProfile.restingHeartRate
    );
    // ADR-0005 (M2): decrypting the resting-HR baseline is an audited special-category access.
    expect(logBiometricAccess).toHaveBeenCalledWith('user-123', expect.any(String));
  });

  it('emits playlist_ready with trigger=heart (immediate, not queued)', async () => {
    mockBiometricLogs([{ heartRate: 95, activity: 'walking' }]);
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 4 });

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({ trigger: 'heart', reqId: 4 }));
  });

  it('emits playlist_error when there is no heart data of any kind', async () => {
    mockBiometricLogs([]);
    MedicalProfile.findOne.mockResolvedValue(null); // no resting baseline anywhere
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 5 });

    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({ message: expect.any(String) }));
  });
});

// ── mode + reqId threading (Bugs 1-3: export mode survives, stale results dropped) ─

describe('mode + reqId threading', () => {
  it('echoes the chosen mode and reqId back in playlist_ready', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [{ x: 0.5, y: 0.5 }],
      lastMode:  'export',
      lastReqId: 7,
    }));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({
      mode:  'export',
      reqId: 7,
    }));
  });

  it('in-flight guard prevents a second overlapping generation on the same state', async () => {
    const socket = makeSocket();
    const state = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }] });

    // Fire two without awaiting the first — the second must be collapsed.
    const p1 = generateAndEmitPlaylist(socket, 'emotion', state);
    const p2 = generateAndEmitPlaylist(socket, 'emotion', state);
    await Promise.all([p1, p2]);

    const readyCalls = socket.emit.mock.calls.filter(c => c[0] === 'playlist_ready');
    expect(readyCalls).toHaveLength(1);
  });
});

// ── Agent 1: Bug 8 routing, session honesty, HR validation, mood fallback ─────

describe('Bug 8 — strict branch routing', () => {
  it('routes a custom-text-only request (no taps) to the emotion pipeline, not HR', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [],
      lastTextPrompt:  'rainy day jazz',
    }));
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalled();
    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
  });
});

describe('session-history honesty (records what actually drove the generation)', () => {
  it('records the emotion taps + prompt for an emotion generation', async () => {
    const socket = makeSocket();
    const taps = [{ x: 0.1, y: 0.95 }];
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: taps, lastTextPrompt: 'gym' }));
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({
      emotionTaps: taps, contextPrompt: 'gym',
    }));
  });

  it('does NOT record stale emotion context for a heart/biometric generation', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({
      lastEmotionTaps: [{ x: 0.9, y: 0.9 }],
      lastTextPrompt:  'stale mood',
    }));
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({
      emotionTaps: [{ x: 0, y: 0 }], contextPrompt: '',
    }));
  });

  it('records canonical trackKeys alongside trackIds (variance engine, Phase 1)', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));

    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({
      trackIds:  ['lib-1', 'd1', 'd2'],
      trackKeys: ['at:|familiar 1', 'at:|discovery 1', 'at:|discovery 2'],
    }));
  });

  it('enqueues feature hydration for the served tracks after emitting (dark launch)', async () => {
    const featureService = require('../app/services/features/featureService');
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));

    expect(featureService.enqueueHydration).toHaveBeenCalledWith(MERGED_TRACKS);
    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('a hydration enqueue failure never breaks the playlist emit', async () => {
    const featureService = require('../app/services/features/featureService');
    featureService.enqueueHydration.mockRejectedValueOnce(new Error('redis exploded'));
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
  });
});

// DAN-131 (the owner's ruling of 2026-10-28): a note from a user with no CURRENT health grant shapes
// that generation and is never kept — not in PlaylistSession.contextPrompt, not in the socket's state
// after the run that read it. Consent is read per generation, through the gate's one definition, and
// only when there is a note to keep: a run with no note reads nothing (the mood-only path stays free of
// a consent read). Real-Mongo evidence: noteConsentStorage.integration.test.js.
describe('DAN-131 — a note is stored only under a current health grant', () => {
  const consent = require('../app/services/privacy/consent');
  const GRANTED = { granted: true, currentVersion: 1, staleVersion: false };
  const NOT_GRANTED = { granted: false, currentVersion: 1, staleVersion: false };
  const NOTE = 'slept badly, something soft';
  const taps = [{ x: -0.2, y: -0.4 }];

  afterEach(() => { consent.getConsentStatus.mockResolvedValue(GRANTED); });

  it.each([
    ['never granted', () => consent.getConsentStatus.mockResolvedValue(NOT_GRANTED)],
    ['granted at an older version (stale)', () => consent.getConsentStatus.mockResolvedValue({ granted: true, currentVersion: 2, staleVersion: true })],
    ['unreadable (fail closed)', () => consent.getConsentStatus.mockRejectedValue(new Error('MongoServerSelectionError'))],
  ])('consent %s: the note shapes the generation, the session stores "", and the socket drops it', async (_label, arrange) => {
    arrange();
    const socket = makeSocket();
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: NOTE });

    await generateAndEmitPlaylist(socket, 'emotion', state);

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(expect.objectContaining({ textPrompt: NOTE }));
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
    expect(state.lastTextPrompt).toBe('');
    expect(consent.getConsentStatus).toHaveBeenCalledWith('user-123', 'health_biometric_processing');
  });

  it('a note-only request (no taps, no chip) still routes to the mood pipeline without a grant', async () => {
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    const state = makeState({ lastEmotionTaps: [], lastTextPrompt: NOTE });

    await generateAndEmitPlaylist(makeSocket(), 'emotion', state);

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(expect.objectContaining({ textPrompt: NOTE }));
    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
  });

  it('control — a current grant: the note is stored and the socket keeps holding it, as before', async () => {
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: NOTE });

    await generateAndEmitPlaylist(makeSocket(), 'emotion', state);

    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe(NOTE);
    expect(state.lastTextPrompt).toBe(NOTE);
  });

  it('no note: consent is not read for a mood-only run', async () => {
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: '', stableHR: null, latestActivity: null });

    await generateAndEmitPlaylist(makeSocket(), 'emotion', state);

    expect(consent.getConsentStatus).not.toHaveBeenCalled();
    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
  });

  it('a newer note that arrives while the consent read is pending is not dropped with the old one', async () => {
    let answer;
    consent.getConsentStatus.mockImplementation(() => new Promise((r) => { answer = r; }));
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: NOTE });

    const run = generateAndEmitPlaylist(makeSocket(), 'emotion', state);
    // The run takes its note before it asks; the next emotion_update replaces the held one meanwhile.
    for (let i = 0; i < 20 && !answer; i += 1) await new Promise((r) => setImmediate(r));
    expect(answer).toBeDefined();
    state.lastTextPrompt = 'a newer note';
    answer(NOT_GRANTED);
    await run;

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(expect.objectContaining({ textPrompt: NOTE }));
    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
    expect(state.lastTextPrompt).toBe('a newer note'); // its own generation decides for it
  });

  it('under a current grant, a newer note during the consent read: the run stores ITS note, the newer one stays held', async () => {
    let answer;
    consent.getConsentStatus.mockImplementation(() => new Promise((r) => { answer = r; }));
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: NOTE });

    const run = generateAndEmitPlaylist(makeSocket(), 'emotion', state);
    for (let i = 0; i < 20 && !answer; i += 1) await new Promise((r) => setImmediate(r));
    expect(answer).toBeDefined();
    state.lastTextPrompt = 'a newer note';
    answer(GRANTED);
    await run;

    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe(NOTE); // the note this run took, not the held one
    expect(state.lastTextPrompt).toBe('a newer note');
  });

  it('a heart or biometric run never stores a held note, and is unchanged otherwise', async () => {
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: NOTE });

    await generateAndEmitPlaylist(makeSocket(), 'biometric', state);

    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
    // A non-mood run reads no consent for the note, so the note is not its to drop: the client's retry
    // re-sends request_playlist without a fresh emotion_update, and that mood run must still find it.
    expect(state.lastTextPrompt).toBe(NOTE);
  });
});

describe('DAN-131 — a withdrawal on the open socket drops the held note', () => {
  const { withholdSocketBiometrics } = require('../app/sockets/biometricHandler');

  it('withholdSocketBiometrics clears the held note with the held biometrics', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('emotion_update', { taps: [{ x: 0.1, y: 0.1 }], textPrompt: 'tired today' });
    expect(_debounceMap.get(socket.id).lastTextPrompt).toBe('tired today');

    expect(withholdSocketBiometrics(socket.id)).toBe(true);

    expect(_debounceMap.get(socket.id).lastTextPrompt).toBe('');
    expect(_debounceMap.get(socket.id).lastEmotionTaps).toEqual([{ x: 0.1, y: 0.1 }]); // the taps are not health data
  });
});

describe('serve ledger wiring (variance engine, Phase 3)', () => {
  const serveLedger = require('../app/services/ledger/serveLedger');

  it('the HR branch closes the blacklist bypass: sessions get a synthetic bio:* moodKey', async () => {
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running' }));

    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({
      moodKey: 'bio:peak:running',
    }));
  });

  it('records every served track in the ledger with the mood context (emotion branch)', async () => {
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));

    const arg = serveLedger.recordServes.mock.calls.at(-1)[0];
    expect(arg.userId).toBe('user-123');
    expect(arg.entries).toHaveLength(MERGED_TRACKS.length);
    expect(arg.entries[0]).toEqual(expect.objectContaining({
      canonicalKey: expect.stringMatching(/^at:/),
      moodKey: 'intense',
    }));
  });

  it('records HR-branch serves under the synthetic bio moodKey', async () => {
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running' }));

    const arg = serveLedger.recordServes.mock.calls.at(-1)[0];
    expect(arg.entries[0].moodKey).toBe('bio:peak:running');
    expect(arg.entries[0].bioState).toEqual(expect.objectContaining({ tempoBand: 'peak', activity: 'running' }));
  });

  it('a ledger write failure never breaks the playlist emit', async () => {
    serveLedger.recordServes.mockRejectedValueOnce(new Error('mongo down'));
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('HR-branch generations flow through v2 under the synthetic bio moodKey (bypass structurally closed)', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running' }));

    expect(orchestrator.generateV2).toHaveBeenCalledWith(expect.objectContaining({
      moodKey: 'bio:peak:running',
    }));
  });
});

describe('HR physiological validation (Bug: HR=0 / garbage / stale)', () => {
  it('rejects a non-physiological logged HR and falls back to resting', async () => {
    mockBiometricLogs([{ heartRate: 0, activity: 'x' }]);
    MedicalProfile.findOne.mockResolvedValue({ restingHeartRate: 60 }); // resting baseline (T3.3)
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('request_heart_playlist', { mode: 'live', reqId: 11 });
    await new Promise(r => setTimeout(r, 50));
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ heartRate: 60 }) }),
    );
  });
});

describe('mood-aware fallback when the LLM fails (zero-tolerance holds without AI)', () => {
  readStoredLibraryAsIs();
  it('builds a strictly on-vibe playlist instead of off-vibe library tracks', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 429'));
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));

    // The v2 fallback carried the strict mood exclude_genres (never a plain top-affinity dump).
    const call = orchestrator.generateV2.mock.calls.find(c => c[0].aiParams && c[0].aiParams.exclude_genres);
    expect(call).toBeDefined();
    expect(call[0].discoveryTracks).toEqual([]); // library-only, never a failing Spotify dependency
    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({
      trigger: 'emotion', fallback: true,
    }));
  });
});

// ── Layer 1: vibe sourcing + personalization (the critic left the hot path) ───

describe('vibe pipeline wiring (Spotify)', () => {
  it('Spotify fetchTracks closure sources from vibe playlists and personalizes — the critic NEVER runs in the hot path', async () => {
    spotify.fetchVibeDiscovery.mockResolvedValue([{ id: 'r1', artists: [{ id: 'a1' }] }]);
    spotify.getArtistsGenres.mockResolvedValue({ a1: ['afrobeat'] });

    let captured;
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
      captured = fetchTracks;
      return { params: AI_PARAMS, tracks: [] };
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));

    // BE-231: the port is (params, query); the closure sends the query and nothing of the params.
    const query = Object.freeze({ seed_genres: ['afrobeat'], mood_keywords: ['heavy'], playlist_queries: ['beast mode'] });
    const result = await captured({ ...AI_PARAMS, target_bpm: 151, mood_keywords: ['heavy'], playlist_queries: ['beast mode'] }, query);

    expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
    expect(spotify.fetchVibeDiscovery).toHaveBeenCalledWith('spotify-access-token', query, { limit: 60 });
    expect(spotify.fetchVibeDiscovery.mock.calls[0][1]).toBe(query);
    expect(playlistMixer.personalizeWhitelist).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ id: 'r1', genres: ['afrobeat'] })]),
      expect.objectContaining({ genreSet: expect.anything(), knownArtistIds: expect.anything() }),
    );
    // Phase 7: vibe judgment is worker-side enrichment now — zero LLM in the closure.
    expect(geminiEngine.critiqueTrackVibe).not.toHaveBeenCalled();
    expect(result).toEqual([{ id: 'r1', artists: [{ id: 'a1' }], provider: 'spotify', artistIds: ['a1'], genres: ['afrobeat'] }]);
  });

  it('BE-231: the Spotify closure called without a query sends nothing and returns [] (fails closed)', async () => {
    spotify.fetchVibeDiscovery.mockResolvedValue([{ id: 'r1', artists: [{ id: 'a1' }] }]);
    let captured;
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
      captured = fetchTracks;
      return { params: AI_PARAMS, tracks: [] };
    });
    await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));
    spotify.fetchVibeDiscovery.mockClear();

    expect(await captured({ ...AI_PARAMS, playlist_queries: ['beast mode'] })).toEqual([]);
    expect(await captured({ ...AI_PARAMS }, undefined)).toEqual([]);
    expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
  });
});

// ── Socket event dispatch wiring ──────────────────────────────────────────────
// Verify that socket events route to the correct trigger.
// Uses fake timers only for the 60s debounce test.

describe('socket event dispatch wiring', () => {
  it('emotion_update stores taps without triggering generation', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('emotion_update', { taps: [{ x: 0.5, y: 0.5 }], textPrompt: 'chill' });

    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
  });

  it('request_playlist calls generateAndEmitPlaylist with emotion trigger', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);

    const taps = [{ x: 0.3, y: 0.6 }];
    socket._trigger('emotion_update', { taps, textPrompt: 'study' });
    socket._trigger('request_playlist');

    // Wait for the async pipeline to settle
    await new Promise(r => setTimeout(r, 50));

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ emotionTaps: taps, textPrompt: 'study' })
    );
  });

  it('2 consecutive track_skipped events trigger the pipeline', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('track_skipped');
    socket._trigger('track_skipped');

    await new Promise(r => setTimeout(r, 50));

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalled();
  });

  // W4-001/D11 re-pin: the confirmed change must now CROSS A BAND to recalibrate — the
  // buffer this serves is keyed `bio:<band>:<activity>`, so a same-band confirmation
  // (the old 65→80) produced an identical key and burned a generation for nothing.
  it('biometric_push debounce fires pipeline after 60s on a confirmed band crossing', async () => {
    jest.useFakeTimers();

    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true }); // band transitions auto-drive only in Live mode

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });  // resting
    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 95 } });  // → active

    jest.advanceTimersByTime(60_000);

    jest.useRealTimers();

    // Give real async time to settle
    await new Promise(r => setTimeout(r, 50));

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ heartRate: 95 }) })
    );
  });

  it('a confirmed change INSIDE one band settles without recalibrating (D11)', async () => {
    jest.useFakeTimers();

    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });
    geminiEngine.adjustBiometricPlaylist.mockClear();

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 60 } });
    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 85 } }); // Δ25, still resting

    jest.advanceTimersByTime(60_000);
    jest.useRealTimers();
    await new Promise(r => setTimeout(r, 50));

    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
    expect(socket.emit).toHaveBeenCalledWith('recalibration_cancelled', { reason: 'band_unchanged' });
    // ...but the confirmed heart rate still tracks the body.
    expect(_debounceMap.get(socket.id).stableHR).toBe(85);
  });
});

// ── handleBiometricReading (direct call, bypasses socket event) ───────────────

describe('handleBiometricReading (direct)', () => {
  it('is exported and callable without a socket event', () => {
    const { handleBiometricReading } = require('../app/sockets/biometricHandler');
    expect(typeof handleBiometricReading).toBe('function');
  });

  it('emits biometric_ack on a valid garmin reading', () => {
    const { handleBiometricReading } = require('../app/sockets/biometricHandler');
    const socket = { id: 'direct-test-1', emit: jest.fn(), data: { user: { _id: 'u1' } } };
    const raw = { heartRate: 90, activityType: 6, startTimeLocal: '2026-06-21T10:00:00' };

    handleBiometricReading(socket, 'garmin', raw);

    expect(socket.emit).toHaveBeenCalledWith('biometric_ack', {
      normalized: expect.objectContaining({ heartRate: 90, activity: 'walking', source: 'garmin' }),
    });
  });

  // W4-D07: the mock now derives `recordedAt` from `startTimeLocal` the same way the real
  // `fromGarmin` adapter does, so a garbage provider timestamp can finally be proven
  // rejected END-TO-END through this suite instead of only being reasoned about against
  // the real adapter in isolation. `isValidReading` has rejected an unparseable Date since
  // W4-001; what was missing was a seam that could ever reach that branch here.
  it('rejects an unparseable provider timestamp end-to-end (W4-D07)', () => {
    const { handleBiometricReading } = require('../app/sockets/biometricHandler');
    const socket = { id: 'direct-test-1b', emit: jest.fn(), data: { user: { _id: 'u1b' } } };
    const raw = { heartRate: 90, activityType: 6, startTimeLocal: 'not-a-real-timestamp' };

    handleBiometricReading(socket, 'garmin', raw);

    expect(socket.emit).toHaveBeenCalledWith('connection_error', { message: 'Invalid biometric reading' });
    expect(socket.emit).not.toHaveBeenCalledWith('biometric_ack', expect.anything());
  });

  it('emits connection_error on unknown source', () => {
    const { handleBiometricReading } = require('../app/sockets/biometricHandler');
    const socket = { id: 'direct-test-2', emit: jest.fn(), data: { user: { _id: 'u2' } } };

    handleBiometricReading(socket, 'unknown_device', {});

    expect(socket.emit).toHaveBeenCalledWith('connection_error', expect.objectContaining({ message: expect.any(String) }));
  });
});

// ── handleBiometricReading — immediate (5-min watch) mode ─────────────────────

describe('handleBiometricReading immediate mode', () => {
  const { handleBiometricReading, _debounceMap } = require('../app/sockets/biometricHandler');

  it('still emits biometric_ack', () => {
    const socket = makeSocket();
    handleBiometricReading(socket, 'garmin', { heartRate: 100 }, { immediate: true });
    expect(socket.emit).toHaveBeenCalledWith('biometric_ack',
      expect.objectContaining({ normalized: expect.objectContaining({ heartRate: 100 }) }));
  });

  it('triggers generation on the first reading (no prior baseline)', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true }); // band transitions auto-drive only in Live mode
    handleBiometricReading(socket, 'garmin', { heartRate: 140 }, { immediate: true });
    await new Promise(r => setTimeout(r, 50));
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledTimes(1);
  });

  // W4-001/D11 re-pin: the watch lane triggers on the BAND, not a ±25 bpm delta. Both of
  // these used to assert the delta gate — and the negative one asserted it on a socket that
  // was never in Live mode, so it would have passed whatever the gate did.
  it('does NOT re-trigger on a large jump that stays inside one band', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });
    handleBiometricReading(socket, 'garmin', { heartRate: 60 }, { immediate: true }); // resting
    await new Promise(r => setTimeout(r, 50));
    geminiEngine.adjustBiometricPlaylist.mockClear();
    handleBiometricReading(socket, 'garmin', { heartRate: 85 }, { immediate: true }); // Δ25, still resting
    await new Promise(r => setTimeout(r, 50));
    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
  });

  it('re-triggers on a band crossing the old 25 bpm gate would have missed', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });
    handleBiometricReading(socket, 'garmin', { heartRate: 115 }, { immediate: true }); // active
    await new Promise(r => setTimeout(r, 50));
    geminiEngine.adjustBiometricPlaylist.mockClear();
    handleBiometricReading(socket, 'garmin', { heartRate: 125 }, { immediate: true }); // Δ10 → peak
    await new Promise(r => setTimeout(r, 50));
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledTimes(1);
  });

  it('never starts the 60s debounce (no recalibration_pending, timer stays null)', () => {
    const socket = makeSocket();
    handleBiometricReading(socket, 'garmin', { heartRate: 100 }, { immediate: true });
    handleBiometricReading(socket, 'garmin', { heartRate: 130 }, { immediate: true });
    const events = socket.emit.mock.calls.map(c => c[0]);
    expect(events).not.toContain('recalibration_pending');
    expect(_debounceMap.get(socket.id).timer).toBeNull();
  });
});

// ── W4-D05 · the watch lane must not flap at a band cut ───────────────────────
// This lane has no debounce, so W4-001's symmetric band trigger re-served the shadow buffer
// on EVERY 5-minute ping while the wearer's resting HR oscillated across the 90 cut — each
// flip changing their music and burning a serve. Counted here at the SERVE, not at the
// predicate; wave4.bandHysteresis.test.js pins the trigger maths.

describe('W4-D05 — a resting oscillation across a cut does not re-serve every ping', () => {
  const { handleBiometricReading } = require('../app/sockets/biometricHandler');

  const liveWatch = () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true }); // the lane only auto-drives in Live mode
    return socket;
  };

  // Each ping is given real async time to settle so an in-flight generation can never
  // collapse a later trigger and flatter the count.
  const ping = async (socket, hr) => {
    handleBiometricReading(socket, 'garmin', { heartRate: hr, activityType: 0 }, { immediate: true });
    await new Promise(r => setTimeout(r, 50));
  };

  afterEach(() => { delete process.env.WAVE4_RECAL_STATE_TRIGGER_DISABLED; });

  it('serves at most once for an 88↔93 oscillation, after the baseline', async () => {
    const socket = liveWatch();
    await ping(socket, 88);                       // first reading — the unavoidable baseline serve
    geminiEngine.adjustBiometricPlaylist.mockClear();

    for (const hr of [93, 88, 93, 88, 93, 88, 93, 88]) await ping(socket, hr);

    expect(geminiEngine.adjustBiometricPlaylist.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('still serves the genuine 115→121 crossing (W4-001 D11 stays fixed)', async () => {
    const socket = liveWatch();
    await ping(socket, 115);
    geminiEngine.adjustBiometricPlaylist.mockClear();

    await ping(socket, 121);

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledTimes(1);
  });

  it('WAVE4_RECAL_STATE_TRIGGER_DISABLED restores the W4-001 flap without a revert (S11)', async () => {
    process.env.WAVE4_RECAL_STATE_TRIGGER_DISABLED = 'true';
    const socket = liveWatch();
    await ping(socket, 88);
    geminiEngine.adjustBiometricPlaylist.mockClear();

    for (const hr of [93, 88, 93, 88]) await ping(socket, hr);

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledTimes(4);
  });
});

// ── Activity-mode change trigger (Bug 4) ──────────────────────────────────────

describe('activity-mode change triggers regeneration', () => {
  const { handleBiometricReading } = require('../app/sockets/biometricHandler');

  it('immediate: re-triggers on a new activity even when HR is flat', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });
    handleBiometricReading(socket, 'garmin', { heartRate: 100, activityType: 0 }, { immediate: true }); // resting
    await new Promise(r => setTimeout(r, 50));
    geminiEngine.adjustBiometricPlaylist.mockClear();

    handleBiometricReading(socket, 'garmin', { heartRate: 100, activityType: 1 }, { immediate: true }); // running, same HR
    await new Promise(r => setTimeout(r, 50));

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledTimes(1);
  });

  it('immediate: does NOT re-trigger when neither the activity nor the band moved', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });
    handleBiometricReading(socket, 'garmin', { heartRate: 100, activityType: 0 }, { immediate: true });
    await new Promise(r => setTimeout(r, 50));
    geminiEngine.adjustBiometricPlaylist.mockClear();

    handleBiometricReading(socket, 'garmin', { heartRate: 110, activityType: 0 }, { immediate: true }); // same band, same activity
    await new Promise(r => setTimeout(r, 50));

    expect(geminiEngine.adjustBiometricPlaylist).not.toHaveBeenCalled();
  });

  it('streaming: starts recalibration on an activity change with a small HR delta', () => {
    const socket = makeSocket();
    handleBiometricReading(socket, 'garmin', { heartRate: 100, activityType: 0 }); // baseline resting
    handleBiometricReading(socket, 'garmin', { heartRate: 103, activityType: 1 }); // delta 3, resting→running

    const events = socket.emit.mock.calls.map(c => c[0]);
    expect(events).toContain('recalibration_pending');
  });
});

// ── THE FLIP (variance engine, Phase 6): v2 serves; legacy is the frozen rollback ──

describe('the sealed engine — v2 is the only serving path', () => {
  const orchestrator = require('../app/services/generation/orchestrator');
  const INTENSE = [{ x: 0.1, y: 0.95 }];

  it('generateV2 gets the mood, LLM params, discovery and live biometrics — unconditionally', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: INTENSE }));

    expect(orchestrator.generateV2).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'user-123',
      moodKey: 'intense',
      aiParams: AI_PARAMS,
      discoveryTracks: DISCOVERY_TRACKS,
      live: expect.objectContaining({ heartRate: 80 }),
    }));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('a stale SELECTION_V2 env var changes nothing (the flag is dead)', async () => {
    process.env.SELECTION_V2 = 'false';
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: INTENSE }));

    expect(orchestrator.generateV2).toHaveBeenCalled();
    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    delete process.env.SELECTION_V2;
  });

  it('records the resolved moodKey on the session (synthetic bio:* for the HR branch)', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: INTENSE }));
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({ moodKey: 'intense' }));

    PlaylistSession.create.mockClear();
    await generateAndEmitPlaylist(makeSocket(), 'biometric', makeState());
    expect(PlaylistSession.create).toHaveBeenCalledWith(
      expect.objectContaining({ moodKey: expect.stringMatching(/^bio:/) })
    );
  });
});

// ── Generation timeout (hard wall-clock bound) ────────────────────────────────
// A generation must never hold the in-flight lock indefinitely: a Spotify 429 storm
// (withRetry waits out each Retry-After) or an LLM outage could otherwise wedge the
// socket for minutes, so every later request_playlist hits the guard and the user
// gets no reply. We hang the pipeline at its first await and drive the fake clock.

describe('generation timeout (hard wall-clock bound)', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('times out a hung generation: releases the lock and emits playlist_error for a user trigger', () => {
    User.findById.mockReturnValue(new Promise(() => {})); // never resolves → pipeline hangs
    jest.useFakeTimers();
    const socket = makeSocket();
    const state  = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 42 });

    generateAndEmitPlaylist(socket, 'emotion', state); // do NOT await — it never resolves
    expect(state.generating).toBe(true);               // lock claimed synchronously

    jest.advanceTimersByTime(31_000);                  // fire the wall-clock timeout

    expect(state.generating).toBe(false);              // lock released by the timeout
    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({
      reqId:   42,
      message: expect.stringMatching(/tim(e|ed)\s?out/i),
    }));
  });

  it('a background (biometric) timeout releases the lock WITHOUT a spurious playlist_error', () => {
    User.findById.mockReturnValue(new Promise(() => {}));
    jest.useFakeTimers();
    const socket = makeSocket();
    const state  = makeState();

    generateAndEmitPlaylist(socket, 'biometric', state);
    jest.advanceTimersByTime(31_000);

    expect(state.generating).toBe(false);              // lock still released
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });

  it('a hung generation that later resolves does NOT emit a stale playlist after it timed out', async () => {
    let resolveUser;
    User.findById.mockReturnValue(new Promise(r => { resolveUser = r; }));
    jest.useFakeTimers();
    const socket = makeSocket();
    const state  = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }] });

    generateAndEmitPlaylist(socket, 'emotion', state);
    jest.advanceTimersByTime(31_000);                  // timeout: error emitted, lock freed, epoch bumped
    socket.emit.mockClear();                           // ignore the timeout error; watch for a stale emit

    jest.useRealTimers();
    resolveUser(SPOTIFY_USER);                         // the abandoned pipeline resumes...
    await new Promise(r => setTimeout(r, 50));         // ...and runs to completion

    // ...but every emit in the superseded run is epoch-guarded → no stale playlist reaches the client.
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
  });
});

// ── Live-mode band recalibration (Part 2b, slice 4) ───────────────────────────
// In Live mode a CONFIRMED band transition SERVES the precompiled buffer for the new
// band instead of generating fresh (§3.4). Manual users are never auto-driven (the
// mode-gate). Serves are recorded ONLY when a buffer is actually PLAYED (§3.5).

describe('Live-mode band recalibration (slice 4)', () => {
  const serveLedger  = require('../app/services/ledger/serveLedger');
  const orchestrator = require('../app/services/generation/orchestrator');

  const BUFFER_TRACKS = [
    { id: 'b1', uri: 'spotify:track:b1', title: 'Buffered One', artist: 'Artist X' },
    { id: 'b2', uri: 'spotify:track:b2', title: 'Buffered Two', artist: 'Artist Y' },
  ];
  function warmBuffer() {
    shadowBufferRepo.getBuffer.mockResolvedValue({
      tracks: BUFFER_TRACKS, familiar: 1, discovery: 1, targets: { bpmCenter: 150 }, builtAt: Date.now(),
    });
  }

  it('mode-gate: a Manual-mode socket is never auto-driven on a band transition', async () => {
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: false, stableHR: 150, latestActivity: 'running' }));

    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
    expect(orchestrator.generateV2).not.toHaveBeenCalled();
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('warm buffer: serves the precompiled buffer instantly, without a fresh generation', async () => {
    warmBuffer();
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 150, latestActivity: 'running' }));

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call).toBeDefined();
    expect(call[1]).toMatchObject({ trigger: 'biometric', buffered: true, familiar: 1, discovery: 1 });
    expect(call[1].tracks).toHaveLength(BUFFER_TRACKS.length);
    expect(shadowBufferRepo.getBuffer).toHaveBeenCalledWith('user-123', 'bio:peak:running');
    expect(orchestrator.generateV2).not.toHaveBeenCalled(); // served from buffer — zero Groq spend
  });

  it('§3.5 serve-on-play: serving a warm buffer records serves for the played tracks under the bio moodKey', async () => {
    warmBuffer();
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 150, latestActivity: 'running' }));

    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
    const arg = serveLedger.recordServes.mock.calls.at(-1)[0];
    expect(arg.entries).toHaveLength(BUFFER_TRACKS.length);
    expect(arg.entries[0]).toEqual(expect.objectContaining({
      canonicalKey: expect.stringMatching(/^at:/),
      moodKey: 'bio:peak:running',
      bioState: expect.objectContaining({ tempoBand: 'peak', activity: 'running' }),
    }));
  });

  it('§3.5 precompile records NO serves: warming the buffer store never triggers recordServes', async () => {
    // A biometric generation warms the buffer (setBuffer) AND emits the play. recordServes
    // must fire exactly once — for the emitted PLAY — never a second time for the STORE.
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running' }));

    expect(shadowBufferRepo.setBuffer).toHaveBeenCalledTimes(1); // the precompile store happened
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);   // ...but it recorded ZERO extra serves
  });

  it('cold buffer: shows the assembling loader, then falls back to a one-time live generation', async () => {
    shadowBufferRepo.getBuffer.mockResolvedValue(null); // cold — no buffer for this band yet
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 150, latestActivity: 'running' }));

    expect(socket.emit).toHaveBeenCalledWith('live_assembling', expect.objectContaining({
      message: expect.stringMatching(/assembling your live biometric soundscape/i),
    }));
    expect(orchestrator.generateV2).toHaveBeenCalled(); // the one-time live fallback ran
  });
});

// ── W4-009: taxonomy-state-triggered recalibration (D11's full fix) ────────────
// `liveStateAdapter.onlineUpdate` is mocked (see the top-of-file jest.mock) so these pins drive
// the WIRING deterministically: does a reported regime change reach `recalibrateForBand`, is the
// Manual-mode gate still the one gate that decides whether anything is ever SERVED, and does the
// S11 kill-switch really stop the adapter from being called at all. The engine's own dwell/
// hysteresis math is `liveStateAdapter.test.js`'s job, not this file's.

describe('W4-009 — state-triggered recalibration (liveStateAdapter wiring)', () => {
  const BUFFER_TRACKS = [
    { id: 'ws1', uri: 'spotify:track:ws1', title: 'Warm State One', artist: 'Artist Z' },
  ];
  function warmBuffer() {
    shadowBufferRepo.getBuffer.mockResolvedValue({
      tracks: BUFFER_TRACKS, familiar: 1, discovery: 0, targets: { bpmCenter: 90 }, builtAt: Date.now(),
    });
  }
  const regimeChange = (over = {}) => ({
    ok: true, transitioned: true, from: 'deep-rest', to: 'simmering-tension', band: 'resting', regimeChanged: true, ...over,
  });

  afterEach(() => { delete process.env.WAVE4_RECAL_STATE_TRIGGER_DISABLED; });

  it('a taxonomy regime change recalibrates even with NO HR-band crossing at all', async () => {
    liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange());
    warmBuffer();
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    // A single resting-band reading — the OLD HR-band gate alone fires nothing on a first ping
    // with no confirmed prior band, so this proves the STATE path, not a coincidence of the band gate.
    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({ level: 65 }),
      expect.objectContaining({ activity: 'running', now: expect.any(Number) }),
    );
    const call = socket.emit.mock.calls.find((c) => c[0] === 'playlist_ready');
    expect(call).toBeDefined();
    expect(call[1]).toMatchObject({ buffered: true });
  });

  // W4-015 (soak finding): without a personal baseline, every axis keyed to the user's own
  // hour-of-day HR (arousal, exertion's measured term, stress, recovery, fatigue) has nothing to
  // compare against and abstains — a full-day soak across every persona showed them all settling
  // into the SAME low-confidence default state. `peekBaselines` (already used by the generation
  // path a few lines above this seam) is the existing cheap, cached, best-effort read for exactly
  // this.
  it('fetches this user\'s personal baselines and forwards them to the adapter', async () => {
    liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange({ transitioned: false, regimeChanged: false }));
    baselines.peekBaselines.mockResolvedValue({ rhrMedian: 48, rhrMAD: 3 });
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(baselines.peekBaselines).toHaveBeenCalledWith('user-123');
    expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledWith(
      'user-123',
      expect.anything(),
      expect.objectContaining({ baselines: { rhrMedian: 48, rhrMAD: 3 } }),
    );
  });

  it('a peekBaselines rejection degrades to no baseline rather than losing the reading', async () => {
    liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange({ transitioned: false, regimeChanged: false }));
    baselines.peekBaselines.mockRejectedValue(new Error('redis down'));
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledWith(
      'user-123',
      expect.anything(),
      expect.objectContaining({ baselines: null }),
    );
  });

  // W4-D57: `peekBaselines` is a Redis round trip + an AES-256-GCM decrypt + a
  // `[biometric-access]` audit line. The GENERATION path pays that once per playlist; the pin
  // above put it on the READING path, where a live socket pays it several times a minute — for a
  // 30-day median whose own freshness window is six HOURS. So the blob is held on the socket for
  // `LIVE_BASELINE_HOLD_MS` and the cost tracks wall-clock instead of reading rate.
  describe('the per-reading baseline read is bounded (W4-D57)', () => {
    const { handleBiometricReading, LIVE_BASELINE_HOLD_MS } = require('../app/sockets/biometricHandler');
    const T0 = Date.parse('2026-06-21T19:00:00.000Z');
    const push = (socket, hr, atMs) => handleBiometricReading(
      socket, 'garmin', { heartRate: hr, startTimeLocal: new Date(atMs).toISOString() }, { now: atMs },
    );
    const settled = () => new Promise((r) => setTimeout(r, 50));

    it('peeks ONCE for a burst of readings, and forwards the same blob to every one', async () => {
      liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange({ transitioned: false, regimeChanged: false }));
      baselines.peekBaselines.mockResolvedValue({ rhrMedian: 48, rhrMAD: 3 });
      const socket = makeSocket();

      // Five readings inside one hold window — a minute of a 12 s watch stream.
      for (let i = 0; i < 5; i++) push(socket, 65 + i, T0 + i * 12_000);
      await settled();

      // The MULTIPLICITY is the pin, not a raw call count: N readings, one read of the blob.
      expect(baselines.peekBaselines).toHaveBeenCalledTimes(1);
      expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledTimes(5);
      for (const call of liveStateAdapter.onlineUpdate.mock.calls) {
        expect(call[2]).toEqual(expect.objectContaining({ baselines: { rhrMedian: 48, rhrMAD: 3 } }));
      }
    });

    it('re-reads once the hold window has elapsed, and not one tick sooner', async () => {
      liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange({ transitioned: false, regimeChanged: false }));
      baselines.peekBaselines.mockResolvedValue({ rhrMedian: 48 });
      const socket = makeSocket();

      push(socket, 65, T0);
      push(socket, 66, T0 + LIVE_BASELINE_HOLD_MS - 1);   // still held
      push(socket, 67, T0 + LIVE_BASELINE_HOLD_MS);       // window closed
      await settled();

      expect(baselines.peekBaselines).toHaveBeenCalledTimes(2);
    });

    it("holds the blob per SOCKET, so one user never inherits another user's baselines", async () => {
      liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange({ transitioned: false, regimeChanged: false }));
      baselines.peekBaselines.mockImplementation(async (uid) => ({ rhrMedian: uid === 'user-123' ? 48 : 71 }));
      const a = makeSocket('user-123');
      const b = makeSocket('user-999');

      push(a, 65, T0);
      push(b, 65, T0);
      await settled();

      expect(baselines.peekBaselines).toHaveBeenCalledTimes(2);
      const seen = new Map(liveStateAdapter.onlineUpdate.mock.calls.map((c) => [c[0], c[2].baselines]));
      expect(seen.get('user-123')).toEqual({ rhrMedian: 48 });
      expect(seen.get('user-999')).toEqual({ rhrMedian: 71 });
    });

    it('a FAILED peek is not held — the next reading retries instead of inheriting the hole', async () => {
      liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange({ transitioned: false, regimeChanged: false }));
      baselines.peekBaselines
        .mockRejectedValueOnce(new Error('redis down'))
        .mockResolvedValue({ rhrMedian: 48 });
      const socket = makeSocket();

      push(socket, 65, T0);
      await settled();                       // let the rejection settle and clear the hold
      push(socket, 66, T0 + 1000);           // still inside the window a SUCCESS would have held
      await settled();

      expect(baselines.peekBaselines).toHaveBeenCalledTimes(2);
      expect(liveStateAdapter.onlineUpdate.mock.calls.at(0)[2])
        .toEqual(expect.objectContaining({ baselines: null }));
      expect(liveStateAdapter.onlineUpdate.mock.calls.at(-1)[2])
        .toEqual(expect.objectContaining({ baselines: { rhrMedian: 48 } }));
    });
  });

  // W4-D72: the nights, on the lane that updates per reading.
  //
  // W4-D68 wired §M.6's sleep-debt accumulator — the 0.6-weighted DOMINANT term of the fatigue
  // axis — into `targetsBuilder` and `stateVector.worker` and deliberately skipped this one,
  // because a `MorningState` read per READING is exactly the defect W4-D57 had just closed for
  // `peekBaselines`. So the same user's fatigue was debt-weighted when a playlist was generated
  // and an HRV trend alone one second later on the socket. The answer is the same one W4-D57
  // built: fetch it here, HOLD it on the socket — and hold it far longer, because a night history
  // is produced by a nightly job and cannot move more than once a day.
  //
  // Unlike the baseline blob, the nights are taken AS THEY LAND and never awaited: this is a
  // Mongo round trip on a lane that fires per wearable sample, and a stalled primary must not be
  // able to hold the taxonomy posterior hostage for one term of one axis. So the first reading of
  // each hold window scores with no sleep evidence — exactly as every reading did before — and
  // the next one carries it. The pins below assert that shape on purpose, not around it.
  describe("the live lane's night history (W4-D72)", () => {
    const { handleBiometricReading, LIVE_NIGHTS_HOLD_MS } = require('../app/sockets/biometricHandler');
    const T0 = Date.parse('2026-06-21T19:00:00.000Z');
    const NIGHTS = [{ deep: 45, light: 170, rem: 40 }, { deep: 50, light: 180, rem: 45 }];
    const push = (socket, hr, atMs) => handleBiometricReading(
      socket, 'garmin', { heartRate: hr, startTimeLocal: new Date(atMs).toISOString() }, { now: atMs },
    );
    const settled = () => new Promise((r) => setTimeout(r, 50));

    beforeEach(() => {
      liveStateAdapter.onlineUpdate.mockResolvedValue(
        regimeChange({ transitioned: false, regimeChanged: false }),
      );
    });

    it("reads this listener's consolidated nights and forwards them as the engine's sleep evidence", async () => {
      sleepHistoryRepo.readNightHistory.mockResolvedValue(NIGHTS);
      const socket = makeSocket();

      // Two readings, because the FIRST is the one that warms the hold. Whether it also carries
      // the nights depends on whether the read outran the Redis peek, which is a race this pin
      // has no business asserting either way — by the second reading it has landed regardless.
      push(socket, 65, T0);
      await settled();
      push(socket, 66, T0 + 12_000);
      await settled();

      expect(sleepHistoryRepo.readNightHistory).toHaveBeenCalledWith('user-123');
      expect(liveStateAdapter.onlineUpdate).toHaveBeenLastCalledWith(
        'user-123',
        expect.anything(),
        expect.objectContaining({ sleep: { history: NIGHTS } }),
      );
    });

    // The pin that encodes the design decision above, and the one the full-stack soak found:
    // `sim/replay.js`'s `flush()` drains MICROTASKS ONLY (deliberately — it must work under fake
    // timers), so a lane that awaits real Mongo I/O is a lane the harness can never see complete.
    // A database that never answers must cost the sleep evidence and nothing else.
    it('a night read that never settles does not delay the posterior by one reading', async () => {
      sleepHistoryRepo.readNightHistory.mockReturnValue(new Promise(() => {}));  // never resolves
      const socket = makeSocket();

      push(socket, 65, T0);
      await settled();

      expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledTimes(1);
      expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledWith(
        'user-123', expect.anything(), expect.objectContaining({ sleep: {} }),
      );
    });


    it('no consolidated nights → the empty shape, byte-identical to the pre-W4-D72 call', async () => {
      sleepHistoryRepo.readNightHistory.mockResolvedValue([]);
      const socket = makeSocket();

      push(socket, 65, T0);
      await settled();

      expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledWith(
        'user-123', expect.anything(), expect.objectContaining({ sleep: {} }),
      );
    });

    it('a failed history read degrades to the empty shape rather than losing the reading', async () => {
      sleepHistoryRepo.readNightHistory.mockRejectedValue(new Error('mongo down'));
      const socket = makeSocket();

      push(socket, 65, T0);
      await settled();

      expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledWith(
        'user-123', expect.anything(), expect.objectContaining({ sleep: {} }),
      );
    });

    it('reads ONCE for a burst of readings inside the window (single-flight)', async () => {
      sleepHistoryRepo.readNightHistory.mockResolvedValue(NIGHTS);
      const socket = makeSocket();

      // Five readings inside one hold window — a minute of a 12 s watch stream.
      for (let i = 0; i < 5; i++) push(socket, 65 + i, T0 + i * 12_000);
      await settled();

      // The MULTIPLICITY is the pin, not a raw call count: N readings, one read of the history.
      expect(sleepHistoryRepo.readNightHistory).toHaveBeenCalledTimes(1);
      expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledTimes(5);
      // …and once the read has landed, every subsequent reading in the window carries it.
      push(socket, 70, T0 + 5 * 12_000);
      await settled();
      expect(sleepHistoryRepo.readNightHistory).toHaveBeenCalledTimes(1);
      expect(liveStateAdapter.onlineUpdate.mock.calls.at(-1)[2])
        .toEqual(expect.objectContaining({ sleep: { history: NIGHTS } }));
    });

    it('re-reads once the hold window has elapsed, and not one tick sooner', async () => {
      sleepHistoryRepo.readNightHistory.mockResolvedValue(NIGHTS);
      const socket = makeSocket();

      push(socket, 65, T0);
      push(socket, 66, T0 + LIVE_NIGHTS_HOLD_MS - 1);   // still held
      push(socket, 67, T0 + LIVE_NIGHTS_HOLD_MS);       // window closed
      await settled();

      expect(sleepHistoryRepo.readNightHistory).toHaveBeenCalledTimes(2);
    });

    // The whole point of a SEPARATE constant: a night history is written once a night, a baseline
    // blob refreshes every six hours. Holding the nights for only the baseline window would pay a
    // Mongo round trip a minute for data that provably cannot have changed.
    it('is held far longer than the baseline blob, because it moves far less often', () => {
      const { LIVE_BASELINE_HOLD_MS } = require('../app/sockets/biometricHandler');
      expect(LIVE_NIGHTS_HOLD_MS).toBeGreaterThan(LIVE_BASELINE_HOLD_MS);
    });

    it("holds the nights per SOCKET, so one listener never inherits another's sleep", async () => {
      sleepHistoryRepo.readNightHistory.mockImplementation(async (uid) => (
        uid === 'user-123' ? NIGHTS : [{ deep: 90, light: 240, rem: 90 }]
      ));
      const a = makeSocket('user-123');
      const b = makeSocket('user-999');

      push(a, 65, T0);
      push(b, 65, T0);
      await settled();
      push(a, 66, T0 + 12_000);
      push(b, 66, T0 + 12_000);
      await settled();

      expect(sleepHistoryRepo.readNightHistory).toHaveBeenCalledTimes(2);
      // Built from every call in order, so the LAST one per user wins — by then both holds have
      // certainly landed, whichever order the two reads resolved in.
      const seen = new Map(liveStateAdapter.onlineUpdate.mock.calls.map((c) => [c[0], c[2].sleep]));
      expect(seen.get('user-123')).toEqual({ history: NIGHTS });
      expect(seen.get('user-999')).toEqual({ history: [{ deep: 90, light: 240, rem: 90 }] });
    });

    it('a FAILED read is not held — the next reading retries instead of inheriting the hole', async () => {
      sleepHistoryRepo.readNightHistory
        .mockRejectedValueOnce(new Error('mongo down'))
        .mockResolvedValue(NIGHTS);
      const socket = makeSocket();

      push(socket, 65, T0);
      await settled();
      push(socket, 66, T0 + 1000);           // still inside the window a SUCCESS would have held
      await settled();
      push(socket, 67, T0 + 2000);           // the retry has landed by now
      await settled();

      expect(sleepHistoryRepo.readNightHistory).toHaveBeenCalledTimes(2);
      expect(liveStateAdapter.onlineUpdate.mock.calls.at(0)[2])
        .toEqual(expect.objectContaining({ sleep: {} }));
      expect(liveStateAdapter.onlineUpdate.mock.calls.at(-1)[2])
        .toEqual(expect.objectContaining({ sleep: { history: NIGHTS } }));
    });

    it('the history read is not even attempted while the hysteresis kill switch is set', async () => {
      const { RECAL_HYSTERESIS_FLAG } = require("../app/sockets/biometricHandler");
      const prev = process.env[RECAL_HYSTERESIS_FLAG];
      process.env[RECAL_HYSTERESIS_FLAG] = '1';
      try {
        const socket = makeSocket();
        push(socket, 65, T0);
        await settled();
        expect(sleepHistoryRepo.readNightHistory).not.toHaveBeenCalled();
      } finally {
        if (prev === undefined) delete process.env[RECAL_HYSTERESIS_FLAG];
        else process.env[RECAL_HYSTERESIS_FLAG] = prev;
      }
    });
  });

  it('no regime change → the adapter is consulted but nothing extra is served', async () => {
    liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange({ transitioned: false, regimeChanged: false }));
    warmBuffer();
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(liveStateAdapter.onlineUpdate).toHaveBeenCalled();
    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
  });

  it('Manual mode: the posterior still advances (kept warm) but the mode-gate still blocks the serve', async () => {
    liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange());
    warmBuffer();
    const socket = makeSocket();
    registerBiometricHandler(socket); // liveMode defaults false — never toggled on

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(liveStateAdapter.onlineUpdate).toHaveBeenCalled();
    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('Redis-down degradation (adapter reports ok:false) never recalibrates from this path', async () => {
    liveStateAdapter.onlineUpdate.mockResolvedValue({
      ok: false, transitioned: false, from: null, to: null, band: null, regimeChanged: false,
    });
    warmBuffer();
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
  });

  it('S11 kill-switch: WAVE4_RECAL_STATE_TRIGGER_DISABLED stops the adapter from being called at all', async () => {
    process.env.WAVE4_RECAL_STATE_TRIGGER_DISABLED = 'true';
    liveStateAdapter.onlineUpdate.mockResolvedValue(regimeChange());
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(liveStateAdapter.onlineUpdate).not.toHaveBeenCalled();
  });

  it('a rejected/unusable reading (filtered.level === null) never reaches the adapter', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    // A future-dated reading fails the S6 gate on a first-ever reading (no confirmed HR to
    // propagate), so handleBiometricReading returns before this call's own W4-009 hook runs.
    const future = { heartRate: 90, activityType: 0, startTimeLocal: new Date(Date.UTC(2099, 0, 1)).toISOString() };
    await socket._trigger('biometric_push', { source: 'garmin', raw: future });
    await new Promise((r) => setTimeout(r, 50));

    expect(liveStateAdapter.onlineUpdate).not.toHaveBeenCalled();
  });
});

// ── W4-D34: the duplicate-serve latch ─────────────────────────────────────────
// W4-009 made a CONFIRMED taxonomy-state transition a recalibration trigger, and 20 of the
// taxonomy's 34 states sit in `band: resting` — so the DOMINANT transition class changes only
// the state's `musicPolicy`, not the band. `recalibrateForBand` is keyed by
// `syntheticBioMoodKey(stableHR, latestActivity)` = `bio:<band>:<activity>`, which such a
// transition leaves IDENTICAL, so it re-emitted the same buffer as a fresh `playlist_ready` and
// re-recorded the same tracks through the append-only serve ledger. Exposure is what `score`
// subtracts (`w_exp*exposure`), so the tracks that fit the user best were the ones being
// suppressed. §0.2.6 freezes the buffer key at `bio:<band>:<activity>`, so the buffer mechanism
// cannot express a different mix for a policy-only change — suppressing the duplicate is the fix,
// re-keying the buffer is out of scope.
describe('W4-D34 — duplicate-serve latch on the bio moodKey', () => {
  const serveLedger  = require('../app/services/ledger/serveLedger');
  const orchestrator = require('../app/services/generation/orchestrator');

  const BUFFER_TRACKS = [
    { id: 'd34a', uri: 'spotify:track:d34a', title: 'Latched One', artist: 'Artist L' },
  ];
  function warmBuffer() {
    shadowBufferRepo.getBuffer.mockResolvedValue({
      tracks: BUFFER_TRACKS, familiar: 1, discovery: 0, targets: { bpmCenter: 90 }, builtAt: Date.now(),
    });
  }
  const readyCalls = (socket) => socket.emit.mock.calls.filter((c) => c[0] === 'playlist_ready');

  afterEach(() => {
    delete process.env.WAVE4_SERVE_LATCH_DISABLED;
    delete process.env.WAVE4_RECAL_STATE_TRIGGER_DISABLED;
  });

  it('(a) a policy-only regime change re-serving the SAME key produces ONE serve and ONE ledger write', async () => {
    warmBuffer();
    const socket = makeSocket();
    // ONE state object across both calls — that is the point: the two transitions are
    // `deep-rest -> resting-content` style, same band, same activity, so the key never moves.
    const state = makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

    await recalibrateForBand(socket, state);
    await recalibrateForBand(socket, state);

    expect(readyCalls(socket)).toHaveLength(1);
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
  });

  it('(b) a real BAND change still serves — the latch guards the key, not the trigger', async () => {
    warmBuffer();
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

    await recalibrateForBand(socket, state);
    state.stableHR = 150; // resting -> peak: a genuinely different buffer
    await recalibrateForBand(socket, state);

    expect(readyCalls(socket)).toHaveLength(2);
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(2);
    expect(shadowBufferRepo.getBuffer).toHaveBeenCalledWith('user-123', 'bio:resting:resting');
    expect(shadowBufferRepo.getBuffer).toHaveBeenCalledWith('user-123', 'bio:peak:resting');
  });

  it('(b) an ACTIVITY change at constant heart rate still serves', async () => {
    warmBuffer();
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

    await recalibrateForBand(socket, state);
    state.latestActivity = 'walking';
    await recalibrateForBand(socket, state);

    expect(readyCalls(socket)).toHaveLength(2);
    expect(shadowBufferRepo.getBuffer).toHaveBeenCalledWith('user-123', 'bio:resting:walking');
  });

  it('a COLD key costs ONE generation across repeated policy-only transitions, not one each', async () => {
    shadowBufferRepo.getBuffer.mockResolvedValue(null); // cold: the fallback is a full live gen
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

    await recalibrateForBand(socket, state);
    await recalibrateForBand(socket, state);

    expect(orchestrator.generateV2).toHaveBeenCalledTimes(1);
  });

  it('no usable heart rate (null key) is never latched — the unkeyed legacy path still runs each time', async () => {
    // syntheticBioMoodKey returns null without a usable HR and the caller degrades to a legacy
    // unkeyed generation. `null === null` must NOT read as "already serving that key", or the
    // legacy path would fire once and then go silent for the rest of the socket's life.
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: null, latestActivity: 'resting' });

    await recalibrateForBand(socket, state);
    await recalibrateForBand(socket, state);

    expect(orchestrator.generateV2).toHaveBeenCalledTimes(2);
  });

  it('a generation serving under a bio key latches it, so a following policy-only transition is a no-op', async () => {
    // The other half of the same regression: a `heart` generation IS the key's music starting to
    // play, so a policy-only transition straight after it is just as duplicate as two
    // recalibrations in a row.
    warmBuffer();
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

    await generateAndEmitPlaylist(socket, 'heart', state);
    expect(readyCalls(socket)).toHaveLength(1);

    await recalibrateForBand(socket, state);
    expect(readyCalls(socket)).toHaveLength(1); // the buffer for this key is already playing
  });

  it('an EMOTION generation clears the latch — the bio buffer is no longer what is playing', async () => {
    // The latch answers "is this key's buffer already playing", not "was it ever served". A mood
    // request in between replaced the music, so the next transition back to the bio key is a
    // genuine serve. Without this the user could be stranded on a mood playlist for the rest of
    // the socket, because every resting-band transition would read as a duplicate.
    warmBuffer();
    const socket = makeSocket();
    const state = makeState({
      liveMode: true, stableHR: 65, latestActivity: 'resting', lastEmotionTaps: [{ x: 0.2, y: 0.3 }],
    });

    await recalibrateForBand(socket, state);      // bio buffer plays, key latched
    await generateAndEmitPlaylist(socket, 'emotion', state); // a mood playlist replaces it
    await recalibrateForBand(socket, state);      // ...so the bio key is servable again

    expect(readyCalls(socket).filter((c) => c[1].buffered)).toHaveLength(2);
  });

  it('a FAILED bio generation clears the latch — a key that never started playing is not latched', async () => {
    // The claim is released on a thrown serve, but a generation that fails does not throw: it
    // emits playlist_error and returns. Without clearing here, a cold key whose one generation
    // errored would stay claimed, and the next transition back to it would be suppressed as a
    // duplicate of a playlist the listener never received.
    warmBuffer();
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

    await recalibrateForBand(socket, state); // K's buffer plays, key latched

    geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('Gemini timeout'));
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile({ library: [] })));
    await generateAndEmitPlaylist(socket, 'heart', state);
    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.any(Object));

    await recalibrateForBand(socket, state); // ...so K is servable again

    expect(readyCalls(socket).filter((c) => c[1].buffered)).toHaveLength(2);
  });

  it('S11 kill-switch: WAVE4_SERVE_LATCH_DISABLED restores the pre-W4-D34 duplicate serve', async () => {
    process.env.WAVE4_SERVE_LATCH_DISABLED = 'true';
    warmBuffer();
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

    await recalibrateForBand(socket, state);
    await recalibrateForBand(socket, state);

    expect(readyCalls(socket)).toHaveLength(2);
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(2);
  });

  it('wiring: two consecutive taxonomy regime changes at a constant key serve the buffer ONCE', async () => {
    liveStateAdapter.onlineUpdate.mockResolvedValue({
      ok: true, transitioned: true, from: 'deep-rest', to: 'simmering-tension', band: 'resting', regimeChanged: true,
    });
    warmBuffer();
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    // A second confirmed transition between two OTHER resting-band states, same activity, same
    // heart rate — `regimeChanged` again, identical `bio:resting:running` key.
    liveStateAdapter.onlineUpdate.mockResolvedValue({
      ok: true, transitioned: true, from: 'simmering-tension', to: 'resting-content', band: 'resting', regimeChanged: true,
    });
    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(liveStateAdapter.onlineUpdate).toHaveBeenCalledTimes(2); // the posterior still advanced
    expect(readyCalls(socket)).toHaveLength(1);                     // ...but the listener is not re-served
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
  });
});

// ── W4-D41: the serve claim must be released on every exit that did not serve ──
// W4-D34's latch is claimed BEFORE the serve (both callers of `recalibrateForBand` are
// fire-and-forget, so two regime changes in one tick would otherwise both read the pre-serve
// latch and both serve). Exactly two things released it: a THROWN serve, and a `playlist_error`
// — and the second is gated on `bioServeKey`, which is not resolved until well past the
// generation's four early exits. `generateAndEmitPlaylist` is `try {} finally {}` with no catch,
// so an early `emit(...); return;` neither throws nor clears: the key stayed claimed for the life
// of the socket and every later transition back to it read as a duplicate of a playlist the
// listener never received. The key is `bio:<band>:<activity>` and 20 of the 34 taxonomy states
// are `band: resting`, so the stranded key is normally the dominant one — a Live-mode user who
// has disconnected Spotify, or whose MusicProfile is still building, simply stops getting music
// once they fix it. The witness is the claim itself, handed down from the recalibration; it can
// answer "did this run serve?" at exits that precede any bio key.
describe('W4-D41 — the serve claim is released on every non-serving exit', () => {
  const BUFFER_TRACKS = [
    { id: 'd41a', uri: 'spotify:track:d41a', title: 'Servable Again', artist: 'Artist S' },
  ];
  function warmBuffer() {
    shadowBufferRepo.getBuffer.mockResolvedValue({
      tracks: BUFFER_TRACKS, familiar: 1, discovery: 0, targets: { bpmCenter: 90 }, builtAt: Date.now(),
    });
  }
  const readyCalls = (socket) => socket.emit.mock.calls.filter((c) => c[0] === 'playlist_ready');

  // Every case is the same shape: a COLD key (so the recalibration falls back to a live
  // generation), that generation exits without serving, the transient condition then clears, and
  // the SAME key must still be servable. Before the fix each of these counted 0 serves, not 1.
  const state = () => makeState({ liveMode: true, stableHR: 65, latestActivity: 'resting' });

  afterEach(() => { delete process.env.GENERATION_TIMEOUT_MS; });

  it('(a) an exit at `!user` leaves the key servable', async () => {
    shadowBufferRepo.getBuffer.mockResolvedValue(null); // cold → live generation
    User.findById.mockResolvedValue(null);
    const socket = makeSocket();
    const s = state();

    await recalibrateForBand(socket, s);
    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({ message: 'User not found' }));
    expect(readyCalls(socket)).toHaveLength(0); // nothing reached the listener

    User.findById.mockResolvedValue(SPOTIFY_USER); // the row is back
    warmBuffer();
    await recalibrateForBand(socket, s);

    expect(readyCalls(socket)).toHaveLength(1);
  });

  it('(b) an exit at `!provider` leaves the key servable', async () => {
    shadowBufferRepo.getBuffer.mockResolvedValue(null);
    // The everyday trigger: a Live-mode listener disconnected Spotify, then reconnects it.
    User.findById.mockResolvedValue({
      _id: 'user-123', spotifyToken: null, youtubeMusicToken: null,
      getToken: jest.fn(), save: jest.fn().mockResolvedValue(true),
    });
    const socket = makeSocket();
    const s = state();

    await recalibrateForBand(socket, s);
    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({ message: 'No music provider connected' }));
    expect(readyCalls(socket)).toHaveLength(0);

    User.findById.mockResolvedValue(SPOTIFY_USER); // provider reconnected
    warmBuffer();
    await recalibrateForBand(socket, s);

    expect(readyCalls(socket)).toHaveLength(1);
  });

  it('(c) an exit at `!musicProfile` — a playlist_building, not even an error — leaves the key servable', async () => {
    // No release path could ever have fired here: `playlist_building` is not `playlist_error`.
    shadowBufferRepo.getBuffer.mockResolvedValue(null);
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(null));
    const socket = makeSocket();
    const s = state();

    await recalibrateForBand(socket, s);
    expect(socket.emit).toHaveBeenCalledWith('playlist_building', expect.any(Object));
    expect(readyCalls(socket)).toHaveLength(0);

    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile())); // build finished
    warmBuffer();
    await recalibrateForBand(socket, s);

    expect(readyCalls(socket)).toHaveLength(1);
  });

  it('(d) an abandoned generation (wall-clock timeout) leaves the key servable', async () => {
    // The timeout bypasses the `emit` wrapper entirely — it calls `emitToUser` directly and bumps
    // `state.genSeq`, so no release could reach it and even a later `playlist_ready` from that run
    // is voided at the wrapper's own epoch guard. Real timers on a tiny budget: the wall clock is
    // read from env inside the generation, and fake timers cannot flush the microtasks that get
    // the run there in the first place.
    process.env.GENERATION_TIMEOUT_MS = '20';
    shadowBufferRepo.getBuffer.mockResolvedValue(null);
    User.findById.mockReturnValue(new Promise(() => {})); // hangs past the wall clock
    const socket = makeSocket();
    const s = state();

    recalibrateForBand(socket, s); // fire-and-forget, exactly as both production callers do
    await new Promise((r) => setTimeout(r, 120));

    expect(s.generating).toBe(false); // the run was abandoned, not completed
    expect(readyCalls(socket)).toHaveLength(0);

    User.findById.mockResolvedValue(SPOTIFY_USER);
    warmBuffer();
    await recalibrateForBand(socket, s);

    expect(readyCalls(socket)).toHaveLength(1);
  });

  it('(e) a generation swallowed by the in-flight guard leaves the key servable', async () => {
    // The earliest exit of all — it returns before the epoch, the emit wrapper and the timer even
    // exist, and for a background trigger it is completely silent.
    shadowBufferRepo.getBuffer.mockResolvedValue(null);
    const socket = makeSocket();
    const s = state();
    s.generating = true; // another generation is already in flight on this socket

    await recalibrateForBand(socket, s);
    expect(readyCalls(socket)).toHaveLength(0);
    // ...and for a background trigger the guard itself is completely silent: the loader emitted
    // by the cold path is the only thing the listener saw, with no playlist behind it.
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_building', expect.anything());

    s.generating = false; // the other run settled — under some other key
    warmBuffer();
    await recalibrateForBand(socket, s);

    expect(readyCalls(socket)).toHaveLength(1);
  });
});

describe('live_mode socket event', () => {
  it('sets the per-socket liveMode flag (default is Manual/false)', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('live_mode', { enabled: true });
    expect(_debounceMap.get(socket.id).liveMode).toBe(true);

    socket._trigger('live_mode', { enabled: false });
    expect(_debounceMap.get(socket.id).liveMode).toBe(false);
  });
});

// ── D-6 v2: warmup heartbeat architecture (no hard error on first-gen) ─────────
// A fresh library generates slowly but healthily; the old 30s wall-clock voided the
// run (discarding its work) and the in-flight guard silently dropped retries — an
// infinite timeout loop on cold accounts. Warmup now heartbeats; retries are adopted.

describe('D-6 v2 — warmup heartbeat + reqId adoption', () => {
  const orchestrator = require('../app/services/generation/orchestrator');

  afterEach(() => { jest.useRealTimers(); });

  it('a retry landing mid-generation gets a playlist_building heartbeat, never a silent drop', async () => {
    const socket = makeSocket();
    const state  = makeState({ generating: true, lastReqId: 7, lastEmotionTaps: [{ x: 0.5, y: 0.5 }] });

    await generateAndEmitPlaylist(socket, 'emotion', state);

    expect(socket.emit).toHaveBeenCalledWith('playlist_building', expect.objectContaining({ reqId: 7 }));
    expect(User.findById).not.toHaveBeenCalled(); // guard returned — no second pipeline
  });

  it('a background trigger hitting the in-flight guard stays silent (no spurious building)', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ generating: true, lastReqId: 7 }));
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it('the completed generation replies to the ADOPTED (newest) reqId', async () => {
    let resolveUser;
    User.findById.mockReturnValue(new Promise((r) => { resolveUser = r; }));
    const socket = makeSocket();
    const state  = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 1 });

    const run = generateAndEmitPlaylist(socket, 'emotion', state);
    state.lastReqId = 2;          // a retry arrives mid-run; the handler adopted its reqId
    resolveUser(SPOTIFY_USER);    // pipeline proceeds and completes
    await run;

    const ready = socket.emit.mock.calls.find(([e]) => e === 'playlist_ready');
    expect(ready).toBeDefined();
    expect(ready[1].reqId).toBe(2); // NOT the stale 1 — the client's gate keeps its loader honest
  });

  it('WARMUP (fresh profile): the 30s wall-clock heartbeats playlist_building and the run keeps working', async () => {
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile({ createdAt: new Date() })));
    spotify.getValidToken.mockReturnValue(new Promise(() => {})); // hang AFTER the profile loads
    jest.useFakeTimers();
    const socket = makeSocket();
    const state  = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 5 });

    generateAndEmitPlaylist(socket, 'emotion', state); // never resolves — hung downstream
    await jest.advanceTimersByTimeAsync(0);            // let the pre-hang awaits settle
    await jest.advanceTimersByTimeAsync(31_000);       // first wall-clock tick

    expect(socket.emit).toHaveBeenCalledWith('playlist_building', expect.objectContaining({
      reqId: 5, message: expect.stringMatching(/warming/i),
    }));
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
    expect(state.generating).toBe(true);               // the run was NOT voided

    await jest.advanceTimersByTimeAsync(31_000);       // second tick — still heartbeating
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());

    await jest.advanceTimersByTimeAsync(130_000);      // past the 180s hard ceiling
    expect(state.generating).toBe(false);              // NOW the wedge-abort fires
    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({
      message: expect.stringMatching(/tim(e|ed)\s?out/i),
    }));
  });

  it('NON-warmup (established profile): the 30s hard timeout behavior is unchanged', async () => {
    spotify.getValidToken.mockReturnValue(new Promise(() => {})); // hang after profile load
    jest.useFakeTimers();
    const socket = makeSocket();
    const state  = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 9 });

    generateAndEmitPlaylist(socket, 'emotion', state); // default profile has no createdAt → not warmup
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(31_000);

    expect(state.generating).toBe(false);
    expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({ reqId: 9 }));
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_building', expect.anything());
  });
});

// ── Generation AI budget: a stalled discovery/LLM step must NOT become a hard timeout ──
// Root cause of the on-device "Generation timed out" after a fresh deploy: the module-level
// artistGenresAvailable() gate resets on restart, so the first generation attempts Spotify
// discovery, hits a 429 Retry-After storm, and buildEmotionPlaylist blocks to the 30s
// wall-clock (which VOIDS the run into a hard error). The AI budget bounds that step below
// the wall-clock so the existing library fallback serves a REAL playlist instead.
describe('generation AI budget (stall → library fallback, not hard timeout)', () => {
  readStoredLibraryAsIs();
  afterEach(() => { jest.useRealTimers(); });

  it('an AI/discovery stall falls back to a real playlist and trips the discovery-skip gate', async () => {
    geminiEngine.buildEmotionPlaylist.mockReturnValue(new Promise(() => {})); // hang the AI/discovery step
    jest.useFakeTimers();
    const socket = makeSocket();
    const state  = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 4 });

    generateAndEmitPlaylist(socket, 'emotion', state); // established profile → 18s AI budget
    await jest.advanceTimersByTimeAsync(0);            // settle getValidToken + biometric context
    await jest.advanceTimersByTimeAsync(19_000);       // trip the 18s AI budget, before the 30s wall-clock
    await jest.advanceTimersByTimeAsync(0);            // settle the fallback's generateV2 emit

    const ready = socket.emit.mock.calls.find(([e]) => e === 'playlist_ready');
    expect(ready).toBeDefined();                        // a REAL playlist, not a hard error
    expect(ready[1].fallback).toBe(true);
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
    expect(spotify.markDiscoveryUnavailable).toHaveBeenCalled(); // next gen skips the stalled discovery
  });

  it('a healthy generation well under budget is unaffected (no fallback, no gate trip)', async () => {
    const socket = makeSocket();
    const state  = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 6 });

    await generateAndEmitPlaylist(socket, 'emotion', state);

    const ready = socket.emit.mock.calls.find(([e]) => e === 'playlist_ready');
    expect(ready).toBeDefined();
    expect(ready[1].fallback).toBeFalsy();              // primary path served it
    expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
  });
});

// ── Band-aware discovery threading (DISCOVERY_BAND_AWARE) ─────────────────────
// The biosonic band is computed ONCE and shared by BOTH vector discovery (so its
// candidates survive the pipeline's un-relaxable band) and generateV2 (so the pipeline
// enforces the identical band) — no double translate, no drift.
describe('band-aware discovery threading (DISCOVERY_BAND_AWARE)', () => {
  const orchestrator   = require('../app/services/generation/orchestrator');
  const { vectorDiscoveryFetch } = require('../app/services/discovery/discoveryFetch');
  const BAND = { bpmCenter: 150, bpmWidth: 12, energyFloor: 0.4, energyCeiling: 0.8, confidence: 0.85, activityDriven: true };

  beforeEach(() => {
    process.env.VECTOR_DISCOVERY     = 'true'; // route the closure to vector discovery
    process.env.DISCOVERY_BAND_AWARE = 'true';
    orchestrator.buildTargets.mockResolvedValue(BAND);
    // Capture + invoke the fetchTracks closure so the discovery forward actually fires.
    geminiEngine.adjustBiometricPlaylist.mockImplementation(async ({ fetchTracks }) => {
      await fetchTracks(AI_PARAMS);
      return { params: AI_PARAMS, tracks: DISCOVERY_TRACKS };
    });
  });
  afterEach(() => { delete process.env.VECTOR_DISCOVERY; delete process.env.DISCOVERY_BAND_AWARE; });

  it('computes the band ONCE via buildTargets (no double translate)', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());
    expect(orchestrator.buildTargets).toHaveBeenCalledTimes(1);
  });

  it('threads the SAME band object into vector discovery', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());
    expect(vectorDiscoveryFetch).toHaveBeenCalledWith(expect.objectContaining({ targets: BAND }));
  });

  it('threads the SAME band object into generateV2 (pipeline + discovery agree)', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());
    const call = orchestrator.generateV2.mock.calls.find(c => c[0].targets);
    expect(call[0].targets).toBe(BAND);
  });

  it('flag OFF: buildTargets is never called and generateV2 gets no precomputed band', async () => {
    delete process.env.DISCOVERY_BAND_AWARE;
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());
    expect(orchestrator.buildTargets).not.toHaveBeenCalled();
    expect(orchestrator.generateV2).toHaveBeenCalledWith(expect.objectContaining({ targets: null }));
  });
});

// ── W4-016: LLM band context sourced from the real state/baseline (HR branch) ──────────────
// The heart-rate branch's `biometric` context now carries stateLabel (the taxonomy state this
// wave maintains, via bandTargets.stateId) and hrRatio (this user's HR relative to their OWN
// resting baseline) instead of raw HR alone — closing the "same HR, same band for everyone"
// defect (geminiEngine.js routes it through biometricBand's real preference chain). Both
// additions are best-effort; the emotion branch already had richer context and is untouched.
describe('W4-016 — LLM band context (HR branch)', () => {
  const orchestrator = require('../app/services/generation/orchestrator');

  afterEach(() => {
    delete process.env.DISCOVERY_BAND_AWARE;
    delete process.env.WAVE4_LLM_BAND_FROM_STATE_DISABLED;
  });

  it('populates stateLabel from bandTargets.stateId when band-aware discovery has resolved one', async () => {
    process.env.DISCOVERY_BAND_AWARE = 'true';
    orchestrator.buildTargets.mockResolvedValue({ bpmCenter: 120, stateId: 'acute-stress' });
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ stateLabel: 'acute-stress' }) }),
    );
  });

  it('populates hrRatio from the personal baseline (peekBaselines rhrMedian)', async () => {
    baselines.peekBaselines.mockResolvedValue({ rhrMedian: 65 });
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 130 }));
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ hrRatio: 2 }) }),
    );
  });

  it('cold start (no baseline, no resolved state) degrades to exactly heartRate + activity — dormancy invariant', async () => {
    baselines.peekBaselines.mockResolvedValue(null);
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 95, latestActivity: 'running' }));
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({
        biometric: { heartRate: 95, activity: 'running', stateLabel: null, hrRatio: null },
      }),
    );
  });

  it('kill switch: WAVE4_LLM_BAND_FROM_STATE_DISABLED skips the baseline/state lookup entirely', async () => {
    process.env.WAVE4_LLM_BAND_FROM_STATE_DISABLED = 'true';
    process.env.DISCOVERY_BAND_AWARE = 'true';
    orchestrator.buildTargets.mockResolvedValue({ bpmCenter: 120, stateId: 'acute-stress' });
    baselines.peekBaselines.mockResolvedValue({ rhrMedian: 65 });
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 130 }));
    expect(baselines.peekBaselines).not.toHaveBeenCalled();
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({
        biometric: expect.objectContaining({ stateLabel: null, hrRatio: null }),
      }),
    );
  });
});

// ── W4-011 (wiring half): the feedback loop's socket seam ─────────────────────
//
// The pure halves are pinned in `playbackEvent.test.js`, `playWindow.test.js` and
// `feedbackLoop.test.js`. What is only provable HERE is that the three of them are actually
// joined to a live socket: that a serve opens a window under the context that chose the mix, that
// filtered readings land in it, that a client's verdict closes it, and that the whole lane
// vanishes under its kill switch.

describe('W4-011 — playback_event reaches the reward lane', () => {
  const {
    registerBiometricHandler, handleBiometricReading, generateAndEmitPlaylist, _debounceMap, FEEDBACK_FLAG,
  } = require('../app/sockets/biometricHandler');
  const { dispatchReward } = require('../app/services/learning/rewardDispatch');
  const orchestrator = require('../app/services/generation/orchestrator');
  const { RATE_LIMIT_MAX } = require('../app/agents/runtime/learning/playbackEvent');

  const T0 = Date.parse('2026-06-21T19:00:00.000Z');

  /** Register the handler and hand back the socket plus its REAL internal state object. */
  const wired = () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: false }); // forces the state entry into existence
    return { socket, state: _debounceMap.get(socket.id) };
  };

  /** Serve a playlist whose targets carry the full bucket context. */
  const serveWithContext = async (socket, state) => {
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [{ id: 'lib-1' }],
      discovery: [{ id: 'd1' }],
      merged: [{ id: 'lib-1' }, { id: 'd1' }],
      targets: {
        bpmCenter: 80, tempoBand: 'resting', stateId: 'acute-stress', hourOfDay: 21,
        trajectory: { archetype: 'meet-then-lower' },
      },
    });
    await generateAndEmitPlaylist(socket, 'biometric', state);
  };

  const push = (socket, hr, atMs) => handleBiometricReading(
    socket, 'garmin', { heartRate: hr, startTimeLocal: new Date(atMs).toISOString() }, { now: atMs },
  );

  afterEach(() => { delete process.env[FEEDBACK_FLAG]; });

  it('a serve, live readings and a completed play arrive at the lane as ONE judgement', async () => {
    const { socket, state } = wired();
    jest.spyOn(Date, 'now').mockReturnValue(T0);
    await serveWithContext(socket, state);

    for (let i = 0; i < 8; i++) push(socket, 100 - i * 2, T0 + i * 30_000);

    Date.now.mockReturnValue(T0 + 210_000);
    socket._trigger('playback_event', { type: 'complete', positionMs: 210_000, trackKey: 'mbid:9f4a' });

    expect(dispatchReward).toHaveBeenCalledTimes(1);
    const { play, userId } = dispatchReward.mock.calls[0][0];
    expect(userId).toBe('user-123');
    // The context that CHOSE the mix, carried from the serve rather than re-read at event time.
    expect(play).toMatchObject({
      stateId: 'acute-stress', targetBand: 'resting', hourOfDay: 21,
      archetype: 'meet-then-lower', recordingKey: 'mbid:9f4a',
    });
    expect(play.events).toEqual([{ type: 'complete', positionMs: 210_000 }]);
    // The readings are the RAW device values, and the counterfactual is a real Kalman trend.
    expect(play.samples).toHaveLength(8);
    expect(play.samples.map((s) => s.value)).toEqual([100, 98, 96, 94, 92, 90, 88, 86]);
    expect(Number.isFinite(play.expectedSlope)).toBe(true);
  });

  it('a `save` does not close the play — it rides along to the terminal event', async () => {
    const { socket, state } = wired();
    jest.spyOn(Date, 'now').mockReturnValue(T0);
    await serveWithContext(socket, state);

    Date.now.mockReturnValue(T0 + 40_000);
    socket._trigger('playback_event', { type: 'save', positionMs: 40_000, trackKey: 'mbid:9f4a' });
    expect(dispatchReward).not.toHaveBeenCalled();

    Date.now.mockReturnValue(T0 + 200_000);
    socket._trigger('playback_event', { type: 'complete', positionMs: 200_000, trackKey: 'mbid:9f4a' });
    expect(dispatchReward.mock.calls[0][0].play.events.map((e) => e.type)).toEqual(['save', 'complete']);
  });

  it.each([
    ['an unknown type', { type: 'like' }],
    ['no payload at all', undefined],
    ['a bare string', 'skip'],
    ['a type smuggled through the prototype', Object.create({ type: 'skip' })],
  ])('%s never reaches the lane', (_label, raw) => {
    const { socket } = wired();
    socket._trigger('playback_event', raw);
    expect(dispatchReward).not.toHaveBeenCalled();
  });

  it('the S7 budget bounds how often one socket can teach', () => {
    const { socket } = wired();
    jest.spyOn(Date, 'now').mockReturnValue(T0);

    for (let i = 0; i < RATE_LIMIT_MAX + 25; i++) {
      socket._trigger('playback_event', { type: 'complete', positionMs: 1_000 });
    }
    expect(dispatchReward).toHaveBeenCalledTimes(RATE_LIMIT_MAX);
  });

  it('the budget is ONE allowance across both doors — track_skipped spends the same units', () => {
    const { socket } = wired();
    jest.spyOn(Date, 'now').mockReturnValue(T0);

    for (let i = 0; i < RATE_LIMIT_MAX; i++) socket._trigger('playback_event', { type: 'complete', positionMs: 1_000 });
    dispatchReward.mockClear();
    socket._trigger('track_skipped');
    expect(dispatchReward).not.toHaveBeenCalled();
  });

  it('a malformed payload spends budget too — a flood costs the same either way', () => {
    const { socket } = wired();
    jest.spyOn(Date, 'now').mockReturnValue(T0);

    for (let i = 0; i < RATE_LIMIT_MAX; i++) socket._trigger('playback_event', { type: 'garbage' });
    socket._trigger('playback_event', { type: 'complete', positionMs: 1_000 });
    expect(dispatchReward).not.toHaveBeenCalled();
  });
});

describe('W4-011 — track_skipped forwards without changing what it already did', () => {
  const { registerBiometricHandler, FEEDBACK_FLAG } = require('../app/sockets/biometricHandler');
  const { dispatchReward } = require('../app/services/learning/rewardDispatch');

  afterEach(() => { delete process.env[FEEDBACK_FLAG]; });

  it('forwards the skip as the MILDER late skip — a client that did not say when cannot be punished for it', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('track_skipped');

    expect(dispatchReward).toHaveBeenCalledTimes(1);
    expect(dispatchReward.mock.calls[0][0].play.events).toEqual([{ type: 'skip', positionMs: null }]);
  });

  it('the skip-loop regeneration is untouched — two skips still regenerate', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('track_skipped');
    socket._trigger('track_skipped');
    await new Promise((r) => setImmediate(r));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({ trigger: 'skip_loop' }));
  });
});

describe('W4-011 — S11: WAVE4_FEEDBACK_DISABLED restores the pre-wave socket byte-for-byte', () => {
  const {
    registerBiometricHandler, handleBiometricReading, _debounceMap, FEEDBACK_FLAG,
  } = require('../app/sockets/biometricHandler');
  const { dispatchReward } = require('../app/services/learning/rewardDispatch');

  beforeEach(() => { process.env[FEEDBACK_FLAG] = 'true'; });
  afterEach(() => { delete process.env[FEEDBACK_FLAG]; });

  it('playback_event becomes inert', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('playback_event', { type: 'complete', positionMs: 200_000, trackKey: 'mbid:9f4a' });
    expect(dispatchReward).not.toHaveBeenCalled();
  });

  it('track_skipped forwards nothing and still counts toward the skip loop', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('track_skipped');
    socket._trigger('track_skipped');
    await new Promise((r) => setImmediate(r));

    expect(dispatchReward).not.toHaveBeenCalled();
    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({ trigger: 'skip_loop' }));
  });

  it('no heart-rate sample is collected at all — the window stays empty', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    const now = Date.parse('2026-06-21T19:00:00.000Z');
    handleBiometricReading(socket, 'garmin', { heartRate: 92, startTimeLocal: new Date(now).toISOString() }, { now });

    expect(_debounceMap.get(socket.id).playWindow).toBeNull();
  });
});

// ── request_heart_playlist — Art.9 gate (N1, H3a) ──────────────────────────────
//
// N1: "Listen to your heart" sent the phone's heart rate over the socket, and this handler had NO
// consent check — it read 30 minutes of stored BiometricLog and the encrypted resting HR (with an
// audit line), fell back to the client's value, and put the result into state.stableHR, from where
// it reached the LLM band, generateV2's affect targets, PlaylistSession.biometricSnapshot, the
// shadow buffer and the serve ledger. Its sibling biometric_push was gated; this one was not.
//
// Without a CURRENT grant (DT-S2 D-A, DT-S3 Q-A): the payload's heartRate is dropped unread, no
// stored source is read, every Art.9 value the socket already holds is withheld, and a
// biometric-free generation still answers the request with the same event and key set — no new
// consent toast, no new field. No receipt may then claim "Tuned to your heart rate" (DT-S4 R-A).
describe('request_heart_playlist — Art.9 gate (N1)', () => {
  const consent = require('../app/services/privacy/consent');
  const orchestrator = require('../app/services/generation/orchestrator');
  const serveLedger = require('../app/services/ledger/serveLedger');
  const { captureException } = require('../app/config/sentry');
  const GRANTED = { granted: true, currentVersion: 1, staleVersion: false };
  const NOT_GRANTED = { granted: false, currentVersion: 1, staleVersion: false };

  const settle = () => new Promise((r) => setTimeout(r, 50));
  async function fireHeart(socket, payload) {
    registerBiometricHandler(socket);
    socket._trigger('request_heart_playlist', payload);
    await settle();
  }
  const emitted = (socket, event) => socket.emit.mock.calls.filter(([e]) => e === event).map(([, p]) => p);

  afterEach(() => { consent.getConsentStatus.mockResolvedValue(GRANTED); });

  it('no grant: the client heartRate never reaches adjustBiometricPlaylist, generateV2 live, PlaylistSession.biometricSnapshot, the shadow buffer or the ledger band', async () => {
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 21, heartRate: 88 });

    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ heartRate: null, hrRatio: null }) }),
    );
    expect(orchestrator.generateV2).toHaveBeenCalledWith(expect.objectContaining({ live: { heartRate: null, activity: null } }));
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({ biometricSnapshot: { heartRate: null, activity: null } }));
    expect(shadowBufferRepo.setBuffer).not.toHaveBeenCalled();
    const bands = serveLedger.recordServes.mock.calls.flatMap(([arg]) => arg.entries.map((e) => e.bioState.tempoBand));
    expect(bands.length).toBeGreaterThan(0);
    expect(bands.every((b) => b === null)).toBe(true);
  });

  it('no grant: no stored source is read — no BiometricLog, no MedicalProfile, no audit line, no baseline peek', async () => {
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    mockBiometricLogs([{ heartRate: 120, activity: 'running' }]);
    MedicalProfile.findOne.mockResolvedValue({ restingHeartRate: 60 });
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 22, heartRate: 88 });

    expect(BiometricLog.find).not.toHaveBeenCalled();
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
    expect(logBiometricAccess).not.toHaveBeenCalled();
    // A peek on a cold cache schedules a baseline recompute, which upserts a MedicalProfile (BE-022).
    expect(baselines.peekBaselines).not.toHaveBeenCalled();
  });

  it('no grant: exactly one playlist_ready with trigger heart and the request reqId, zero playlist_error', async () => {
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 23, heartRate: 88 });

    const ready = emitted(socket, 'playlist_ready');
    expect(ready).toHaveLength(1);
    expect(ready[0]).toEqual(expect.objectContaining({ trigger: 'heart', reqId: 23 }));
    expect(emitted(socket, 'playlist_error')).toHaveLength(0);
  });

  it('no grant: playlist_ready has the same key set as the granted path', async () => {
    const granted = makeSocket('user-123');
    await fireHeart(granted, { mode: 'live', reqId: 24, heartRate: 88 });
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    const denied = makeSocket('user-123');
    await fireHeart(denied, { mode: 'live', reqId: 25, heartRate: 88 });

    const keys = (s) => Object.keys(emitted(s, 'playlist_ready')[0]).sort();
    expect(keys(denied)).toEqual(keys(granted));
    const trackKeys = (s) => Object.keys(emitted(s, 'playlist_ready')[0].tracks[0]).sort();
    expect(trackKeys(denied)).toEqual(trackKeys(granted));
  });

  it('no grant: no receipt detail mentions heart rate', async () => {
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 26, heartRate: 88 });

    const details = emitted(socket, 'playlist_ready')[0].tracks.map((t) => t.receipt.detail || '');
    expect(details.length).toBeGreaterThan(0);
    for (const d of details) expect(d).not.toMatch(/heart/i);
  });

  it('a stale grant is treated as no grant', async () => {
    consent.getConsentStatus.mockResolvedValue({ granted: true, currentVersion: 2, staleVersion: true });
    mockBiometricLogs([{ heartRate: 120, activity: 'running' }]);
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 27, heartRate: 88 });

    expect(BiometricLog.find).not.toHaveBeenCalled();
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({ biometricSnapshot: { heartRate: null, activity: null } }));
  });

  it('a consent-store rejection fails closed and never crashes the socket', async () => {
    consent.getConsentStatus.mockRejectedValue(new Error('MongoServerSelectionError'));
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 28, heartRate: 88 });

    expect(BiometricLog.find).not.toHaveBeenCalled();
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({ biometricSnapshot: { heartRate: null, activity: null } }));
    expect(emitted(socket, 'playlist_ready')).toHaveLength(1);
  });

  it('no grant: previously held biometric state is withheld and never persisted', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    // A granted live reading first: the socket now holds a confirmed HR and the watch's activity.
    await socket._trigger('biometric_push', {
      source: 'garmin',
      raw: { heartRate: 131, activityType: 1, startTimeLocal: new Date(Date.now() - 60_000).toISOString() },
    });
    const held = _debounceMap.get(socket.id);
    expect(held.stableHR).toBe(131);

    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    socket._trigger('request_heart_playlist', { mode: 'live', reqId: 29, heartRate: 88 });
    await settle();

    expect(held.stableHR).toBeNull();
    expect(held.filterState).toBeNull();
    expect(held.latestActivity).toBeNull();
    expect(held.lastReqId).toBe(29); // the request itself is still answered
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({ biometricSnapshot: { heartRate: null, activity: null } }));
    expect(shadowBufferRepo.setBuffer).not.toHaveBeenCalled();
  });

  it('current grant: consent is consulted with (user-123, health_biometric_processing) and the client HR still resolves as today', async () => {
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 30, heartRate: 88 });

    expect(consent.getConsentStatus).toHaveBeenCalledWith('user-123', 'health_biometric_processing');
    expect(geminiEngine.adjustBiometricPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ biometric: expect.objectContaining({ heartRate: 88 }) }),
    );
  });

  it('receipt honesty: a skip_loop with no heart rate never claims heart-rate tuning', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket); // a mood-only listener: no reading was ever pushed
    socket._trigger('track_skipped');
    socket._trigger('track_skipped');
    await settle();

    const ready = emitted(socket, 'playlist_ready');
    expect(ready).toHaveLength(1);
    for (const t of ready[0].tracks) expect(t.receipt.detail || '').not.toMatch(/heart/i);
  });

  it('receipt honesty (pin): a heart generation with a real HR still says "Tuned to your heart rate"', async () => {
    const socket = makeSocket();
    await fireHeart(socket, { mode: 'live', reqId: 31, heartRate: 88 });

    const details = emitted(socket, 'playlist_ready')[0].tracks.map((t) => t.receipt.detail);
    expect(details.every((d) => /Tuned to your heart rate/.test(d))).toBe(true);
  });

  it.each([
    ['the granted branch', GRANTED],
    ['the denied branch', NOT_GRANTED],
  ])('a generation failure on %s is captured, never an unhandledRejection', async (_label, status) => {
    consent.getConsentStatus.mockResolvedValue(status);
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    try {
      User.findById.mockRejectedValueOnce(new Error('mongo blip'));
      const socket = makeSocket();
      await fireHeart(socket, { mode: 'live', reqId: 32, heartRate: 88 });
      await new Promise((r) => setImmediate(r));
      expect(captureException).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ scope: 'generate.heart' }));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.removeListener('unhandledRejection', unhandled);
    }
  });
});

// H3b — what a consent withdrawal does to a socket that is still open (consentController calls this
// for every live socket of the user, after the withdrawal row is written).
describe('withholdSocketBiometrics (H3b)', () => {
  const { withholdSocketBiometrics } = require('../app/sockets/biometricHandler');

  it('clears the Art.9 fields and the held note (DAN-131), keeps taps/chip/mode/reqId/liveMode/playbackRate, and never creates state for an unknown socket', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    await socket._trigger('biometric_push', {
      source: 'garmin',
      raw: { heartRate: 128, activityType: 1, startTimeLocal: new Date(Date.now() - 60_000).toISOString() },
    });
    socket._trigger('live_mode', { enabled: true });
    socket._trigger('emotion_update', { taps: [{ x: 0.4, y: -0.2 }], textPrompt: 'rainy walk', activity: 'walking', mode: 'export' });
    const held = _debounceMap.get(socket.id);
    held.lastReqId = 41;
    held.playbackRate = { tokens: 3 };
    held.servedHR = 128;
    held.servedBioMoodKey = 'bio:peak:running';
    held.liveBaselines = { atMs: 1, promise: Promise.resolve(null), value: null };
    held.liveNights = { atMs: 1, promise: Promise.resolve([]), value: [] };
    expect(held.stableHR).toBe(128);

    expect(withholdSocketBiometrics(socket.id)).toBe(true);

    expect(held).toEqual(expect.objectContaining({
      stableHR: null, pendingHR: null, servedHR: null, filterState: null, playWindow: null,
      liveBaselines: null, liveNights: null, latestActivity: null, stableActivity: null,
      pendingActivity: null, servedBioMoodKey: null, timer: null, lastTextPrompt: '',
    }));
    expect(held).toEqual(expect.objectContaining({
      lastEmotionTaps: [{ x: 0.4, y: -0.2 }], lastActivity: 'walking',
      lastMode: 'export', lastReqId: 41, liveMode: true, playbackRate: { tokens: 3 },
    }));

    expect(withholdSocketBiometrics('socket-that-never-connected')).toBe(false);
    expect(_debounceMap.has('socket-that-never-connected')).toBe(false);
  });
});

// ── Tap-to-change (Spotify Developer Policy III.3, the owner's ruling of 2026-12-11) ──────────────
// With BIOMETRIC_AUTO_SWAP off (its default), a Live band shift OFFERS a mix and changes nothing:
// no buffer read, no generation, no serve, no session-playlist write, no playlist_ready. The tap on
// the offer is the client's request_heart_playlist, the existing user-initiated heart event.

describe('tap-to-change: a heart-rate band shift only offers a mix (III.3)', () => {
  const orchestrator = require('../app/services/generation/orchestrator');
  const serveLedger = require('../app/services/ledger/serveLedger');
  beforeEach(() => { delete process.env.BIOMETRIC_AUTO_SWAP; });
  afterEach(() => { process.env.BIOMETRIC_AUTO_SWAP = 'true'; }); // this file's default (top of file)

  const nothingChanged = (socket) => {
    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
    expect(orchestrator.generateV2).not.toHaveBeenCalled();
    expect(serveLedger.recordServes).not.toHaveBeenCalled();
    expect(User.findById).not.toHaveBeenCalled(); // attachSessionContext never ran: no session-playlist write
    const events = socket.emit.mock.calls.map((c) => c[0]);
    expect(events).not.toContain('playlist_ready');
    expect(events).not.toContain('live_assembling');
  };

  it('a Live band shift emits mix_offer with only a code and the last request id, and changes nothing', async () => {
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 150, latestActivity: 'running', lastReqId: 7 }));
    const offers = socket.emit.mock.calls.filter((c) => c[0] === 'mix_offer');
    expect(offers).toHaveLength(1);
    expect(offers[0][1]).toEqual({ code: 'MIX_OFFER', reqId: 7 }); // no heart rate, band or activity
    nothingChanged(socket);
  });

  it('the same band re-confirmed offers once; a new band offers again', async () => {
    const socket = makeSocket();
    const state = makeState({ liveMode: true, stableHR: 150, latestActivity: 'running' });
    await recalibrateForBand(socket, state);
    await recalibrateForBand(socket, state);
    expect(socket.emit.mock.calls.filter((c) => c[0] === 'mix_offer')).toHaveLength(1);
    state.stableHR = 62;
    await recalibrateForBand(socket, state);
    expect(socket.emit.mock.calls.filter((c) => c[0] === 'mix_offer')).toHaveLength(2);
    nothingChanged(socket);
  });

  it('Manual mode, no usable heart rate, or the key already playing: no offer', async () => {
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: false, stableHR: 150, latestActivity: 'running' }));
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: null, latestActivity: 'running' }));
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 150, latestActivity: 'running', servedBioMoodKey: 'bio:peak:running' }));
    expect(socket.emit.mock.calls.filter((c) => c[0] === 'mix_offer')).toHaveLength(0);
    nothingChanged(socket);
  });

  it('a warm buffer is not served either: only the offer goes out', async () => {
    shadowBufferRepo.getBuffer.mockResolvedValue({ tracks: [{ id: 'b1', uri: 'spotify:track:b1' }], familiar: 1, discovery: 0, builtAt: Date.now() });
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 150, latestActivity: 'running' }));
    expect(socket.emit.mock.calls.map((c) => c[0])).toEqual(['mix_offer']);
    nothingChanged(socket);
  });

  it('the tap (request_heart_playlist) answers the offer: it is cleared and the user-initiated heart mix runs', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('emotion_update', { taps: [{ x: 0.5, y: 0.5 }], textPrompt: '', activity: 'running' }); // creates the socket's state
    const state = _debounceMap.get(socket.id);
    Object.assign(state, { liveMode: true, stableHR: 150, latestActivity: 'running' });
    await recalibrateForBand(socket, state);
    expect(state.offeredBioMoodKey).toBe('bio:peak:running');

    socket._trigger('request_heart_playlist', { mode: 'live', reqId: 8 });
    expect(state.offeredBioMoodKey).toBeNull();
    await new Promise((r) => setTimeout(r, 50));
    const ready = socket.emit.mock.calls.find((c) => c[0] === 'playlist_ready');
    expect(ready?.[1]).toMatchObject({ trigger: 'heart', reqId: 8 });
  });

  it('BIOMETRIC_AUTO_SWAP=true restores the automatic serve (no offer)', async () => {
    process.env.BIOMETRIC_AUTO_SWAP = 'true';
    shadowBufferRepo.getBuffer.mockResolvedValue({ tracks: [{ id: 'b1', uri: 'spotify:track:b1' }, { id: 'b2', uri: 'spotify:track:b2' }], familiar: 1, discovery: 1, builtAt: Date.now() });
    const socket = makeSocket();
    await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 150, latestActivity: 'running' }));
    const events = socket.emit.mock.calls.map((c) => c[0]);
    expect(events).toContain('playlist_ready');
    expect(events).not.toContain('mix_offer');
  });
});
