'use strict';

process.env.NODE_ENV       = 'test';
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
  artistGenresAvailable: jest.fn(() => true), artistTagsAvailable: jest.fn(() => true), discoveryPaused: jest.fn(() => false),
  markDiscoveryUnavailable: jest.fn(),
  searchPaused: jest.fn(() => false),
  searchTrackUri: jest.fn(),
}));

jest.mock('../app/services/youtube', () => ({
  getValidToken:         jest.fn(),
  searchRecommendations: jest.fn(),
}));

// DEC-208: adjustBiometricPlaylist is deleted from the engine; every run builds through buildEmotionPlaylist.
jest.mock('../app/services/geminiEngine', () => ({
  buildEmotionPlaylist:    jest.fn(),
  critiqueTrackVibe:       jest.fn(),
}));

jest.mock('../app/services/playlistMixer', () => ({
  personalizeWhitelist: jest.fn(),
  generateFallbackPlaylist: jest.fn().mockReturnValue([{ id: 'lib1ZZZZZZZZZZZZZZZZZZ' }, { id: 'lib2ZZZZZZZZZZZZZZZZZZ' }]),
}));

jest.mock('../app/services/features/featureService', () => ({
  hydrate: jest.fn(),
  enqueueHydration: jest.fn().mockResolvedValue({ queued: true }),
}));

jest.mock('../app/services/generation/orchestrator', () => ({
  generateV2: jest.fn(async () => ({
    familiar:  [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1' }],
    discovery: [{ id: 'd1ZZZZZZZZZZZZZZZZZZZZ', name: 'Discovery 1' }, { id: 'd2ZZZZZZZZZZZZZZZZZZZZ', name: 'Discovery 2' }],
    merged:    [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1' }, { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', name: 'Discovery 1' }, { id: 'd2ZZZZZZZZZZZZZZZZZZZZ', name: 'Discovery 2' }],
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
      { id: 'lib1ZZZZZZZZZZZZZZZZZZ', provider: 'spotify', tempo: 120, energy: 0.6, valence: 0.5, acousticness: 0.2, genres: ['pop'], artist: 'Artist A' },
      { id: 'lib2ZZZZZZZZZZZZZZZZZZ', provider: 'spotify', tempo: 125, energy: 0.65, valence: 0.55, acousticness: 0.15, genres: ['electronic'], artist: 'Artist B' },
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
  { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', name: 'Discovery 1' },
  { id: 'd2ZZZZZZZZZZZZZZZZZZZZ', name: 'Discovery 2' },
];

const FAMILIAR_TRACKS  = [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1' }];
const MERGED_TRACKS    = [...FAMILIAR_TRACKS, ...DISCOVERY_TRACKS];

function makeMixedPlaylist() {
  return { familiar: FAMILIAR_TRACKS, discovery: DISCOVERY_TRACKS, merged: MERGED_TRACKS };
}

// RA-206: a Spotify request that is taken and never answered, as the adapter reports it: the probe's start() marks it out.
const hangingRequest = (_token, _query, opts) => { opts?.probe?.start(); return new Promise(() => {}); };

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
      id: 's1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:s1ZZZZZZZZZZZZZZZZZZZZ', name: 'Song', artists: [{ name: 'A' }],
      album: { images: [{ url: 'https://img/cover', width: 640 }, { url: 'https://img/small', width: 64 }] },
    };
    const c = toClientTrack(t, 'spotify', { trigger: 'emotion', params: { target_bpm: 128 } });
    expect(c).not.toHaveProperty('imageUrl');
  });

  // OPS-587 (DEC-202 FK-B2-2): no receipt carries the familiar kind; a library track's receipt has
  // no label at all (playlistReady.contract.test.js pins every ready path).
  it('receipt.label is "New discovery" for a discovery track, and a library track carries no label', () => {
    const disc = toClientTrack({ id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', isDiscovery: true }, 'spotify', { trigger: 'emotion' });
    const fam  = toClientTrack({ id: 'f1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:f1ZZZZZZZZZZZZZZZZZZZZ' }, 'spotify', { trigger: 'emotion' });
    expect(disc.receipt.label).toBe('New discovery');
    expect(fam.receipt).not.toHaveProperty('label');
    expect(fam.receipt.detail).toContain('mood');
  });

  it('receipt.detail reflects the mood trigger and the target BPM from aiResult.params', () => {
    const c = toClientTrack({ id: 'xZZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:xZZZZZZZZZZZZZZZZZZZZZ' }, 'spotify', { trigger: 'emotion', params: { target_bpm: 128 } });
    expect(c.receipt.detail).toContain('mood');
    expect(c.receipt.detail).toContain('128');
  });

  it('receipt.detail reflects a heart/biometric trigger', () => {
    const c = toClientTrack({ id: 'yZZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:yZZZZZZZZZZZZZZZZZZZZZ' }, 'spotify', { trigger: 'biometric', params: { target_bpm: 96 } });
    expect(c.receipt.detail).toContain('heart');
  });
});

// ── toClientTrack — the cover URL (BE-717) ──

describe('toClientTrack — art (BE-717)', () => {
  const { toClientTrack } = require('../app/sockets/biometricHandler');
  const base = { id: 'a1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:a1ZZZZZZZZZZZZZZZZZZZZ', name: 'Song', artists: [{ name: 'A' }] };
  const images = (...list) => ({ album: { images: list.map(([url, width]) => ({ url, width, height: width })) } });

  it('carries the smallest album image of at least 300 px wide as one URL string', () => {
    const c = toClientTrack({ ...base, ...images(['https://i.scdn.co/image/b640', 640], ['https://i.scdn.co/image/m300', 300], ['https://i.scdn.co/image/s64', 64]) }, 'spotify', { trigger: 'emotion' });
    expect(c.art).toBe('https://i.scdn.co/image/m300');
    expect(typeof c.art).toBe('string');
  });

  it('with none that wide it carries the largest', () => {
    const c = toClientTrack({ ...base, ...images(['https://i.scdn.co/image/s64', 64], ['https://i.scdn.co/image/m200', 200]) }, 'spotify', { trigger: 'emotion' });
    expect(c.art).toBe('https://i.scdn.co/image/m200');
  });

  it('a track with no cover carries art: null (the key is always present)', () => {
    const c = toClientTrack(base, 'spotify', { trigger: 'emotion' });
    expect(c).toHaveProperty('art', null);
  });

  it.each([
    ['another host', 'https://example.com/c.jpg'],
    ['a look-alike host', 'https://i.scdn.co.evil.com/c.jpg'],
    ['http', 'http://i.scdn.co/image/c'],
    ['the host in the user part', 'https://i.scdn.co@evil.com/c.jpg'],
    ['an image as a data URL', 'data:image/png;base64,AAAA'],
  ])('a cover on %s is dropped to null', (_n, url) => {
    expect(toClientTrack({ ...base, ...images([url, 640]) }, 'spotify', { trigger: 'emotion' }).art).toBeNull();
    expect(toClientTrack({ ...base, art: url }, 'spotify', { trigger: 'emotion' }).art).toBeNull();
  });

  it('a track that already carries a valid art string (a translated or cached one) keeps it', () => {
    expect(toClientTrack({ ...base, art: 'https://i.scdn.co/image/own' }, 'spotify', { trigger: 'emotion' }).art).toBe('https://i.scdn.co/image/own');
  });

  it('the receipt, the caption and the other keys are unchanged by it', () => {
    const c = toClientTrack({ ...base, ...images(['https://i.scdn.co/image/m300', 300]) }, 'spotify', { trigger: 'emotion' });
    expect(Object.keys(c).sort()).toEqual(['art', 'artist', 'id', 'receipt', 'recordingKey', 'title', 'uri']);
    expect(JSON.stringify(c.receipt)).not.toContain('scdn');
  });
});

describe('generateAndEmitPlaylist — the cover reaches playlist_ready and nothing else (BE-717)', () => {
  const COVER = 'https://i.scdn.co/image/ab67616d00001e02cover300';

  it('emits art on each track and puts no cover URL in a log line', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    const withCover = { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', name: 'Disc 1', isDiscovery: true,
      album: { images: [{ url: COVER, width: 300, height: 300 }, { url: 'https://i.scdn.co/image/ab67616d00004851small', width: 64, height: 64 }] } };
    const noCover = { id: 'd2ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d2ZZZZZZZZZZZZZZZZZZZZ', name: 'Disc 2', isDiscovery: true };
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [], discovery: [withCover, noCover], merged: [withCover, noCover],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });
    const spies = ['log', 'info', 'warn', 'error', 'debug'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    try {
      const socket = makeSocket();
      await generateAndEmitPlaylist(socket, 'biometric', makeState());
      const call = socket.emit.mock.calls.find((c) => c[0] === 'playlist_ready');
      const byId = Object.fromEntries(call[1].tracks.map((t) => [t.id, t]));
      expect(byId.d1ZZZZZZZZZZZZZZZZZZZZ.art).toBe(COVER);
      expect(byId.d2ZZZZZZZZZZZZZZZZZZZZ.art).toBeNull();
      const logged = spies.flatMap((spy) => spy.mock.calls).map((args) => args.map(String).join(' ')).join('\n');
      expect(logged).not.toContain('scdn');
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });
});

// ── toClientTrack — recordingKey passthrough (Phase 2 self-heal reporting) ──
// A discovery track carries its native recordingKey (youtube:<id>) so the client can
// report a playback failure for THAT catalog entry; a familiar track has none → null.

describe('toClientTrack — recordingKey passthrough', () => {
  const { toClientTrack } = require('../app/sockets/biometricHandler');

  it('carries a discovery track\'s recordingKey through to the client payload', () => {
    const c = toClientTrack({ id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', recordingKey: 'youtube:abc', isDiscovery: true }, 'spotify', { trigger: 'emotion' });
    expect(c.recordingKey).toBe('youtube:abc');
  });

  it('emits recordingKey:null for a familiar track that has none', () => {
    const c = toClientTrack({ id: 'f1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:f1ZZZZZZZZZZZZZZZZZZZZ' }, 'spotify', { trigger: 'emotion' });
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
      { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', isDiscovery: true, caption: 'A slow, smoky burner' },
      'spotify', { trigger: 'emotion' });
    expect(c.receipt.caption).toBe('A slow, smoky burner');
  });

  it('trims the caption and omits an empty/whitespace one', () => {
    const c = toClientTrack(
      { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', isDiscovery: true, caption: '   ' },
      'spotify', { trigger: 'emotion' });
    expect(c.receipt).not.toHaveProperty('caption');
  });

  it('never emits an anchor: a discovery track carrying a legacy anchor field surfaces only the caption', () => {
    const c = toClientTrack(
      { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', isDiscovery: true, caption: 'Bright and driving', anchor: { title: 'Song', artist: 'Someone' } },
      'spotify', { trigger: 'emotion' });
    expect(c.receipt.caption).toBe('Bright and driving');
    expect(c.receipt).not.toHaveProperty('anchor');
  });

  it('a familiar track never receives a caption even if one is set', () => {
    const c = toClientTrack(
      { id: 'f1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:f1ZZZZZZZZZZZZZZZZZZZZ', caption: 'should be ignored' },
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
    const c = toClientTrack({ id: 'abcZZZZZZZZZZZZZZZZZZZ' }, 'spotify', { trigger: 'emotion' });
    expect(c).toMatchObject({ id: 'abcZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:abcZZZZZZZZZZZZZZZZZZZ' });
  });
});

// ── generateAndEmitPlaylist — biometric trigger ───────────────────────────────

describe('generateAndEmitPlaylist — biometric trigger', () => {
  // DEC-208 (2026-12-17): the heart-rate branch is deleted. A biometric run builds through buildEmotionPlaylist, and
  // its request carries exactly the choices-only keys: no heart rate, no biometric block.
  it('builds through buildEmotionPlaylist with the choices-only keys, and no heart rate', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 95 }));

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    const arg = geminiEngine.buildEmotionPlaylist.mock.calls[0][0];
    expect(Object.keys(arg).sort()).toEqual(
      ['activity', 'contextKey', 'emotionTaps', 'excludeStyles', 'fetchTracks', 'musicProfile', 'styles']);
    expect(arg.musicProfile).toEqual(expect.objectContaining({ userId: 'user-123' }));
    expect(JSON.stringify({ ...arg, musicProfile: undefined })).not.toMatch(/95/);
  });

  it('emits playlist_ready with normalized merged tracks and trigger=biometric', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call[1].trigger).toBe('biometric');
    expect(call[1].tracks).toHaveLength(MERGED_TRACKS.length);
    // Library/discovery fixtures carry only id+name; the pipeline reconstructs the
    // Spotify uri from the id and maps name → title.
    expect(call[1].tracks[0]).toMatchObject({ id: 'lib1ZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:lib1ZZZZZZZZZZZZZZZZZZ', title: 'Familiar 1' });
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
    library: [{ id: 'splib1ZZZZZZZZZZZZZZZZ', provider: 'spotify', uri: 'spotify:track:splib1ZZZZZZZZZZZZZZZZ', genres: ['spsentinelgenre'], artist: 'SPSENTINEL Artist', artistIds: ['spart-sentinel'] }],
  });

  it.each(['biometric', 'emotion'])('the %s run hands every step an empty taste', async (trigger) => {
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(spotifyTasteProfile()));
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, trigger, makeState({ stableHR: 95, lastEmotionTaps: trigger === 'emotion' ? ['calm'] : [] }));

    const handedOut = [
      ...geminiEngine.buildEmotionPlaylist.mock.calls,
    ].map(([arg]) => arg.musicProfile);
    const orchestrator = require('../app/services/generation/orchestrator');
    handedOut.push(...orchestrator.generateV2.mock.calls.map(([arg]) => arg.musicProfile));
    expect(handedOut.length).toBeGreaterThan(0);
    for (const profile of handedOut) {
      expect(profile).toMatchObject({ library: [], topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [] });
      expect(JSON.stringify(profile)).not.toMatch(/spsentinel|spart-sentinel|splib1/i);
    }
  });
});

describe('generateAndEmitPlaylist — Spotify resolver never caches resolved URIs back to the catalog', () => {
  it('does NOT call trackCatalogRepo.updateResolvedUris even when translation resolves a youtube: track to a spotify: URI', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    // Discovery track keyed by a native youtube: recordingKey — the exact shape whose serve-time
    // resolution the old code cached back onto the anonymous catalog. generateV2 returns it as merged.
    const ytDiscovery = { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'youtube:d1', recordingKey: 'youtube:d1', isDiscovery: true, name: 'Disc 1' };
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [], discovery: [ytDiscovery], merged: [ytDiscovery],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });
    // The (mocked) translation resolves the youtube: track to a playable, market-specific spotify: URI —
    // precisely the value the removed cache-back wrote onto the shared youtube: catalog row.
    crossPlatform.translateToSpotify.mockResolvedValueOnce({
      tracks: [{ ...ytDiscovery, uri: 'spotify:track:resolved1ZZZZZZZZZZZZZ', provider: 'spotify', translatedFrom: 'youtube' }],
      translated: 1, missed: 0,
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    // Playback still resolves (a spotify: URI reaches the client) — the resolver itself is untouched …
    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].tracks[0].uri).toBe('spotify:track:resolved1ZZZZZZZZZZZZZ');
    // … but the resolved URI is NEVER written back to the cross-user catalog (the containment guarantee).
    expect(trackCatalogRepo.updateResolvedUris).not.toHaveBeenCalled();
  });
});

// ── generateAndEmitPlaylist — emotion trigger ─────────────────────────────────

describe('generateAndEmitPlaylist — emotion trigger', () => {
  // DEC-215 / R-24: the note never reaches the build, even one left on the state.
  it('calls buildEmotionPlaylist with the stored taps and never the note', async () => {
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
        fetchTracks:  expect.any(Function),
      })
    );
    const arg = geminiEngine.buildEmotionPlaylist.mock.calls[0][0];
    expect(arg).not.toHaveProperty('textPrompt');
    expect(JSON.stringify(arg)).not.toContain('Focus music');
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

  // DEC-208 (2026-12-17): empty taps no longer fall to a heart-rate branch; the one mood path builds with no taps.
  it('empty taps still build through buildEmotionPlaylist, with no taps', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [] }));

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    expect(geminiEngine.buildEmotionPlaylist.mock.calls[0][0].emotionTaps).toEqual([]);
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
  });

  // DEC-208 (2026-12-17): the stored health profile and a held heart rate never shape a set: generation does not read the
  // MedicalProfile, and the request is the same with one or without.
  it('a stored MedicalProfile and a held heart rate never reach buildEmotionPlaylist, and the profile is not read', async () => {
    MedicalProfile.findOne.mockResolvedValue({
      restingHeartRate: 58, hrv: 22, bodyBattery: 70, dailyReadiness: 65,
      spO2: 98, respirationRate: 14, sleepStages: { deep: 50, light: 210, rem: 70 },
    });
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({
      lastEmotionTaps: [{ x: 0.5, y: 0.5 }],
      stableHR:        88,
    }));

    const withProfile = geminiEngine.buildEmotionPlaylist.mock.calls.at(-1)[0];
    expect(withProfile).not.toHaveProperty('biometricContext');
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();

    MedicalProfile.findOne.mockResolvedValue(null);
    await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], stableHR: null }));
    const without = geminiEngine.buildEmotionPlaylist.mock.calls.at(-1)[0];
    const strip = ({ fetchTracks, ...rest }) => rest; // eslint-disable-line no-unused-vars
    expect(strip(withProfile)).toEqual(strip(without));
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
    const familiar  = [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:lib1ZZZZZZZZZZZZZZZZZZ' }];
    const discovery = [
      { id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', isDiscovery: true, recordingKey: 'youtube:d1', features: { bpm: 92, energy: 0.4, valence: 0.3 } },
      { id: 'd2ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d2ZZZZZZZZZZZZZZZZZZZZ', isDiscovery: true, recordingKey: 'youtube:d2', features: { bpm: 128, energy: 0.8, valence: 0.7 } },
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
    expect(byId['d1ZZZZZZZZZZZZZZZZZZZZ'].receipt.caption).toBe('A slow burner your calm needed');
    expect(byId['d2ZZZZZZZZZZZZZZZZZZZZ'].receipt.caption).toBe('Bright, driving, wide awake');
    expect(byId['lib1ZZZZZZZZZZZZZZZZZZ'].receipt).not.toHaveProperty('caption');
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

  // BE-221 kept captions off any run health data shaped. DEC-208 (2026-12-17): a held heart rate and a
  // watch activity no longer shape a run at all, so these runs caption like any mood run, and the caption
  // service still sees only the chosen mood, taps and chip: never the heart rate, the watch activity or
  // a bio key.
  it.each([
    ['a heart rate held when the run began (mood branch)', 'emotion', { stableHR: 150, latestActivity: 'running', lastActivity: 'running' }],
    ['a heart rate on the old heart branch', 'biometric', { stableHR: 150, latestActivity: null, lastEmotionTaps: [] }],
    ['a watch-detected activity with no chip', 'emotion', { latestActivity: 'cycling' }],
  ])('FLAG ON: %s shapes nothing, so the run captions and the service sees no reading', async (_name, trigger, overrides) => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    mockPlaylistWithDiscovery();

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, trigger, makeState({ ...MOOD_ONLY, ...overrides }));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(captionService.captionDiscovery).toHaveBeenCalledTimes(1);
    const [, ctxArg] = captionService.captionDiscovery.mock.calls[0];
    expect(Object.keys(ctxArg).sort()).toEqual(['activity', 'emotionTaps', 'moodKey']);
    expect(JSON.stringify(ctxArg)).not.toMatch(/150|cycling|bio:/);
    expect(ctxArg.activity ?? null).toBe(overrides.lastActivity ?? null); // the chip, never the watch
  });

  // BE-227 (RA-1 on #279): the guard fails closed on the targets the selection used.
  it.each([
    ['say a health input reached them', { bpmCenter: 100, healthInputs: true }],
    ['do not say (no healthInputs field)', { bpmCenter: 100 }],
    ['are missing', undefined],
  ])('FLAG ON: a mood-only run whose targets %s → the caption service is never called', async (_name, targets) => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    const familiar  = [{ id: 'lib1ZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:lib1ZZZZZZZZZZZZZZZZZZ' }];
    const discovery = [{ id: 'd1ZZZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:d1ZZZZZZZZZZZZZZZZZZZZ', isDiscovery: true, recordingKey: 'youtube:d1', features: { bpm: 92, energy: 0.4, valence: 0.3 } }];
    orchestrator.generateV2.mockResolvedValueOnce({ familiar, discovery, merged: [...familiar, ...discovery], telemetry: { stageMs: {} }, targets });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ ...MOOD_ONLY, lastActivity: 'running' }));

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(captionService.captionDiscovery).not.toHaveBeenCalled();
  });

  // DEC-208 (2026-12-17): a stored health profile is never read by a generation, so it cannot shape the run or stop its captions.
  it('FLAG ON: a stored health profile is never read, so the mood run captions as usual', async () => {
    process.env.DISCOVERY_CAPTION_LLM = 'true';
    MedicalProfile.findOne.mockResolvedValue({ restingHeartRate: 62, hrv: 45, bodyBattery: 40 });
    mockPlaylistWithDiscovery();

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState(MOOD_ONLY));

    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
    expect(geminiEngine.buildEmotionPlaylist.mock.calls.at(-1)[0]).not.toHaveProperty('biometricContext');
    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
    expect(captionService.captionDiscovery).toHaveBeenCalledTimes(1);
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
    socket._trigger('emotion_update', { taps: [{ x: 0.5, y: 0.5 }], textPrompt: 'xZZZZZZZZZZZZZZZZZZZZZ', activity: 'running' });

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

// ── generateAndEmitPlaylist — skip_loop trigger ───────────────────────────────

describe('generateAndEmitPlaylist — skip_loop trigger', () => {
  it('emits playlist_ready with trigger=skip_loop', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'skip_loop', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.objectContaining({
      trigger: 'skip_loop',
    }));
  });

  // DEC-208 (2026-12-17): a skip_loop run has no heart-rate branch to take; it builds through the one mood path.
  it('builds through buildEmotionPlaylist with no taps and no heart rate', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'skip_loop', makeState({ lastEmotionTaps: [] }));

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    const arg = geminiEngine.buildEmotionPlaylist.mock.calls[0][0];
    expect(arg.emotionTaps).toEqual([]);
    expect(arg).not.toHaveProperty('biometric');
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
    // emit. The default fallback fixture ([{id:'lib1ZZZZZZZZZZZZZZZZZZ'},{id:'lib2ZZZZZZZZZZZZZZZZZZ'}]) already drops here.
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Gemini timeout'));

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
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
    expect(vectorDiscoveryFetch).not.toHaveBeenCalled();
    // …and the flow still delivers a familiar-only playlist (discovery:0), never an error.
    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].discovery).toBe(0);
    expect(ready[1].tracks.length).toBeGreaterThan(0);
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
  });

  // RA-215: the familiar-only build is the same selection pipeline, so a set's "כמה גיוון" shapes it too (MMR lambda, artist-list similarity).
  it('GUARD 1a + variety: the familiar-only build of a set hands the set\'s step to generateV2, and a build with no set hands null', async () => {
    const { buildPlanSnapshot } = require('../app/services/set/planSnapshot');
    const setFor = (variety) => ({
      userId: 'user-123', setId: '64b0000000000000000000bb', contextKey: null, hrBias: 0,
      plan: buildPlanSnapshot({
        nextPlan: { persistent: { setLenMin: 40, dir: 'auto', variety, styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } },
        taps: [{ x: 0.2, y: 0.3 }], lang: 'he', now: new Date('2026-12-23T10:00:00Z'),
      }),
    });
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    const famYt = { id: 'lib-yt-1', uri: 'youtube:libyt1', name: 'Familiar YT', artist: 'A', provider: 'youtube_music' };
    orchestrator.generateV2.mockImplementation(async () => ({ familiar: [famYt], discovery: [], merged: [famYt], telemetry: { stageMs: {} }, targets: { bpmCenter: 120 } }));

    await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.2, y: 0.3 }], lastReqId: 202 }), { set: setFor('very_varied') });
    expect(orchestrator.generateV2.mock.calls.at(-1)[0].variety).toBe('very_varied');

    orchestrator.generateV2.mockClear();
    await generateAndEmitPlaylist(makeSocket(), 'biometric', makeState({ lastReqId: 203 }));
    expect(orchestrator.generateV2.mock.calls.at(-1)[0].variety).toBeNull();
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
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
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
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Gemini timeout'));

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
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Gemini timeout'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    const call = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(call[1].tracks.length).toBeGreaterThan(0);
    expect(call[1].familiar).toBe(call[1].tracks.length);
  });

  // L1: the generic double-failure fallback is an off-vibe top-affinity dump — its receipt
  // must NOT overclaim a mood/heart match it never targeted (honest data, VISION).
  it('L1: generic library-fallback receipts make NO mood/heart claim (honest degradation)', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Gemini timeout'));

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
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Gemini timeout'));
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
  // BE-669: a model failure on an emotion build now goes on to Spotify with the mood's own parameters; this block pins the library ladder that runs when Spotify gives nothing.
  beforeEach(() => { spotify.fetchVibeDiscovery.mockResolvedValue([]); });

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

  // RA-4 (pin only, no wire change): a 429 pauses every Spotify search (spotify.searchPaused). With
  // the REAL translateToSpotify, no non-Spotify track can be resolved while it holds, so a user
  // whose library holds only non-Spotify tracks is served exactly one playlist_error, never a
  // playlist_ready that carries a URI the Spotify sink cannot play, and the run does not hang.
  it('RA-4: search paused + a library of only non-spotify tracks → exactly one playlist_error, no playlist_ready, no hang', async () => {
    const nonSpotify = [
      { id: 'yt-a', provider: 'youtube_music', name: 'Song A', artist: 'X', genres: ['pop'], uri: null },
      { id: 'yt-b', provider: 'youtube_music', name: 'Song B', artist: 'Y', genres: ['pop'], uri: null },
    ];
    MusicProfile.findOne.mockReturnValue(musicProfileQuery(makeMusicProfile({ library: nonSpotify })));
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: nonSpotify, discovery: [], merged: nonSpotify,
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });
    crossPlatform.translateToSpotify.mockImplementationOnce(jest.requireActual('../app/services/crossPlatform').translateToSpotify);
    spotify.searchPaused.mockReturnValue(true);
    try {
      const socket = makeSocket();
      await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 303 }));

      expect(spotify.searchTrackUri).not.toHaveBeenCalled();
      const errors = socket.emit.mock.calls.filter((c) => c[0] === 'playlist_error');
      expect(errors).toHaveLength(1);
      const readies = socket.emit.mock.calls.filter((c) => c[0] === 'playlist_ready');
      for (const r of readies) for (const t of r[1].tracks ?? []) expect(String(t.uri ?? '')).toMatch(/^spotify:/);
      expect(readies).toHaveLength(0);
    } finally {
      spotify.searchPaused.mockReturnValue(false);
    }
  });

  // RA-11: a track that carries a URI of another scheme never reaches playlist_ready on the Spotify sink.
  it('RA-11: a youtube:, album or other-scheme uri in the merged set never reaches playlist_ready', async () => {
    const SPOT = 'spotify:track:7ouMYWpwJ422jRcDASZB7P';
    const merged = [
      { id: 'a', uri: 'youtube:vid-a', name: 'A', artist: 'X' },
      { id: 'b', uri: 'spotify:album:4aawyAB9vmqN3uQ7FjRGTy', name: 'B', artist: 'X' },
      { id: 'c', uri: 'apple:track:1', name: 'C', artist: 'X' },
      { id: 'dZZZZZZZZZZZZZZZZZZZZZ', uri: SPOT, name: 'D', artist: 'X' },
      { id: 'bareeZZZZZZZZZZZZZZZZZ', name: 'E', artist: 'X' },
    ];
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: merged, discovery: [], merged, telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 304 }));
    const ready = socket.emit.mock.calls.find((c) => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].tracks.map((t) => t.uri)).toEqual([SPOT, 'spotify:track:bareeZZZZZZZZZZZZZZZZZ']);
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

  it('RA-21: the main path records only the tracks the Spotify sink accepted, and logs the refused count as a number', async () => {
    const serveLedger = require('../app/services/ledger/serveLedger');
    const good = { id: '7ouMYWpwJ422jRcDASZB7P', uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7P', provider: 'spotify', name: 'Good', artist: 'A', canonicalKey: 'at:a|good' };
    const bad  = { id: 'shortid', uri: 'spotify:track:short', provider: 'spotify', name: 'Bad', artist: 'B', canonicalKey: 'at:b|bad' };
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [], discovery: [good, bad], merged: [good, bad], telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });
    const logSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 42 }));
    const lines = logSpy.mock.calls.map((c) => String(c[0]));
    logSpy.mockRestore();
    const ready = socket.emit.mock.calls.find(([e]) => e === 'playlist_ready');
    expect(ready[1].tracks.map((t) => t.uri)).toEqual([good.uri]);
    expect(serveLedger.recordServes.mock.calls.at(-1)[0].entries.map((e) => e.canonicalKey)).toEqual(['at:a|good']);
    const session = require('../app/models/PlaylistSession').create.mock.calls.at(-1)[0];
    expect(session.trackIds).toEqual([good.id]);
    expect(session.trackKeys).toEqual(['at:a|good']);
    const done = lines.find((l) => l.startsWith('[generate] sink refused'));
    expect(done).toMatch(/\brefused=1\b/);
    expect(done).not.toMatch(/shortid|short|7ouMYW/);
  });

  it('LOW-1: the serve ledger records EXACTLY the served (post-resolve) tracks by their true identity — a candidate dropped at resolution is NOT ledgered', async () => {
    const serveLedger  = require('../app/services/ledger/serveLedger');
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 500')); // → deterministic fallback
    // The fallback's generateV2 (discoveryTracks:[]) surfaces one playable spotify track (ISRC-keyed,
    // so an at:artist|title recompute would MISS its true identity) and one youtube_music track with
    // NO uri that the Spotify sink DROPS at the client contract.
    const served  = { id: 'keep1ZZZZZZZZZZZZZZZZZ', provider: 'spotify', name: 'Keep', artist: 'A', isrc: 'USRC17607839', canonicalKey: 'isrc:USRC17607839' };
    const dropped = { id: 'yt-drop', provider: 'youtube_music', name: 'Drop', artist: 'B', canonicalKey: 'at:b|drop' };
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [served, dropped], discovery: [], merged: [served, dropped],
      telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
    });

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }], lastReqId: 320 }));

    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(ready[1].tracks.map(t => t.id)).toEqual(['keep1ZZZZZZZZZZZZZZZZZ']); // only the playable track reaches the client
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

  // DEC-208 (2026-12-17): there is no heart path and no synthetic bio key. A build throw on a socket that
  // holds a heart rate falls back library-only like any other run, and no selection is keyed by the reading.
  it('G-4: a build throw with a heart rate held falls back library-only under no bio key', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 500'));

    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running', lastReqId: 306 }));

    const fallbackCall = orchestrator.generateV2.mock.calls.find(
      c => Array.isArray(c[0].discoveryTracks) && c[0].discoveryTracks.length === 0);
    expect(fallbackCall).toBeTruthy();
    for (const [arg] of orchestrator.generateV2.mock.calls) {
      expect(String(arg.moodKey ?? '')).not.toMatch(/^bio:/);
      expect(arg.live).toEqual({ activity: null });
    }
    const ready = socket.emit.mock.calls.find(c => c[0] === 'playlist_ready');
    expect(ready[1].fallback).toBe(true);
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
  });
});

describe('session-history honesty (records what actually drove the generation)', () => {
  // R-24 (2026-12-17): the note is never stored, so an emotion session records its taps and an empty prompt.
  it('records the emotion taps, and never the note, for an emotion generation', async () => {
    const socket = makeSocket();
    const taps = [{ x: 0.1, y: 0.95 }];
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: taps, lastTextPrompt: 'gym' }));
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({
      emotionTaps: taps, contextPrompt: '',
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
      trackIds:  ['lib1ZZZZZZZZZZZZZZZZZZ', 'd1ZZZZZZZZZZZZZZZZZZZZ', 'd2ZZZZZZZZZZZZZZZZZZZZ'],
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
// R-24 / DEC-215 (2026-12-17): DAN-131 kept a note under a current grant. The note is now never held,
// never sent to the build and never stored, under any consent state, so a run never reads consent for it.
describe('R-24 — a note is never sent, stored or held, under any consent state', () => {
  const consent = require('../app/services/privacy/consent');
  const GRANTED = { granted: true, currentVersion: 1, staleVersion: false };
  const NOT_GRANTED = { granted: false, currentVersion: 1, staleVersion: false };
  const NOTE = 'slept badly, something soft';
  const taps = [{ x: -0.2, y: -0.4 }];
  const sentNote = () => geminiEngine.buildEmotionPlaylist.mock.calls
    .some(([arg]) => 'textPrompt' in arg || JSON.stringify(arg).includes(NOTE));

  afterEach(() => { consent.getConsentStatus.mockResolvedValue(GRANTED); });

  it.each([
    ['never granted', () => consent.getConsentStatus.mockResolvedValue(NOT_GRANTED)],
    ['granted at an older version (stale)', () => consent.getConsentStatus.mockResolvedValue({ granted: true, currentVersion: 2, staleVersion: true })],
    ['unreadable', () => consent.getConsentStatus.mockRejectedValue(new Error('MongoServerSelectionError'))],
    ['current', () => consent.getConsentStatus.mockResolvedValue(GRANTED)],
  ])('consent %s: a note left on the state is not sent, the session stores "", and consent is not read', async (_label, arrange) => {
    arrange();
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: NOTE });

    await generateAndEmitPlaylist(makeSocket(), 'emotion', state);

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledTimes(1);
    expect(sentNote()).toBe(false);
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
    expect(consent.getConsentStatus).not.toHaveBeenCalled();
  });

  it('a note-only request (no taps, no chip) routes to the mood pipeline with no taps and no note', async () => {
    const state = makeState({ lastEmotionTaps: [], lastTextPrompt: NOTE });

    await generateAndEmitPlaylist(makeSocket(), 'emotion', state);

    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(expect.objectContaining({ emotionTaps: [] }));
    expect(sentNote()).toBe(false);
    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
  });

  it('a biometric run stores no note and sends none', async () => {
    consent.getConsentStatus.mockResolvedValue(NOT_GRANTED);
    const state = makeState({ lastEmotionTaps: taps, lastTextPrompt: NOTE });

    await generateAndEmitPlaylist(makeSocket(), 'biometric', state);

    expect(PlaylistSession.create.mock.calls[0][0].contextPrompt).toBe('');
    expect(sentNote()).toBe(false);
    expect(consent.getConsentStatus).not.toHaveBeenCalled();
  });

  it('the socket door holds no note, even before any withdrawal; a withdrawal keeps the taps', () => {
    const { withholdSocketBiometrics } = require('../app/sockets/biometricHandler');
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('emotion_update', { taps: [{ x: 0.1, y: 0.1 }], textPrompt: 'tired today' });
    expect(_debounceMap.get(socket.id).lastTextPrompt).toBe('');

    expect(withholdSocketBiometrics(socket.id)).toBe(true);

    expect(_debounceMap.get(socket.id).lastTextPrompt).toBe('');
    expect(_debounceMap.get(socket.id).lastEmotionTaps).toEqual([{ x: 0.1, y: 0.1 }]); // the taps are not health data
  });
});

// BE-602 (owner ruling 2026-12-22, round 4): an installed older build still sends `textPrompt` on emotion_update. The
// door drops the field at admission: it is never read, so no copy of it is made, held, logged or passed on.
describe('BE-602 — emotion_update never reads the textPrompt an older client sends', () => {
  const WORDS = 'slept badly, something soft 7f3a';

  it('the field is not read at admission, and nothing of it is in the socket state or the log', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    let reads = 0;
    const payload = { taps: [{ x: 0.2, y: 0.3 }], activity: 'running', mode: 'live' };
    Object.defineProperty(payload, 'textPrompt', { enumerable: true, get() { reads += 1; return WORDS; } });
    const logged = [];
    const spies = ['log', 'warn', 'info'].map((k) => jest.spyOn(console, k).mockImplementation((...a) => { logged.push(a.join(' ')); }));
    try {
      socket._trigger('emotion_update', payload);
    } finally { spies.forEach((sp) => sp.mockRestore()); }

    expect(reads).toBe(0);
    const held = _debounceMap.get(socket.id);
    expect(JSON.stringify(held)).not.toContain(WORDS);
    expect(held.lastTextPrompt).toBe('');
    expect(held.lastEmotionTaps).toEqual([{ x: 0.2, y: 0.3 }]);
    expect(held.lastActivity).toBe('running');
    expect(logged.join('\n')).not.toContain(WORDS);
  });

  it('an update with no textPrompt at all (a current client) is admitted as before', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('emotion_update', { taps: [{ x: 0.4, y: -0.1 }], activity: null });
    const held = _debounceMap.get(socket.id);
    expect(held.lastTextPrompt).toBe('');
    expect(held.lastEmotionTaps).toEqual([{ x: 0.4, y: -0.1 }]);
  });
});

describe('serve ledger wiring (variance engine, Phase 3)', () => {
  const serveLedger = require('../app/services/ledger/serveLedger');

  // DEC-208 (2026-12-17): no heart rate keys a set, so the synthetic bio:* moodKey is gone with the HR branch.
  it('a held heart rate never yields a bio:* moodKey: the session records none', async () => {
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running' }));

    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({
      moodKey: null, biometricSnapshot: { activity: null },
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

  it('a held heart rate leaves no band and no watch activity in the ledger', async () => {
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running' }));

    const arg = serveLedger.recordServes.mock.calls.at(-1)[0];
    for (const entry of arg.entries) {
      expect(entry.moodKey).toBeNull();
      expect(entry.bioState).toEqual({ tempoBand: null, activity: null });
    }
  });

  it('a ledger write failure never breaks the playlist emit', async () => {
    serveLedger.recordServes.mockRejectedValueOnce(new Error('mongo down'));
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState());

    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything());
  });

  it('a held heart rate reaches v2 as neither a bio moodKey nor a live heart rate', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    const socket = makeSocket();

    await generateAndEmitPlaylist(socket, 'biometric', makeState({ stableHR: 150, latestActivity: 'running' }));

    expect(orchestrator.generateV2).toHaveBeenCalledWith(expect.objectContaining({
      moodKey: null, live: { activity: null },
    }));
  });
});

describe('mood-aware fallback when the LLM fails (zero-tolerance holds without AI)', () => {
  readStoredLibraryAsIs();
  // BE-669: a model failure on an emotion build now goes on to Spotify with the mood's own parameters; this block pins the library ladder that runs when Spotify gives nothing.
  beforeEach(() => { spotify.fetchVibeDiscovery.mockResolvedValue([]); });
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
    expect(spotify.fetchVibeDiscovery).toHaveBeenCalledWith('spotify-access-token', query, { limit: 60, signal: expect.any(AbortSignal), probe: { start: expect.any(Function), end: expect.any(Function) }, deadlineAt: expect.any(Number) });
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

// ── BE-661: the bounded discovery refresh the handler wires into the generation core ──

describe('BE-661: the handler hands the core a refresh port built on the SAME discovery port', () => {
  const QUERY = Object.freeze({ seed_genres: ['afrobeat'], mood_keywords: ['heavy'], playlist_queries: ['beast mode'] });
  const SERVED_KEY = 'at:|song served';
  afterEach(() => { delete process.env.GENERATION_AI_BUDGET_MS; });

  async function run() {
    const orchestrator = require('../app/services/generation/orchestrator');
    let captured;
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
      captured = fetchTracks;
      return { params: AI_PARAMS, query: QUERY, tracks: [] };
    });
    const state = makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] });
    await generateAndEmitPlaylist(makeSocket(), 'emotion', state);
    const args = orchestrator.generateV2.mock.calls.at(-1)[0];
    return { args, captured, state };
  }

  it('generateV2 gets a refreshDiscovery that fetches with the engine\'s own params and query, and the served window as a local skip', async () => {
    spotify.fetchVibeDiscovery.mockResolvedValue([{ id: 'FRESH'.padEnd(22, 'x'), name: 'Fresh', artists: [{ id: 'a1' }] }]);
    spotify.getArtistsGenres.mockResolvedValue({ a1: ['afrobeat'] });
    const { args } = await run();
    spotify.fetchVibeDiscovery.mockClear();

    expect(typeof args.refreshDiscovery).toBe('function');
    const fresh = await args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) });

    expect(fresh.map((t) => t.id)).toEqual(['FRESH'.padEnd(22, 'x')]);
    expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
    const [token, query, opts] = spotify.fetchVibeDiscovery.mock.calls[0];
    expect(token).toBe('spotify-access-token');
    expect(query).toBe(QUERY); // what Spotify is sent is the engine's health-free query and nothing else
    expect(Object.keys(opts).sort()).toEqual(['deadlineAt', 'limit', 'probe', 'signal', 'skip']); // deadlineAt (RA-7): a server clock value, in no request
    expect(opts.limit).toBe(60);
    // RA-206: the probe is two local stamping functions, nothing of a person (Spotify never receives it either: the structural suite)
    expect(Object.keys(opts.probe).sort()).toEqual(['end', 'start']);
    expect(typeof opts.probe.start).toBe('function');
    expect(typeof opts.probe.end).toBe('function');
    expect(opts.skip({ id: 'x', name: 'Song served', provider: 'spotify' })).toBe(true); // served: skipped locally
    expect(opts.skip({ id: 'y', name: 'Song other', provider: 'spotify' })).toBe(false);
  });

  it('generateV2 gets a playingSong that asks the set engine which song this account is on (RA-10)', async () => {
    const asked = jest.spyOn(require('../app/services/set/setEngine'), 'currentSongOf').mockResolvedValue('song-on');
    try {
      const { args } = await run();
      expect(asked).not.toHaveBeenCalled(); // only a replay asks it
      await expect(args.playingSong()).resolves.toBe('song-on');
      expect(asked).toHaveBeenCalledWith(args.userId);
    } finally { asked.mockRestore(); }
  });

  // BE-772 (BE-703): a raw Spotify track carries `artists[]` and no `artist`; two songs with one title are two songs to the skip.
  it('the served-window skip tells two same-title songs apart by their artists list', async () => {
    spotify.fetchVibeDiscovery.mockResolvedValue([]);
    const { args } = await run();
    spotify.fetchVibeDiscovery.mockClear();
    await args.refreshDiscovery({ excludeCanonicalKeys: new Set(['at:beyonce|halo']) });
    const { skip } = spotify.fetchVibeDiscovery.mock.calls[0][2];
    expect(skip({ id: 'a', name: 'Halo', artists: [{ id: 'ar1', name: 'Beyoncé' }], provider: 'spotify' })).toBe(true);
    expect(skip({ id: 'b', name: 'Halo', artists: [{ id: 'ar2', name: 'Texas' }], provider: 'spotify' })).toBe(false);
  });

  // RA-7: the pass's deadline travels beside them, for the adapter's extra reads alone; it is in no request.
  it('the first fetch is unchanged but for the run\'s stop signal and the stall probe: no skip, { limit: 60, signal, probe }', async () => {
    const { captured } = await run();
    spotify.fetchVibeDiscovery.mockClear();
    spotify.fetchVibeDiscovery.mockResolvedValue([]);

    await captured(AI_PARAMS, QUERY);

    expect(spotify.fetchVibeDiscovery.mock.calls[0][2]).toEqual({ limit: 60, signal: expect.any(AbortSignal), probe: { start: expect.any(Function), end: expect.any(Function) }, deadlineAt: expect.any(Number) });
    expect(spotify.fetchVibeDiscovery.mock.calls[0][2].skip).toBeUndefined();
  });

  it('with no budget left for it, the refresh asks Spotify nothing', async () => {
    process.env.GENERATION_AI_BUDGET_MS = '100';
    const { args } = await run();
    spotify.fetchVibeDiscovery.mockClear();

    expect(await args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) })).toEqual([]);
    expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
  });

  it('an engine result without a query leaves the refresh asking nothing (fails closed)', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    geminiEngine.buildEmotionPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: [] });
    await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));
    spotify.fetchVibeDiscovery.mockClear();

    const { refreshDiscovery } = orchestrator.generateV2.mock.calls.at(-1)[0];
    expect(await refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) })).toEqual([]);
    expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
  });

  // RA-22 × BE-661: the refresh is one more Spotify request, so a stall in IT pauses Spotify discovery like the
  // first fetch's stall does, but only when that request really started: a stall elsewhere says nothing of Spotify.
  describe('RA-22: a stalled refresh', () => {
    afterEach(() => { jest.useRealTimers(); delete process.env.VECTOR_DISCOVERY; });

    it('pauses Spotify discovery for minutes when the refresh\'s own Spotify request never answered', async () => {
      const { args } = await run();
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
      spotify.fetchVibeDiscovery.mockReset();
      spotify.fetchVibeDiscovery.mockImplementation(hangingRequest);
      jest.useFakeTimers();

      const settled = args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) }).then(() => 'resolved', (e) => e.code);
      await jest.advanceTimersByTimeAsync(19_000);

      expect(await settled).toBe('gen_budget');
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
      expect(spotify.markDiscoveryUnavailable).toHaveBeenCalledTimes(1);
      const [pauseMs] = spotify.markDiscoveryUnavailable.mock.calls[0];
      expect(pauseMs).toBeGreaterThanOrEqual(60_000);
      expect(pauseMs).toBeLessThanOrEqual(600_000);
    });

    it('does not when the stall was not in a Spotify request (the vector corpus hung instead)', async () => {
      const { args } = await run();
      process.env.VECTOR_DISCOVERY = 'true';
      const { vectorDiscoveryFetch } = require('../app/services/discovery/discoveryFetch');
      vectorDiscoveryFetch.mockReturnValueOnce(new Promise(() => {}));
      spotify.fetchVibeDiscovery.mockClear();
      jest.useFakeTimers();

      const settled = args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) }).then(() => 'resolved', (e) => e.code);
      await jest.advanceTimersByTimeAsync(19_000);

      expect(await settled).toBe('gen_budget');
      expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
    });
  });

  // RA-101 / SEC-DR-5: a pass that had less than one full request timeout to run is cut, never blamed on Spotify.
  describe('RA-101 and RA-102: what a cut means', () => {
    afterEach(() => { jest.useRealTimers(); });
    const SIGNAL_OF = () => spotify.fetchVibeDiscovery.mock.calls.at(-1)[2].signal;

    it('the refresh cut with only ~6 s of window pauses nothing, and still stops the pass', async () => {
      const { args } = await run();
      spotify.fetchVibeDiscovery.mockReset();
      spotify.fetchVibeDiscovery.mockImplementation(hangingRequest);
      jest.useFakeTimers();
      await jest.advanceTimersByTimeAsync(12_000); // the first fetch and the selection used most of the 18 s

      const settled = args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) }).then(() => 'resolved', (e) => e.code);
      await jest.advanceTimersByTimeAsync(7_000);

      expect(await settled).toBe('gen_budget');
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
      expect(SIGNAL_OF().aborted).toBe(true); // RA-102: the pass is told to stop
    });

    it('the first fetch cut when Spotify had only ~6 s of the 18 s (a slow LLM took the rest) pauses nothing', async () => {
      spotify.fetchVibeDiscovery.mockImplementation(hangingRequest);
      geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
        await new Promise((r) => setTimeout(r, 12_000));
        return fetchTracks(AI_PARAMS, Object.freeze({ seed_genres: ['pop'], mood_keywords: [], playlist_queries: ['calm'] }));
      });
      jest.useFakeTimers();
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 77 }));
      await jest.advanceTimersByTimeAsync(0);
      await jest.advanceTimersByTimeAsync(19_000);
      await jest.advanceTimersByTimeAsync(0);

      expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
      expect(SIGNAL_OF().aborted).toBe(true);
    });

    it('a first-fetch cut after a full request timeout of Spotify silence still pauses, and stops the pass', async () => {
      spotify.fetchVibeDiscovery.mockImplementation(hangingRequest);
      geminiEngine.buildEmotionPlaylist.mockImplementation(({ fetchTracks }) => fetchTracks(AI_PARAMS, Object.freeze({ seed_genres: ['pop'], mood_keywords: [], playlist_queries: ['calm'] })));
      jest.useFakeTimers();
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 78 }));
      await jest.advanceTimersByTimeAsync(0);
      await jest.advanceTimersByTimeAsync(19_000);
      await jest.advanceTimersByTimeAsync(0);

      expect(spotify.markDiscoveryUnavailable).toHaveBeenCalledTimes(1);
      expect(SIGNAL_OF().aborted).toBe(true);
    });
  });

  it('RA-105: a refresh of a superseded run asks Spotify nothing', async () => {
    const { args, state } = await run();
    spotify.fetchVibeDiscovery.mockClear();

    state.genSeq += 1; // a newer generation claimed the socket
    expect(await args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) })).toEqual([]);
    expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
  });

  it('RA-105: nor when a waiting run owns the newest request', async () => {
    const { args, state } = await run();
    spotify.fetchVibeDiscovery.mockClear();

    state.waitingRun = { dropped: false };
    expect(await args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) })).toEqual([]);
    expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
  });

  it('RA-106: the session row keeps the taps the run started with, not those an emotion_update brought during it', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    const started = [{ x: 0.1, y: 0.95 }];
    const state = makeState({ lastEmotionTaps: started });
    orchestrator.generateV2.mockImplementationOnce(async () => {
      state.lastEmotionTaps = [{ x: 0.9, y: 0.05 }]; // an emotion_update lands while the refresh is out
      return {
        familiar: [], discovery: [{ id: 'D1'.padEnd(22, 'x') }],
        merged: [{ id: 'D1'.padEnd(22, 'x'), uri: `spotify:track:${'D1'.padEnd(22, 'x')}`, isDiscovery: true }],
        telemetry: { poolSize: 1, afterFilters: 1, relaxLevel: 0, stageMs: { total: 1 } }, targets: { bpmCenter: 120 },
      };
    });

    await generateAndEmitPlaylist(makeSocket(), 'emotion', state);

    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(PlaylistSession.create.mock.calls[0][0].emotionTaps).toEqual(started);
  });

  // BE-732 (security review S3-4): a set's selection targets use the same frozen taps, not the ones an
  // emotion_update brought while the run's earlier awaits were out.
  it('RA-106: a set\'s selection targets read the taps the run started with', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    const { buildPlanSnapshot } = require('../app/services/set/planSnapshot');
    const started = [{ x: 0.1, y: 0.95 }];
    const state = makeState({ lastEmotionTaps: started });
    const plan = buildPlanSnapshot({
      nextPlan: { persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } },
      taps: started, lang: 'he', now: new Date('2026-12-23T10:00:00Z'),
    });
    let moved = false;
    // an emotion_update lands while the run reads the user (one of its first awaits after the taps were frozen)
    User.findById.mockImplementationOnce(async () => { moved = true; state.lastEmotionTaps = [{ x: 0.9, y: 0.05 }]; return SPOTIFY_USER; });
    orchestrator.buildTargets.mockClear();
    await generateAndEmitPlaylist(makeSocket(), 'emotion', state, { set: { userId: 'user-123', setId: '64b0000000000000000000bb', plan, contextKey: null, hrBias: 0 } });
    expect(moved).toBe(true);
    const lined = orchestrator.buildTargets.mock.calls.map(([a]) => a).filter((a) => a.energyLine);
    expect(lined.length).toBeGreaterThan(0);
    expect(lined.map((a) => a.taps)).toEqual(lined.map(() => started));
  });

  // A 429 while tagging costs the refresh its genres only (F-17: /artists holds the tags alone). A pause of discovery, which a search or a
  // playlist 429 sets, is another thing: the next pass then sends Spotify nothing.
  it('compliance F1: a 429 while tagging artists returns the collected tracks, untagged, and the pause stands', async () => {
    spotify.fetchVibeDiscovery.mockResolvedValue([{ id: 'r1', name: 'R', artists: [{ id: 'a1' }, { id: 'a2' }] }]);
    spotify.getArtistsGenres.mockRejectedValue(Object.assign(new Error('429'), { response: { status: 429, headers: {} } }));
    const { args } = await run();

    const out = await args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) });

    expect(out).toHaveLength(1);
    expect(out[0].genres).toEqual([]);

    // With discovery paused the next pass sends Spotify nothing.
    spotify.discoveryPaused.mockReturnValue(true);
    spotify.fetchVibeDiscovery.mockClear();
    try {
      expect(await args.refreshDiscovery({ excludeCanonicalKeys: new Set([SERVED_KEY]) })).toEqual([]);
      expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
    } finally { spotify.discoveryPaused.mockReturnValue(false); }
  });

  it('the refresh result is logged on the selection line when the core refreshed', async () => {
    const orchestrator = require('../app/services/generation/orchestrator');
    orchestrator.generateV2.mockResolvedValueOnce({
      familiar: [], discovery: [{ id: 'D9'.padEnd(22, 'x') }], merged: [{ id: 'D9'.padEnd(22, 'x'), uri: `spotify:track:${'D9'.padEnd(22, 'x')}`, isDiscovery: true }],
      telemetry: { poolSize: 60, featured: 0, banded: 60, afterFilters: 1, relaxLevel: 2, stageMs: { total: 5 }, discoveryRefresh: { fetched: 40, added: 38 } },
      targets: { bpmCenter: 120 },
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.95 }] }));
      const line = warn.mock.calls.map((c) => String(c[0])).find((l) => l.startsWith('[selection.v2]'));
      expect(line).toMatch(/ refresh=40\/38 /);
    } finally { warn.mockRestore(); }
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
  });

  it('request_playlist calls generateAndEmitPlaylist with emotion trigger', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);

    const taps = [{ x: 0.3, y: 0.6 }];
    socket._trigger('emotion_update', { taps, textPrompt: 'study' });
    socket._trigger('request_playlist');

    // Wait for the async pipeline to settle
    await new Promise(r => setTimeout(r, 50));

    // R-24: the taps reach the build; the note sent with them does not.
    expect(geminiEngine.buildEmotionPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ emotionTaps: taps })
    );
    expect(JSON.stringify(geminiEngine.buildEmotionPlaylist.mock.calls[0][0])).not.toContain('study');
  });

});

// DEC-208 / DEC-213 / R-02, R-03, R-05, R-17 (2026-12-17). The blocks that pinned these units are deleted
// with the units: "Listen to your heart" (request_heart_playlist, its heart-rate resolution from logs, the
// client and the MedicalProfile, and its Art.9 gate), resolveBiometricContext, the reading-driven
// recalibration (the streaming debounce, the immediate lane, the band hysteresis latch, the activity
// trigger, the Live-mode buffer serve, the taxonomy regime trigger, the duplicate-serve latch and its serve
// claim), the LLM band context, the skip loop and the reward lane. One guarantee replaces them, pinned here
// on the real handler: no heart request, reading, skip or playback event starts a set, reads a stored vital
// or teaches anything.
describe('DEC-208 / DEC-213 — the deleted lanes stay deleted', () => {
  const orchestrator = require('../app/services/generation/orchestrator');
  const { dispatchReward } = require('../app/services/learning/rewardDispatch');
  const { handleBiometricReading } = require('../app/sockets/biometricHandler');
  const settle = () => new Promise((r) => setTimeout(r, 50));
  const nothingStarted = (socket) => {
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
    expect(orchestrator.generateV2).not.toHaveBeenCalled();
    expect(PlaylistSession.create).not.toHaveBeenCalled();
    expect(socket.emit.mock.calls.filter(([e]) => /^playlist_|^recalibration_/.test(e))).toEqual([]);
  };

  it('the handler no longer exports the heart-rate units, and the engine no longer has the heart-rate build', () => {
    const handler = require('../app/sockets/biometricHandler');
    expect(handler).not.toHaveProperty('recalibrateForBand');
    expect(handler).not.toHaveProperty('resolveBiometricContext');
    expect(jest.requireActual('../app/services/geminiEngine')).not.toHaveProperty('adjustBiometricPlaylist');
  });

  it.each([
    ['with a client heart rate', { mode: 'live', reqId: 1, heartRate: 88 }],
    ['with logged readings and a stored resting heart rate only', { mode: 'live', reqId: 2 }],
    ['with a non-physiological client heart rate', { mode: 'live', reqId: 3, heartRate: 0 }],
  ])('request_heart_playlist %s: no answer, no set, no vital read', async (_label, payload) => {
    mockBiometricLogs([{ heartRate: 120, activity: 'running' }]);
    MedicalProfile.findOne.mockResolvedValue({ restingHeartRate: 60 });
    const socket = makeSocket();
    registerBiometricHandler(socket);

    socket._trigger('request_heart_playlist', payload);
    await settle();

    nothingStarted(socket);
    expect(socket.emit).not.toHaveBeenCalled();
    expect(BiometricLog.find).not.toHaveBeenCalled();
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
    expect(logBiometricAccess).not.toHaveBeenCalled();
  });

  it('readings on both lanes, across both cuts and an activity change, in Live mode, start nothing and read no vital store', async () => {
    jest.useFakeTimers();
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('live_mode', { enabled: true });
    const at = (i) => new Date(Date.now() - (10 - i) * 60_000).toISOString();

    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 65, activityType: 0, startTimeLocal: at(0) } });
    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 95, activityType: 0, startTimeLocal: at(1) } });
    await socket._trigger('biometric_push', { source: 'garmin', raw: { heartRate: 130, activityType: 1, startTimeLocal: at(2) } });
    handleBiometricReading(socket, 'garmin', { heartRate: 150, activityType: 2, startTimeLocal: at(3) }, { immediate: true });
    jest.advanceTimersByTime(60_000);
    jest.useRealTimers();
    await settle();

    nothingStarted(socket);
    expect(socket.emit.mock.calls.map(([e]) => e)).toEqual(['biometric_ack', 'biometric_ack', 'biometric_ack', 'biometric_ack']);
    expect(liveStateAdapter.onlineUpdate).not.toHaveBeenCalled();
    expect(baselines.peekBaselines).not.toHaveBeenCalled();
    expect(sleepHistoryRepo.readNightHistory).not.toHaveBeenCalled();
    expect(shadowBufferRepo.getBuffer).not.toHaveBeenCalled();
    expect(_debounceMap.get(socket.id)).toEqual(expect.objectContaining({ stableHR: null, servedHR: null, liveMode: false }));
  });

  it('after a real serve, skips and playback events in any number start nothing and reach no reward lane', async () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);
    socket._trigger('emotion_update', { taps: [{ x: 0.3, y: 0.6 }] });
    socket._trigger('request_playlist', { reqId: 9 });
    await settle();
    expect(socket.emit).toHaveBeenCalledWith('playlist_ready', expect.anything()); // the serve really happened
    jest.clearAllMocks();

    for (let i = 0; i < 4; i += 1) socket._trigger('track_skipped', {});
    socket._trigger('playback_event', { type: 'complete', positionMs: 210_000, trackKey: 'mbid:9f4a' });
    socket._trigger('playback_event', { type: 'skip', positionMs: 5_000, trackKey: 'mbid:9f4b' });
    await settle();

    nothingStarted(socket);
    expect(socket.emit).not.toHaveBeenCalled();
    expect(dispatchReward).not.toHaveBeenCalled();
    expect(_debounceMap.get(socket.id).playWindow ?? null).toBeNull();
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

// ── THE FLIP (variance engine, Phase 6): v2 serves; legacy is the frozen rollback ──

describe('the sealed engine — v2 is the only serving path', () => {
  const orchestrator = require('../app/services/generation/orchestrator');
  const INTENSE = [{ x: 0.1, y: 0.95 }];

  // DEC-208 (2026-12-17): the state's held heart rate (80 in makeState) never reaches v2; live is the chip only.
  it('generateV2 gets the mood, LLM params and discovery — and no live heart rate — unconditionally', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: INTENSE }));

    expect(orchestrator.generateV2).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'user-123',
      moodKey: 'intense',
      aiParams: AI_PARAMS,
      discoveryTracks: DISCOVERY_TRACKS,
      live: { activity: null },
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

  it('records the resolved moodKey on the session, and a biometric run records none (DEC-208: no bio:* key)', async () => {
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: INTENSE }));
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({ moodKey: 'intense' }));

    PlaylistSession.create.mockClear();
    await generateAndEmitPlaylist(makeSocket(), 'biometric', makeState());
    expect(PlaylistSession.create).toHaveBeenCalledWith(expect.objectContaining({ moodKey: null }));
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

// DEC-208 / R-02 (2026-12-17): Live mode drove the heart-rate serve, which is gone. An installed older build
// still sends live_mode, so the door accepts it and ignores it: it creates no state and sets no flag.
describe('live_mode socket event', () => {
  it('is accepted and ignored: no state, no flag, no emit', () => {
    const socket = makeSocket();
    registerBiometricHandler(socket);

    expect(() => socket._trigger('live_mode', { enabled: true })).not.toThrow();
    expect(_debounceMap.has(socket.id)).toBe(false);

    socket._trigger('emotion_update', { taps: [] });
    socket._trigger('live_mode', { enabled: true });
    expect(_debounceMap.get(socket.id).liveMode).toBe(false);
    expect(socket.emit).not.toHaveBeenCalled();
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

  // RA-22: the switch is Spotify's, so it trips only when Spotify discovery had started and did not answer.
  it('an AI/discovery stall in Spotify discovery falls back to a real playlist and pauses discovery for minutes', async () => {
    // The LLM step reaches the discovery port, whose Spotify call never answers.
    spotify.fetchVibeDiscovery.mockImplementation(hangingRequest);
    geminiEngine.buildEmotionPlaylist.mockImplementation(({ fetchTracks }) => fetchTracks(AI_PARAMS, Object.freeze({ seed_genres: ['pop'], mood_keywords: [], playlist_queries: ['calm'] })));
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
    // next gen skips the stalled discovery, for minutes (not the 1 h default)
    expect(spotify.markDiscoveryUnavailable).toHaveBeenCalledTimes(1);
    const [pauseMs] = spotify.markDiscoveryUnavailable.mock.calls[0];
    expect(pauseMs).toBeGreaterThanOrEqual(60_000);
    expect(pauseMs).toBeLessThanOrEqual(600_000);
  });

  // BE-669: the model step is cut, and the run goes on to ONE Spotify search from the mood's own words (the model's step never reached
  // discovery). Before BE-669 this pin said "no Spotify request at all" and "served by the library fallback"; the first caught a stall that
  // sent or switched anything on its own, the second a run left without a playlist. Now it catches: a Spotify request that is not exactly the
  // one mood-only search, a request that carries anything but the mood's own words, the pause switch tripped by an LLM stall, and a run
  // that ends without a playlist.
  it('RA-22: an LLM stall before discovery started never switches Spotify discovery off, and costs exactly one search, by the mood\'s own words', async () => {
    const { buildMoodParams } = require('../app/services/moodDescriptors');
    const taps = [{ x: 0.5, y: 0.5 }];
    geminiEngine.buildEmotionPlaylist.mockReturnValue(new Promise(() => {})); // fetchTracks is never called
    jest.useFakeTimers();
    const socket = makeSocket();
    generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: taps, lastReqId: 41 }));
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(19_000);
    await jest.advanceTimersByTimeAsync(0);
    const ready = socket.emit.mock.calls.find(([e]) => e === 'playlist_ready');
    expect(ready).toBeDefined();                  // served...
    expect(ready[1].fallback).toBeFalsy();        // ...by the ordinary path from the mood, not the library ladder
    expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
    expect(spotify.fetchVibeDiscovery.mock.calls[0][1].playlist_queries).toEqual(buildMoodParams(taps, {}).playlist_queries);
    expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
  });

  // BE-669: and when the mood-only search itself stalls, it trips the switch as any discovery does, and the person gets the library ladder.
  it('RA-22 (BE-669): when the mood-only search itself stalls, discovery is paused for minutes and the run is still answered', async () => {
    spotify.fetchVibeDiscovery.mockImplementation(hangingRequest);
    geminiEngine.buildEmotionPlaylist.mockReturnValue(new Promise(() => {})); // the model never answers
    jest.useFakeTimers();
    const socket = makeSocket();
    generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 42 }));
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(19_000);   // the model's 18 s budget: the mood-only search starts
    expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
    expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled(); // the request has been pending ~1 s only
    await jest.advanceTimersByTimeAsync(9_000);    // its own cut at the build's ceiling (27 s), a request pending over one call timeout
    await jest.advanceTimersByTimeAsync(0);
    expect(spotify.markDiscoveryUnavailable).toHaveBeenCalledTimes(1);
    const [pauseMs] = spotify.markDiscoveryUnavailable.mock.calls[0];
    expect(pauseMs).toBeGreaterThanOrEqual(60_000);
    expect(pauseMs).toBeLessThanOrEqual(600_000);
    expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);     // nothing more was sent
    const ready = socket.emit.mock.calls.find(([e]) => e === 'playlist_ready');
    expect(ready).toBeDefined();
    expect(ready[1].fallback).toBe(true);                             // the library ladder answered, before the 30 s wall clock
    expect(socket.emit).not.toHaveBeenCalledWith('playlist_error', expect.anything());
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
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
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

// "כמה גיוון" (docs/contracts A-09, P-33): a set reads the variety its frozen plan carries and hands it to the two
// places that choose among candidates: vector discovery (the pick of 30 from up to 180) and the final selection.
// A request_playlist has no plan, so it passes null, which is today's selection exactly.
describe('variety threading ("כמה גיוון")', () => {
  const orchestrator = require('../app/services/generation/orchestrator');
  const { vectorDiscoveryFetch } = require('../app/services/discovery/discoveryFetch');
  const { buildPlanSnapshot } = require('../app/services/set/planSnapshot');
  const planOf = (variety) => {
    const snap = buildPlanSnapshot({
      nextPlan: { persistent: { setLenMin: 40, dir: 'auto', variety, styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } },
      taps: [{ x: 0.2, y: 0.3 }], lang: 'he', now: new Date('2026-12-23T10:00:00Z'),
    });
    return variety === undefined ? (({ variety: _v, ...rest }) => rest)(snap) : snap; // an older plan has no key at all
  };
  const setOf = (plan) => ({ userId: 'user-123', setId: '64b0000000000000000000bb', plan, contextKey: null, hrBias: 0 });

  beforeEach(() => {
    process.env.VECTOR_DISCOVERY = 'true';
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
      await fetchTracks(AI_PARAMS);
      return { params: AI_PARAMS, tracks: DISCOVERY_TRACKS };
    });
  });
  afterEach(() => { delete process.env.VECTOR_DISCOVERY; });

  it('a set passes its plan\'s variety; request_playlist passes null', async () => {
    for (const variety of ['very_close', 'close', 'middle', 'varied', 'very_varied']) {
      vectorDiscoveryFetch.mockClear();
      orchestrator.generateV2.mockClear();
      await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.2, y: 0.3 }] }), { set: setOf(planOf(variety)) });
      expect([variety, vectorDiscoveryFetch.mock.calls.map(([a]) => a.variety)]).toEqual([variety, [variety]]);
      expect([variety, orchestrator.generateV2.mock.calls.map(([a]) => a.variety)]).toEqual([variety, [variety]]);
    }
    vectorDiscoveryFetch.mockClear();
    orchestrator.generateV2.mockClear();
    await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.2, y: 0.3 }] }));
    expect(vectorDiscoveryFetch.mock.calls.map(([a]) => a.variety)).toEqual([null]);
    expect(orchestrator.generateV2.mock.calls.map(([a]) => a.variety)).toEqual([null]);
  });

  it('a set whose plan has no variety (a moment from before the field) reads middle, never null', async () => {
    await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.2, y: 0.3 }] }), { set: setOf(planOf(undefined)) });
    expect(vectorDiscoveryFetch.mock.calls.map(([a]) => a.variety)).toEqual(['middle']);
    expect(orchestrator.generateV2.mock.calls.map(([a]) => a.variety)).toEqual(['middle']);
  });
});

describe('variety on the Spotify path ("כמה גיוון", VECTOR_DISCOVERY off)', () => {
  const { buildPlanSnapshot } = require('../app/services/set/planSnapshot');
  const setFor = (variety, styles = [], excludeStyles = []) => ({
    userId: 'user-123', setId: '64b0000000000000000000bb', contextKey: null, hrBias: 0,
    plan: buildPlanSnapshot({
      nextPlan: { persistent: { setLenMin: 40, dir: 'auto', variety, styles, excludeStyles }, oneShot: { styles: null, noLearn: false } },
      taps: [{ x: 0.2, y: 0.3 }], lang: 'he', now: new Date('2026-12-23T10:00:00Z'),
    }),
  });
  const PARAMS = { ...AI_PARAMS, allow_genres: ['ambient', 'chill', 'piano', 'lo-fi', 'downtempo', 'classical'], exclude_genres: ['lo-fi'] };
  const QUERY = Object.freeze({ seed_genres: Object.freeze(['ambient', 'chill', 'piano']), mood_keywords: Object.freeze(['calm']), playlist_queries: Object.freeze(['calm vibes', 'relaxing']) });
  let captured;
  beforeEach(() => {
    delete process.env.VECTOR_DISCOVERY;
    spotify.fetchVibeDiscovery.mockResolvedValue([{ id: 'r1', artists: [{ id: 'a1' }] }]);
    spotify.getArtistsGenres.mockResolvedValue({ a1: ['ambient'] });
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => { captured = fetchTracks; return { params: PARAMS, tracks: [] }; });
  });
  const run = async (opts) => {
    spotify.fetchVibeDiscovery.mockClear();
    await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.2, y: 0.3 }] }), opts);
    await captured(PARAMS, QUERY);
    return spotify.fetchVibeDiscovery.mock.calls;
  };

  it('a set sends its step and the query shaped by it; the playlist queries and mood words are the query\'s own', async () => {
    const calls = await run({ set: setFor('very_varied') });
    expect(calls).toHaveLength(1);
    const [token, query, opts] = calls[0];
    expect(token).toBe('spotify-access-token');
    expect(opts).toEqual({ limit: 60, signal: expect.any(AbortSignal), probe: { start: expect.any(Function), end: expect.any(Function) }, variety: 'very_varied', deadlineAt: expect.any(Number) });
    expect([...query.seed_genres]).toEqual(['ambient', 'chill', 'piano', 'downtempo', 'classical']); // 'lo-fi' is excluded by the mood
    expect([...query.playlist_queries]).toEqual([...QUERY.playlist_queries]);
    expect([...query.mood_keywords]).toEqual([...QUERY.mood_keywords]);
  });

  it('very_close narrows to one genre', async () => {
    const [[, query, opts]] = await run({ set: setFor('very_close') });
    expect([...query.seed_genres]).toEqual(['ambient']);
    expect(opts.variety).toBe('very_close');
  });

  it('middle sends the generation\'s own query object, untouched', async () => {
    const [[, query, opts]] = await run({ set: setFor('middle') });
    expect(query).toBe(QUERY);
    expect(opts.variety).toBe('middle');
  });

  // RA-313: the 50-id limit of the artist-genre lookup (one /artists request) sits here, where the ids are read: lead artists first, so
  // the pool keeps every track. Middle and a request_playlist read the ids exactly as they always did.
  describe('the artist ids a tag lookup reads (RA-313)', () => {
    const crowd = () => Array.from({ length: 40 }, (_, i) => ({ id: `r${i}`, artists: [{ id: `l${i}` }, { id: `m${i}` }, { id: `n${i}` }] })); // 120 ids
    const idsRead = async (opts) => {
      spotify.fetchVibeDiscovery.mockResolvedValue(crowd());
      spotify.getArtistsGenres.mockClear();
      await run(opts);
      return spotify.getArtistsGenres.mock.calls.at(-1)?.[1] ?? [];
    };

    it('a plan step reads at most 50 ids, every lead artist first, and the pool keeps all its tracks', async () => {
      const ids = await idsRead({ set: setFor('very_varied') });
      expect(ids).toHaveLength(50);
      for (let i = 0; i < 40; i++) expect(ids).toContain(`l${i}`);
    });

    it('middle and no set read every id, as before', async () => {
      expect(await idsRead({ set: setFor('middle') })).toHaveLength(120);
      expect(await idsRead(undefined)).toHaveLength(120);
    });
  });

  it('the tagging is given the same deadline as the pass: late tags never cost the songs (F-17)', async () => {
    spotify.getArtistsGenres.mockClear();
    const [[, , opts]] = await run({ set: setFor('middle') });
    expect(spotify.getArtistsGenres.mock.calls.at(-1)[2]).toEqual({ until: opts.deadlineAt });
  });

  it('request_playlist (no set) sends exactly what it sent before: the query, the limit, the signal, no step', async () => {
    const [[, query, opts]] = await run(undefined);
    expect(query).toBe(QUERY);
    expect(opts).toEqual({ limit: 60, signal: expect.any(AbortSignal), probe: { start: expect.any(Function), end: expect.any(Function) }, deadlineAt: expect.any(Number) });
    expect(Object.keys(opts)).not.toContain('variety');
  });

  it('the person\'s excluded and locked styles are read from the set\'s own plan: an excluded style is not sent, a locked one is the only addition', async () => {
    const [[, excl]] = await run({ set: setFor('very_varied', [], ['amb']) });
    expect([...excl.seed_genres]).not.toContain('ambient');
    const [[, lock]] = await run({ set: setFor('very_varied', ['folk', 'indie']) });
    const added = [...lock.seed_genres].filter((g) => !QUERY.seed_genres.includes(g));
    expect(added.length).toBeGreaterThan(0);
    for (const g of added) expect(['folk', 'indie']).toContain(g);
  });

});

// H3b — what a consent withdrawal does to a socket that is still open (consentController calls this
// for every live socket of the user, after the withdrawal row is written).
describe('withholdSocketBiometrics (H3b)', () => {
  const { withholdSocketBiometrics } = require('../app/sockets/biometricHandler');

  // DEC-208 / R-24: a granted reading leaves only the filter trace (no confirmed heart rate), live_mode
  // sets nothing, and the door holds no note; the slots below are set by hand so the clear is still proven.
  it('clears the Art.9 fields and the note slot, keeps taps/chip/mode/reqId/liveMode/playbackRate, and never creates state for an unknown socket', async () => {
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
    held.stableHR = 128;
    held.liveMode = true;
    held.lastTextPrompt = 'rainy walk';
    expect(held.filterState.acceptedCount).toBe(1); // the granted reading reached the handler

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

// ── Round 7 (RA-25 to RA-29): who is blamed for a missed budget, and what is recorded as served ──────────
describe('round 7 · the AI budget, the served record and the two discovery states', () => {
  const orch = require('../app/services/generation/orchestrator');
  const serveLedger = require('../app/services/ledger/serveLedger');
  const DEFAULT_GEN_V2 = orch.generateV2.getMockImplementation();
  const LATE_QUERY = Object.freeze({ seed_genres: ['pop'], mood_keywords: [], playlist_queries: ['calm'] });
  const llmAnswersAfter = (ms) => async ({ fetchTracks }) => {
    await new Promise((r) => setTimeout(r, ms));
    return { params: AI_PARAMS, tracks: await fetchTracks(AI_PARAMS, LATE_QUERY) };
  };
  afterEach(() => { jest.useRealTimers(); orch.generateV2.mockImplementation(DEFAULT_GEN_V2); spotify.artistGenresAvailable.mockReturnValue(true); });

  describe('with the stored library read as is', () => {
    readStoredLibraryAsIs();

    it('RA-25: a healthy Spotify reached late by a slow LLM does not pause discovery', async () => {
      jest.useFakeTimers();
      spotify.getArtistsGenres.mockResolvedValue({});
      spotify.fetchVibeDiscovery.mockImplementation(() => new Promise((r) => setTimeout(() => r(DISCOVERY_TRACKS), 2_000)));
      geminiEngine.buildEmotionPlaylist.mockImplementation(llmAnswersAfter(17_500));
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 51 }));
      await jest.advanceTimersByTimeAsync(19_000);
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalled();
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(3_000);
    });

    it('RA-206: healthy requests that add up to more than one call timeout are not one silent request: discovery stays on', async () => {
      jest.useFakeTimers();
      spotify.getArtistsGenres.mockResolvedValue({});
      // Three healthy 3 s requests after a 10 s LLM: the pass runs 10 s to 19 s, the 18 s budget ends in the third.
      spotify.fetchVibeDiscovery.mockImplementation(async (_t, _q, opts) => {
        for (let i = 0; i < 3; i += 1) { opts.probe.start(); await new Promise((r) => setTimeout(r, 3_000)); opts.probe.end(); }
        return DISCOVERY_TRACKS;
      });
      geminiEngine.buildEmotionPlaylist.mockImplementation(llmAnswersAfter(10_000));
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 61 }));
      await jest.advanceTimersByTimeAsync(19_000);
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalled();
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(3_000);
    });

    it('RA-25: a Spotify request that has been pending for 8 s or more when the budget ends does pause discovery', async () => {
      jest.useFakeTimers();
      spotify.fetchVibeDiscovery.mockImplementation(hangingRequest);
      geminiEngine.buildEmotionPlaylist.mockImplementation(llmAnswersAfter(9_000));
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 56 }));
      await jest.advanceTimersByTimeAsync(19_000);
      expect(spotify.markDiscoveryUnavailable).toHaveBeenCalledTimes(1);
      expect(spotify.markDiscoveryUnavailable.mock.calls[0][0]).toBeGreaterThanOrEqual(60_000);
    });

    // RA-301 (BE-778): a silent Spotify does not leave one request pending at the budget: each request ends by its OWN
    // 8 s timeout and the adapter moves to the next, so the pending one is always young. A request that lasted the whole
    // call timeout marks the run, and the budget's catch pauses on that mark; a faster end clears it.
    it('RA-301: requests that each end by their own 8 s timeout pause discovery when the budget ends', async () => {
      jest.useFakeTimers();
      spotify.fetchVibeDiscovery.mockImplementation(async (_t, _q, opts) => {
        for (let i = 0; i < 4 && !opts.signal.aborted; i += 1) {
          opts.probe.start();
          await new Promise((r) => setTimeout(r, 8_000)); // axios ECONNABORTED, swallowed by the adapter
          opts.probe.end();
        }
        return [];
      });
      geminiEngine.buildEmotionPlaylist.mockImplementation(llmAnswersAfter(1_000));
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 301 }));
      await jest.advanceTimersByTimeAsync(19_000);
      expect(spotify.markDiscoveryUnavailable).toHaveBeenCalledTimes(1);
      expect(spotify.markDiscoveryUnavailable.mock.calls[0][0]).toBeGreaterThanOrEqual(60_000);
      await jest.advanceTimersByTimeAsync(20_000);
    });

    it('RA-301: one timed-out request followed by healthy ones is not a silent Spotify: a faster end clears the mark', async () => {
      jest.useFakeTimers();
      spotify.fetchVibeDiscovery.mockImplementation(async (_t, _q, opts) => {
        opts.probe.start(); await new Promise((r) => setTimeout(r, 8_000)); opts.probe.end(); // timed out
        while (!opts.signal.aborted) { opts.probe.start(); await new Promise((r) => setTimeout(r, 1_000)); opts.probe.end(); } // then healthy
        return [];
      });
      geminiEngine.buildEmotionPlaylist.mockImplementation(llmAnswersAfter(1_000));
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 302 }));
      await jest.advanceTimersByTimeAsync(19_000);
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(20_000);
    });

    // RA-321: the mark means "the request in flight lasted the whole call timeout". When the pass has ENDED it means nothing, so a
    // later budget miss caused by the AI must not read it and pause discovery for everyone.
    it('RA-321: a last request that timed out, then a pass that ends, then a slow AI answer: discovery stays on', async () => {
      jest.useFakeTimers();
      spotify.getArtistsGenres.mockResolvedValue({});
      spotify.fetchVibeDiscovery.mockImplementation(async (_t, _q, opts) => {
        opts.probe.start(); await new Promise((r) => setTimeout(r, 8_000)); opts.probe.end(); // the pass's last request timed out
        return DISCOVERY_TRACKS;                                                              // and the pass ended with what it had
      });
      geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
        const tracks = await fetchTracks(AI_PARAMS, LATE_QUERY);
        await new Promise((r) => setTimeout(r, 20_000)); // the AI is what misses the 18 s budget
        return { params: AI_PARAMS, tracks };
      });
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 321 }));
      await jest.advanceTimersByTimeAsync(19_000);
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalled();
      expect(spotify.markDiscoveryUnavailable).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(20_000);
    });

    it('RA-301 against the real adapter: requests that end by the real 8 s axios timeout pause discovery', async () => {
      jest.useFakeTimers();
      const axios = require('axios');
      const realSpotify = jest.requireActual('../app/services/spotify');
      // a Spotify that takes every request and never answers: axios rejects each at the request's own `timeout`
      const get = jest.spyOn(axios, 'get').mockImplementation((_url, cfg = {}) => new Promise((_res, rej) => {
        setTimeout(() => rej(Object.assign(new Error(`timeout of ${cfg.timeout}ms exceeded`), { code: 'ECONNABORTED' })), cfg.timeout);
      }));
      try {
        spotify.fetchVibeDiscovery.mockImplementation(realSpotify.fetchVibeDiscovery);
        geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => {
          await new Promise((r) => setTimeout(r, 1_000));
          return { params: AI_PARAMS, tracks: await fetchTracks(AI_PARAMS, { seed_genres: ['pop'], mood_keywords: [], playlist_queries: ['a', 'b', 'c', 'd'] }) };
        });
        generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 303 }));
        await jest.advanceTimersByTimeAsync(19_000);
        expect(get).toHaveBeenCalled();
        expect(get.mock.calls.every(([, cfg]) => cfg.timeout === 8_000)).toBe(true);
        expect(spotify.markDiscoveryUnavailable).toHaveBeenCalledTimes(1);
        await jest.advanceTimersByTimeAsync(20_000);
      } finally { get.mockRestore(); }
    });

    // BE-669: a run that missed the model's budget goes on to ONE mood-only search at the cut (a request of the same, still-wanted run, inside
    // the wall clock). Before it, this pin said "no request at all", which caught the model's late answer sending its own search after the
    // cut. It still catches that (the count would be 2, and the one call would carry the model's query), and now also pins the one legitimate
    // search: by the mood's own words, made at the cut and not later.
    it('RA-26: a run that missed its budget sends exactly one discovery, the mood\'s own, and none from the model\'s late answer', async () => {
      const { buildMoodParams } = require('../app/services/moodDescriptors');
      const taps = [{ x: 0.5, y: 0.5 }];
      jest.useFakeTimers();
      spotify.fetchVibeDiscovery.mockClear();
      spotify.fetchVibeDiscovery.mockResolvedValue(DISCOVERY_TRACKS);
      geminiEngine.buildEmotionPlaylist.mockImplementation(llmAnswersAfter(20_000));
      generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: taps, lastReqId: 52 }));
      await jest.advanceTimersByTimeAsync(19_000);     // the cut at 18 s: the mood-only search
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(4_000);      // the model's late answer at 20 s asks its port, which sends nothing
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
      expect(spotify.fetchVibeDiscovery.mock.calls[0][1]).not.toEqual(LATE_QUERY);
      expect(spotify.fetchVibeDiscovery.mock.calls[0][1].playlist_queries).toEqual(buildMoodParams(taps, {}).playlist_queries);
      await jest.advanceTimersByTimeAsync(20_000);     // and nothing later, past the wall clock either
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalledTimes(1);
    });

    // BE-669: the answer the run already gave is final: a model that answers late after the person got a set sends nothing, and a superseded
    // run sends nothing from its mood-only build either.
    it('RA-26 (BE-669): a run superseded before the cut sends no mood-only search', async () => {
      jest.useFakeTimers();
      spotify.fetchVibeDiscovery.mockClear();
      spotify.fetchVibeDiscovery.mockResolvedValue(DISCOVERY_TRACKS);
      geminiEngine.buildEmotionPlaylist.mockImplementation(llmAnswersAfter(20_000));
      const state = makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 54 });
      generateAndEmitPlaylist(makeSocket(), 'emotion', state);
      await jest.advanceTimersByTimeAsync(5_000);
      state.genSeq += 1; // a newer generation claimed the socket
      await jest.advanceTimersByTimeAsync(20_000);
      expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
    });

    it('RA-28: a run the wall clock abandoned records nothing as served', async () => {
      jest.useFakeTimers();
      serveLedger.recordServes.mockClear();
      PlaylistSession.create.mockClear();
      geminiEngine.buildEmotionPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY_TRACKS });
      orch.generateV2.mockImplementationOnce(() => new Promise((r) => setTimeout(() => r({
        familiar: [], discovery: DISCOVERY_TRACKS, merged: DISCOVERY_TRACKS, telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
      }), 31_000)));
      const socket = makeSocket();
      generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 53 }));
      await jest.advanceTimersByTimeAsync(32_000);
      expect(socket.emit).toHaveBeenCalledWith('playlist_error', expect.objectContaining({ reason: 'TIMEOUT' }));
      expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
      expect(serveLedger.recordServes).not.toHaveBeenCalled();
      expect(PlaylistSession.create).not.toHaveBeenCalled();
    });

    it('RA-28: an abandoned deterministic fallback records nothing as served either', async () => {
      jest.useFakeTimers();
      serveLedger.recordServes.mockClear();
      PlaylistSession.create.mockClear();
      geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('Groq 500')); // → deterministic fallback
      spotify.fetchVibeDiscovery.mockResolvedValue([]); // BE-669: Spotify gives nothing, so the library ladder runs as before
      const good = { id: '7ouMYWpwJ422jRcDASZB7P', uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7P', provider: 'spotify', name: 'G', artist: 'A', canonicalKey: 'at:a|g' };
      orch.generateV2.mockImplementationOnce(() => new Promise((r) => setTimeout(() => r({
        familiar: [good], discovery: [], merged: [good], telemetry: { stageMs: {} }, targets: { bpmCenter: 120 },
      }), 31_000)));
      const socket = makeSocket();
      generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 57 }));
      await jest.advanceTimersByTimeAsync(33_000);
      expect(socket.emit).not.toHaveBeenCalledWith('playlist_ready', expect.anything());
      expect(serveLedger.recordServes).not.toHaveBeenCalled();
      expect(PlaylistSession.create).not.toHaveBeenCalled();
    });

    it('RA-29: a /artists 403 with a taste to filter by still skips discovery; the pause still does with no taste', async () => {
      spotify.artistGenresAvailable.mockReturnValue(false);
      spotify.artistTagsAvailable.mockReturnValue(false);
      spotify.fetchVibeDiscovery.mockClear();
      geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => ({ params: AI_PARAMS, tracks: await fetchTracks(AI_PARAMS, LATE_QUERY) }));
      await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 58 }));
      expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
      spotify.artistTagsAvailable.mockReturnValue(true);
      spotify.discoveryPaused.mockReturnValue(true);
      await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 59 }));
      expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
      spotify.discoveryPaused.mockReturnValue(false);
    });
  });

  it('RA-27: the no-playback path records only the tracks it sent', async () => {
    const { vectorDiscoveryFetch } = require('../app/services/discovery/discoveryFetch');
    User.findById.mockResolvedValue(YOUTUBE_USER);
    youtube.getValidToken.mockResolvedValue('youtube-token');
    vectorDiscoveryFetch.mockResolvedValue([]);
    const good = { id: 'lib-yt-1', uri: 'youtube:libyt1', name: 'Familiar YT', artist: 'A', provider: 'youtube_music', canonicalKey: 'at:a|good' };
    const bad  = { id: 'yt-vid-1', provider: 'youtube_music', name: 'No uri', artist: 'B', canonicalKey: 'at:b|bad' };
    orch.generateV2.mockResolvedValueOnce({ familiar: [good, bad], discovery: [], merged: [good, bad], telemetry: { stageMs: {} }, targets: null });
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.1, y: 0.2 }], lastReqId: 54 }));
    const ready = socket.emit.mock.calls.find(([e]) => e === 'playlist_ready');
    expect(ready[1].tracks.map((t) => t.id)).toEqual([good.id]);
    const session = PlaylistSession.create.mock.calls.at(-1)[0];
    expect(session.trackIds).toEqual([good.id]);
    expect(serveLedger.recordServes.mock.calls.at(-1)[0].entries.map((e) => e.canonicalKey)).toEqual(['at:a|good']);
  });

  it('RA-29: missing artist genres do not switch discovery off for a listener with no taste to filter by', async () => {
    spotify.artistGenresAvailable.mockReturnValue(false); // the combined gate: a /artists 403
    spotify.artistTagsAvailable.mockReturnValue(false);
    spotify.fetchVibeDiscovery.mockClear();
    spotify.fetchVibeDiscovery.mockResolvedValue(DISCOVERY_TRACKS);
    geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => ({
      params: AI_PARAMS,
      tracks: await fetchTracks(AI_PARAMS, Object.freeze({ seed_genres: ['pop'], mood_keywords: [], playlist_queries: [] })),
    }));
    try {
      await generateAndEmitPlaylist(makeSocket(), 'emotion', makeState({ lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastReqId: 55 }));
      expect(spotify.fetchVibeDiscovery).toHaveBeenCalled();
    } finally {
      spotify.artistTagsAvailable.mockReturnValue(true);
    }
  });
});
