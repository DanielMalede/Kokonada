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
  id: `splib${i}ZZZZZZZZZZZZZZZZ`, provider: 'spotify', uri: `spotify:track:splib${i}ZZZZZZZZZZZZZZZZ`, name: `Stored Song ${i}`,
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
  { id: 'disc1ZZZZZZZZZZZZZZZZZ', name: 'Discovery One', artist: 'New Artist 1', uri: 'spotify:track:disc1ZZZZZZZZZZZZZZZZZ', isDiscovery: true },
  { id: 'disc2ZZZZZZZZZZZZZZZZZ', name: 'Discovery Two', artist: 'New Artist 2', uri: 'spotify:track:disc2ZZZZZZZZZZZZZZZZZ', isDiscovery: true },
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
  // BE-669 (RA-18): a model failure on a mood build no longer ends in the empty library: Spotify is searched with the mood's own parameters
  // and the set is the ordinary path's (selection, ledger, receipts). The old pin below ("a fallback tier on a Spotify sink delivers an error")
  // holds only where there is no mood to build from (taps that name no point) or Spotify gives nothing.
  // The heart trigger keeps today's path (BE-231 RA-1: the heart-rate branch sends Spotify no discovery request, so there is no mood-only
  // search to make): the deterministic ladder, which on a Spotify sink with only YouTube rows delivers an honest error, never silence.
  // Why the BE-314 block below could not see a set on the emotion trigger: the YouTube rows that block lets through ON PURPOSE (so the library
  // paths run at all) give the view a genre taste ('indie'), which production's YouTube-free view never has, and the mood-only build's candidates
  // pass the taste filter (personalizeWhitelist) only when Spotify tagged them: the fixture's untagged ones were all dropped, the build had
  // nothing, and the ladder ran, ending in the error. The search's candidates here carry artist ids and Spotify's tags, as the real ones do.
  {
    name: 'the model fails and a mood is tapped: the set comes from Spotify by the mood\'s own parameters',
    setup: () => {
      geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('LLM timeout'));
      spotify.fetchVibeDiscovery.mockResolvedValue(LLM_DISCOVERY.map((t, i) => ({ ...t, artists: [{ id: `dart${i}`, name: t.artist }] })));
      spotify.getArtistsGenres.mockResolvedValue({ dart0: ['indie'], dart1: ['ambient'] });
    },
    run: async (socket, trigger) => generateAndEmitPlaylist(socket, trigger, makeState({ lastEmotionTaps: trigger === 'emotion' ? [{ x: 0.35, y: 0.25 }] : [] })),
    expectReady: (trigger) => trigger === 'emotion',
    expectReadyWithYoutubeRows: (trigger) => trigger === 'emotion',
  },
  ...[0, 1, 2].map((tier) => ({
    name: `the deterministic fallback, tier ${tier} (no mood to build from)`,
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
        const wantReady = typeof path.expectReady === 'function' ? path.expectReady(trigger) : path.expectReady;
        if (wantReady) expect(payloads.length).toBeGreaterThan(0);
        else expect(payloads).toEqual([]);
        if (!wantReady) expect(errors(socket).length).toBeGreaterThan(0);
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
      if (path.tier !== undefined) {
        // The view keeps no Spotify rows, so on a fallback path (tier 2, the pure top-affinity builder
        // with no pool cache, and tiers 0 and 1, whose selection runs ran on the view above) only the
        // stored YouTube rows remain. A Spotify sink delivers only spotify:track: URIs (RA-11), so it
        // honestly delivers nothing instead of a youtube: URI the Spotify player cannot play.
        expect(ready(socket)).toEqual([]);
        expect(errors(socket).length).toBeGreaterThan(0);
      } else {
        // RA-322: a path says itself when a trigger is owed no set here (the heart trigger of the mood-only build keeps the ladder, whose answer on
        // a Spotify sink with YouTube rows alone is the honest error). Even then the person is never left in silence: a set or an error.
        const owed = path.expectReadyWithYoutubeRows ? path.expectReadyWithYoutubeRows(trigger) : true;
        if (owed) expect(ready(socket).length).toBeGreaterThan(0);
        else expect(ready(socket).length + errors(socket).length).toBeGreaterThan(0);
      }
      expectNoFavoritesOrFamiliar(ready(socket));
    });
  }

  // RA-322: the mood-only build owes the emotion trigger a set, and when Spotify's candidates fail the taste filter (untagged, with a genre taste in
  // the view) it is the ladder's honest answer, never silence.
  it('the mood-only build with candidates the taste filter drops ends in an answer, not in silence (emotion)', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(new Error('LLM timeout'));
    spotify.fetchVibeDiscovery.mockResolvedValue(LLM_DISCOVERY); // no artist ids, no tags: all of them fail personalizeWhitelist
    jest.spyOn(orchestrator, 'generateV2').mockImplementation(REAL_GENERATE_V2);
    const socket = makeSocket();
    await generateAndEmitPlaylist(socket, 'emotion', makeState({ lastEmotionTaps: [{ x: 0.35, y: 0.25 }] }));
    expect(ready(socket).length + errors(socket).length).toBeGreaterThan(0);
    for (const profile of orchestrator.generateV2.mock.calls.map(([args]) => args.musicProfile)) expect(isSpotifyTasteFree(profile)).toBe(true);
  });
});
