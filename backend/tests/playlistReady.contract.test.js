'use strict';

// RA-160 / DEC-202 FK-B2-2 / DEC-194 items 137 and 143 (OPS-587, PR #322 AR322-1 = CA322-2): from
// this PR on, no `playlist_ready` payload carries the favorites basis or the familiar kind, for
// anyone. On the wire those are the receipt's 'From your favorites' detail and its
// 'Familiar favorite' label (the client keys `receipt.basis.favorites` and `receipt.kind.familiar`
// off them). A Spotify-linked user's stored library is Spotify Content (Spotify Developer Policy
// §III.13), and "your favorites" / "familiar" is a claim derived from it.
//
// The REAL handler, the REAL generation view, the REAL selection core (orchestrator.generateV2 →
// pool → band → score → MMR), the REAL deterministic fallback ladder and the REAL receipt builder
// run. Only the leaf I/O is faked: the models answer from fixtures, Redis is absent, the ledger and
// the feature store are empty, the LLM returns a fixed set.
//
// Every ready path runs twice:
//   - as production reads it: the stored Spotify library goes through withoutSpotifyTaste;
//   - with that stored library handed to the path as it is (both views a pass-through), the
//     worst case: even when library rows reach a ready payload, no receipt claims them as the
//     listener's favorites or as familiar.

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn(), connectRedis: jest.fn() }));
// BE-377: `exists` answers the filter against the fixture user `findById` returns (its current default
// implementation, read without recording a call or taking a queued once-value), so the handler's fresh
// link and mark reads (stillLinkedToSpotify, spotifyMarkedNow) are exercised, never bypassed: a marked or
// unlinked fixture answers null. `__fixtureExists` lets a test put it back after overriding it.
jest.mock('../app/models/User', () => {
  const at = (doc, p) => p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), doc);
  const holds = (v, cond) => {
    if (cond === null) return v == null;
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('$ne' in cond) return cond.$ne === null ? v != null : v !== cond.$ne;
      if ('$type' in cond) return cond.$type === 'string' && typeof v === 'string';
      if ('$exists' in cond) return (v !== undefined) === cond.$exists;
    }
    return v === cond;
  };
  const User = { findById: jest.fn() };
  User.__fixtureExists = async (filter = {}) => {
    const impl = User.findById.getMockImplementation();
    const user = impl ? await impl(filter._id) : null;
    if (!user) return null;
    const ok = Object.entries(filter).every(([p, cond]) => (p === '_id'
      ? user._id == null || String(user._id) === String(cond)
      : holds(at(user, p), cond)));
    return ok ? { _id: user._id ?? filter._id } : null;
  };
  User.exists = jest.fn(User.__fixtureExists);
  return User;
});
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
  artistGenresAvailable:    jest.fn(() => true),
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
  getConsentStatus:       jest.fn().mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false }),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));
// The generation views stay REAL; the "as stored" runs below switch them to a pass-through.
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
const sleepHistoryRepo = require('../app/repositories/sleepHistoryRepo');
const liveStateAdapter = require('../app/agents/runtime/physiology/liveStateAdapter');
const orchestrator     = require('../app/services/generation/orchestrator');
const musicProfileView = require('../app/services/musicProfileView');
const musicProfileService = require('../app/services/musicProfileService');
const { generateAndEmitPlaylist, _resetDebounceState, _settleDiscoveryRefreshes } = require('../app/sockets/biometricHandler');

const REAL_VIEW = jest.requireActual('../app/services/musicProfileView').withoutSpotifyTaste;
const REAL_WITHOUT_YOUTUBE = jest.requireActual('../app/services/musicProfileService').withoutYoutube;
const REAL_GENERATE_V2 = jest.requireActual('../app/services/generation/orchestrator').generateV2;

// ── Fixtures: a Spotify-linked listener whose profile was stored by a build that read Spotify ──

const spRow = (i) => ({
  id: `splib${i}`, provider: 'spotify', uri: `spotify:track:splib${i}`, name: `Stored Song ${i}`,
  canonicalKey: `at:stored artist ${i}|stored song ${i}`, artist: `Stored Artist ${i}`, artistIds: [`spart${i}`],
  genres: [i % 2 ? 'indie' : 'ambient'], affinity: 10 - i, tempo: null, energy: null, valence: null,
});

// The no-playback path selects on the listener's own provider (YouTube), so its stored library
// also holds the YouTube rows the same build stored next to the Spotify ones.
const ytRow = (i) => ({
  id: `ytlib${i}`, provider: 'youtube_music', uri: `youtube:ytlib${i}`, name: `Stored Video ${i}`,
  canonicalKey: `at:stored channel ${i}|stored video ${i}`, artist: `Stored Channel ${i}`, artistIds: [],
  genres: ['indie'], affinity: 5, tempo: null, energy: null, valence: null,
});

function storedSpotifyProfile() {
  return {
    userId: 'user-123',
    lastAnalyzed: new Date('2026-11-01T00:00:00Z'),
    topGenres: ['indie', 'ambient'], topArtists: ['Stored Artist 1'], genreSet: ['indie', 'ambient'],
    knownArtistIds: ['spart1', 'spart2'],
    library: Array.from({ length: 8 }, (_, i) => spRow(i)),
  };
}

const SPOTIFY_LINKED = {
  _id: 'user-123',
  spotifyToken: { blob: 'encrypted-spotify' }, youtubeMusicToken: null,
  getToken: jest.fn(), save: jest.fn().mockResolvedValue(true),
};
// The no-playback path: the same stored Spotify library, Spotify no longer connected (YouTube only).
const NO_PLAYBACK = { ...SPOTIFY_LINKED, spotifyToken: null, youtubeMusicToken: { blob: 'encrypted-youtube' } };

const AI_PARAMS = { target_bpm: 118, target_energy: 0.6, target_valence: 0.5, target_acousticness: 0.2, seed_genres: [], seed_artists: [] };
const LLM_DISCOVERY = [
  { id: 'disc1', name: 'Discovery One', artist: 'New Artist 1', uri: 'spotify:track:disc1', isDiscovery: true },
  { id: 'disc2', name: 'Discovery Two', artist: 'New Artist 2', uri: 'spotify:track:disc2', isDiscovery: true },
];

function profileQuery(value) {
  const q = Promise.resolve(value);
  q.lean = () => Promise.resolve(value);
  return q;
}

function makeSocket() {
  return { id: `socket-${Math.random()}`, data: { user: { _id: 'user-123' } }, emit: jest.fn(), on: jest.fn() };
}

function makeState(overrides = {}) {
  return {
    stableHR: 80, pendingHR: null, latestActivity: 'running', timer: null,
    consecutiveSkips: 0, lastEmotionTaps: [], lastTextPrompt: '', ...overrides,
  };
}

const ready  = (socket) => socket.emit.mock.calls.filter(([e]) => e === 'playlist_ready').map(([, p]) => p);
const errors = (socket) => socket.emit.mock.calls.filter(([e]) => e === 'playlist_error').map(([, p]) => p);

// The contract: no receipt in any ready payload carries the favorites basis or the familiar kind.
function expectNoFavoritesOrFamiliar(payloads) {
  for (const p of payloads) {
    const wire = JSON.stringify(p);
    expect(wire).not.toMatch(/Familiar favorite/);
    expect(wire).not.toMatch(/From your favorites/);
    for (const t of p.tracks ?? []) {
      const r = t.receipt ?? {};
      expect(r.label).not.toBe('Familiar favorite');
      expect(r.detail ?? '').not.toMatch(/favorites/i);
      expect(r.basis).not.toBe('favorites');
      expect(r.kind).not.toBe('familiar');
      expect(r.basis?.favorites).toBeUndefined();
      expect(r.kind?.familiar).toBeUndefined();
    }
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const m of ['log', 'warn', 'info']) jest.spyOn(console, m).mockImplementation(() => {});
  User.findById.mockResolvedValue(SPOTIFY_LINKED);
  MusicProfile.findOne.mockReturnValue(profileQuery(storedSpotifyProfile()));
  spotify.getValidToken.mockResolvedValue('spotify-access-token');
  spotify.getRecommendations.mockResolvedValue(LLM_DISCOVERY);
  spotify.fetchVibeDiscovery.mockResolvedValue(LLM_DISCOVERY);
  spotify.getArtistsGenres.mockResolvedValue({});
  geminiEngine.adjustBiometricPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: LLM_DISCOVERY });
  geminiEngine.buildEmotionPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: LLM_DISCOVERY });
  geminiEngine.critiqueTrackVibe.mockImplementation(async ({ tracks }) => tracks);
  baselines.peekBaselines.mockResolvedValue(null);
  sleepHistoryRepo.readNightHistory.mockResolvedValue([]);
  BiometricLog.find.mockReturnValue({ sort: () => ({ limit: () => Promise.resolve([]) }) });
  const chain = { sort: () => chain, limit: () => chain, select: () => chain, lean: () => Promise.resolve([]) };
  PlaylistSession.find.mockReturnValue(chain);
  PlaylistSession.countDocuments.mockResolvedValue(0);
  liveStateAdapter.onlineUpdate.mockResolvedValue({ ok: false, transitioned: false, from: null, to: null, band: null, regimeChanged: false });
  musicProfileView.withoutSpotifyTaste.mockImplementation(REAL_VIEW);
  musicProfileService.withoutYoutube.mockImplementation(REAL_WITHOUT_YOUTUBE);
});

afterEach(async () => {
  await _settleDiscoveryRefreshes();
  _resetDebounceState();
  jest.restoreAllMocks();
});

// The fallback tiers: the LLM fails (G-1), so the deterministic ladder runs. Tier N is reached by
// failing the ladder's selection runs before it; the run that delivers is the REAL generateV2.
function failSelectionRuns(n) {
  let calls = 0;
  jest.spyOn(orchestrator, 'generateV2').mockImplementation(async (args) => {
    calls += 1;
    if (calls <= n) throw new Error('selection failed (test)');
    return REAL_GENERATE_V2(args);
  });
}

const PATHS = [
  {
    name: 'the main path (LLM + selection)',
    run: async (socket, trigger) => generateAndEmitPlaylist(socket, trigger, makeState({ lastEmotionTaps: trigger === 'emotion' ? ['calm'] : [] })),
    expectReady: true,
  },
  {
    name: 'the no-playback familiar-only path',
    setup: () => {
      User.findById.mockResolvedValue(NO_PLAYBACK);
      const profile = storedSpotifyProfile();
      profile.library.push(...Array.from({ length: 4 }, (_, i) => ytRow(i)));
      MusicProfile.findOne.mockReturnValue(profileQuery(profile));
    },
    run: async (socket, trigger) => generateAndEmitPlaylist(socket, trigger, makeState({ lastEmotionTaps: trigger === 'emotion' ? ['calm'] : [] })),
    expectReady: false,
  },
  ...[0, 1, 2].map((tier) => ({
    name: `the deterministic fallback, tier ${tier}`,
    tier,
    setup: () => {
      geminiEngine.adjustBiometricPlaylist.mockRejectedValue(new Error('LLM timeout'));
      geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('LLM timeout'));
      failSelectionRuns(tier);
    },
    run: async (socket, trigger) => generateAndEmitPlaylist(socket, trigger, makeState({ lastEmotionTaps: trigger === 'emotion' ? ['calm'] : [] })),
    expectReady: false,
  })),
];

describe('playlist_ready carries neither the favorites basis nor the familiar kind (FK-B2-2, OPS-587)', () => {
  describe('as production reads the stored Spotify library (withoutSpotifyTaste)', () => {
    for (const path of PATHS) {
      it.each(['biometric', 'emotion'])(`${path.name} (%s)`, async (trigger) => {
        path.setup?.();
        const socket = makeSocket();
        await path.run(socket, trigger);
        const payloads = ready(socket);
        // The view leaves no library row, so a library-only path has nothing to serve.
        if (path.expectReady) expect(payloads.length).toBeGreaterThan(0);
        else expect(payloads).toEqual([]);
        if (!path.expectReady) expect(errors(socket).length).toBeGreaterThan(0);
        expectNoFavoritesOrFamiliar(payloads);
        for (const p of payloads) for (const t of p.tracks) expect(t.uri).not.toMatch(/splib|ytlib/);
      });
    }
  });

  describe('with the stored library handed to the path as it is (the worst case)', () => {
    beforeEach(() => {
      musicProfileView.withoutSpotifyTaste.mockImplementation((p) => p);
      musicProfileService.withoutYoutube.mockImplementation((p) => p);
    });

    for (const path of PATHS) {
      it.each(['biometric', 'emotion'])(`${path.name} (%s)`, async (trigger) => {
        path.setup?.();
        const socket = makeSocket();
        await path.run(socket, trigger);
        const payloads = ready(socket);
        // Library rows do reach the payload here, so the receipt itself is what is pinned.
        expect(payloads.length).toBeGreaterThan(0);
        expect(payloads.some((p) => p.tracks.some((t) => /splib|ytlib/.test(t.uri)))).toBe(true);
        if (path.tier !== undefined) {
          expect(payloads[0].fallback).toBe(true);
          expect(payloads[0].fallbackTier).toBe(path.tier);
        }
        expectNoFavoritesOrFamiliar(payloads);
      });
    }
  });
});

// BE-314 (RA-7, PR #322): the candidate-pool cache labels a partition Spotify-free only when it is
// handed the very object musicProfileView returned (isSpotifyTasteFree, a WeakSet). Every selection
// run on every ready path, the deterministic ladder's included, must receive that object; a copy on
// the path would be labelled raw. The YouTube view is a pass-through here so the Spotify-taste-free
// view keeps rows (the stored YouTube ones) and the library-only paths run their selection at all.
describe('every selection run receives the Spotify-taste-free view itself (BE-314)', () => {
  const { isSpotifyTasteFree } = jest.requireActual('../app/services/musicProfileView');
  const withYoutubeRows = () => {
    const profile = storedSpotifyProfile();
    profile.library.push(...Array.from({ length: 4 }, (_, i) => ytRow(i)));
    return profile;
  };

  beforeEach(() => {
    musicProfileService.withoutYoutube.mockImplementation((p) => p);
    MusicProfile.findOne.mockReturnValue(profileQuery(withYoutubeRows()));
  });

  for (const path of PATHS) {
    it.each(['biometric', 'emotion'])(`${path.name} (%s)`, async (trigger) => {
      path.setup?.();
      if (path.tier === undefined) jest.spyOn(orchestrator, 'generateV2').mockImplementation(REAL_GENERATE_V2);
      if (path.name.startsWith('the no-playback')) MusicProfile.findOne.mockReturnValue(profileQuery(withYoutubeRows()));
      const socket = makeSocket();
      await path.run(socket, trigger);
      const runs = orchestrator.generateV2.mock.calls.map(([args]) => args.musicProfile);
      // The LLM fails before any main selection run on a fallback path, so tier N sees N runs (tier 0: one).
      expect(runs.length).toBeGreaterThanOrEqual(Math.max(1, path.tier ?? 1));
      for (const profile of runs) expect(isSpotifyTasteFree(profile)).toBe(true);
      if (path.tier === 2) {
        // Tier 2 is the pure top-affinity builder (no selection run, no pool cache). For a Spotify
        // sink it keeps only Spotify rows, and the view keeps none, so it honestly delivers nothing.
        expect(ready(socket)).toEqual([]);
        expect(errors(socket).length).toBeGreaterThan(0);
      } else {
        expect(ready(socket).length).toBeGreaterThan(0);
        if (path.tier !== undefined) expect(ready(socket)[0].fallbackTier).toBe(path.tier);
      }
      expectNoFavoritesOrFamiliar(ready(socket));
    });
  }
});
