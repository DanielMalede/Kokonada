'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R5 and R10, the generation path.
//
//   R5   a generation for an account marked as a suspected revocation forces ONE token refresh before
//        anything else reads Spotify-derived data: if Spotify still refuses, the run answers the existing
//        closed reason TOKEN_REFRESH_FAILED and serves nothing (no YouTube fallback either: the account is
//        not silently switched); if Spotify accepts, the mark is cleared and the run goes on as before.
//   R10  a mark that lands DURING a Spotify run (the daily re-check, or another refresh) is read again,
//        fresh from the database, before playlist_ready and its side effects (the session row, the serve
//        ledger, the Live buffer): the run answers TOKEN_REFRESH_FAILED and records nothing. Fails closed.
//        The gate is the mark only: a mid-run disconnect still serves (RA-2, discoveryHealthEgress.test.js).
//
// Real MongoDB for the User and the real token door (spotify.getValidToken); the real handler, view and
// selection core. Faked: Spotify's endpoints (axios), the LLM, and the leaf stores as elsewhere.

const DB_NAME = 'spotify_marked_generation_it';
process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';

jest.mock('axios');
jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn(), connectRedis: jest.fn() }));
jest.mock('../app/models/MusicProfile', () => ({ findOne: jest.fn() }));
jest.mock('../app/models/BiometricLog', () => ({ find: jest.fn() }));
jest.mock('../app/models/PlaylistSession', () => ({
  create:         jest.fn().mockResolvedValue({}),
  find:           jest.fn(),
  countDocuments: jest.fn().mockResolvedValue(0),
}));
jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn().mockResolvedValue(null) }));
jest.mock('../app/utils/biometricAudit', () => ({ logBiometricAccess: jest.fn(), auditedDecrypt: jest.fn() }));
// The REAL token door (getValidToken / withFreshToken / refreshStoredToken, BE-377 R3) runs against the
// real User on MongoDB; only the discovery calls, which reach Spotify's Web API, are spies.
jest.mock('../app/services/spotify', () => ({
  ...jest.requireActual('../app/services/spotify'),
  getRecommendations:       jest.fn(),
  fetchVibeDiscovery:       jest.fn(),
  getArtistsGenres:         jest.fn(),
  artistGenresAvailable:    jest.fn(() => true),
  markDiscoveryUnavailable: jest.fn(),
}));
jest.mock('../app/services/spotifySessionPlaylist', () => ({
  writeSessionPlaylist: jest.fn(async () => ({ contextUri: 'spotify:playlist:ctx' })),
}));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn(async () => 'yt-token'), searchRecommendations: jest.fn() }));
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
jest.mock('../app/services/musicProfileView', () => {
  const real = jest.requireActual('../app/services/musicProfileView');
  return { ...real, withoutSpotifyTaste: jest.fn((p) => p) };
});
jest.mock('../app/services/musicProfileService', () => {
  const real = jest.requireActual('../app/services/musicProfileService');
  return { ...real, withoutYoutube: jest.fn((p) => p) };
});

const axios            = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose         = require('mongoose');
const User             = require('../app/models/User');
const MusicProfile     = require('../app/models/MusicProfile');
const BiometricLog     = require('../app/models/BiometricLog');
const PlaylistSession  = require('../app/models/PlaylistSession');
const spotify          = require('../app/services/spotify');
const geminiEngine     = require('../app/services/geminiEngine');
const baselines        = require('../app/services/biosonic/baselines');
const sleepHistoryRepo = require('../app/repositories/sleepHistoryRepo');
const shadowBufferRepo = require('../app/repositories/shadowBufferRepo');
const serveLedger      = require('../app/services/ledger/serveLedger');
const liveStateAdapter = require('../app/agents/runtime/physiology/liveStateAdapter');
const consent          = require('../app/services/privacy/consent');

jest.setTimeout(120000);

const MARKED_AT = new Date('2026-12-08T10:00:00Z');
const libRow = (i) => ({
  id: `lib${i}`, provider: 'youtube_music', uri: `youtube:lib${i}`, name: `Library Song ${i}`,
  canonicalKey: `at:library artist ${i}|library song ${i}`, artist: `Library Artist ${i}`, artistIds: [],
  genres: ['indie'], affinity: 10 - i, tempo: null, energy: null, valence: null,
});
const profile = () => ({
  lastAnalyzed: new Date('2026-11-01T00:00:00Z'),
  topGenres: ['indie', 'rock'], topArtists: [], genreSet: ['indie', 'rock'], knownArtistIds: [],
  library: Array.from({ length: 8 }, (_, i) => libRow(i)),
});
const AI_PARAMS = { target_bpm: 118, target_energy: 0.6, target_valence: 0.5, target_acousticness: 0.2, seed_genres: [], seed_artists: [] };
const DISCOVERY = [
  { id: 'disc1', name: 'Discovery One', artist: 'New Artist 1', uri: 'spotify:track:disc1', isDiscovery: true },
  { id: 'disc2', name: 'Discovery Two', artist: 'New Artist 2', uri: 'spotify:track:disc2', isDiscovery: true },
];
const TAP_A = { x: 0.5, y: 0.4 };

function profileQuery(value) {
  const q = Promise.resolve(value);
  q.lean = () => Promise.resolve(value);
  return q;
}
function makeSocket(userId) {
  const handlers = {};
  return {
    id: `socket-${Math.random()}`,
    // A handshake snapshot, as the auth middleware leaves it: never read for the mark.
    data: { user: { _id: userId, spotifyRevocationSuspectedAt: null } },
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
const flush  = () => new Promise((r) => setTimeout(r, 20));

let grantState; // Spotify's token endpoint: 'ok' accepts a refresh, 'revoked' answers invalid_grant
async function linkedUser({ marked = false, youtube = false } = {}) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'g@example.test', musicProvider: 'spotify',
    spotifyScopes: 'streaming playlist-modify-private', spotifyRevocationSuspectedAt: marked ? MARKED_AT : null,
  });
  user.setToken('spotifyToken', { accessToken: 'stored-at', refreshToken: 'rt-1', expiresAt: Date.now() + 3600e3 });
  if (youtube) user.setToken('youtubeMusicToken', { accessToken: 'yt', refreshToken: 'yt-rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return user._id.toString();
}
const markNow = (userId) => User.updateOne({ _id: userId }, { $set: { spotifyRevocationSuspectedAt: new Date() } });
const markOf = async (userId) => (await User.findById(userId).lean()).spotifyRevocationSuspectedAt;

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mem.getUri(), { dbName: `kokonada_${DB_NAME}` });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

beforeEach(async () => {
  jest.clearAllMocks();
  await User.deleteMany({});
  for (const m of ['log', 'warn', 'info', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
  delete process.env.GENERATION_TIMEOUT_MS;
  grantState = 'revoked';
  axios.post.mockReset();
  axios.post.mockImplementation(async () => {
    if (grantState === 'revoked') throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_grant' } } });
    return { data: { access_token: 'fresh-at', refresh_token: 'rt-2', expires_in: 3600 } };
  });
  MusicProfile.findOne.mockReturnValue(profileQuery(profile()));
  spotify.getRecommendations.mockResolvedValue(DISCOVERY);
  spotify.fetchVibeDiscovery.mockResolvedValue(DISCOVERY);
  spotify.getArtistsGenres.mockResolvedValue({});
  spotify.artistGenresAvailable.mockReturnValue(true);
  geminiEngine.adjustBiometricPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY });
  geminiEngine.buildEmotionPlaylist.mockResolvedValue({ params: AI_PARAMS, tracks: DISCOVERY });
  geminiEngine.critiqueTrackVibe.mockImplementation(async ({ tracks }) => tracks);
  baselines.peekBaselines.mockResolvedValue(null);
  sleepHistoryRepo.readNightHistory.mockResolvedValue([]);
  shadowBufferRepo.getBuffer.mockResolvedValue(null);
  BiometricLog.find.mockReturnValue({ sort: () => ({ limit: () => Promise.resolve([]) }) });
  const chain = { sort: () => chain, limit: () => chain, select: () => chain, lean: () => Promise.resolve([]) };
  PlaylistSession.find.mockReturnValue(chain);
  PlaylistSession.countDocuments.mockResolvedValue(0);
  liveStateAdapter.onlineUpdate.mockResolvedValue({ ok: false, transitioned: false, from: null, to: null, band: null, regimeChanged: false });
  consent.getConsentStatus.mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false });
});

const { generateAndEmitPlaylist, _settleDiscoveryRefreshes, _resetDebounceState } = require('../app/sockets/biometricHandler');

afterEach(async () => {
  await _settleDiscoveryRefreshes();
  _resetDebounceState();
  jest.restoreAllMocks();
});

const moodRun = async (userId, state = makeState({ lastEmotionTaps: [TAP_A], lastReqId: 41 })) => {
  const socket = makeSocket(userId);
  await generateAndEmitPlaylist(socket, 'emotion', state);
  await flush();
  return socket;
};
const nothingRecorded = () => {
  expect(PlaylistSession.create).not.toHaveBeenCalled();
  expect(serveLedger.recordServes).not.toHaveBeenCalled();
  expect(shadowBufferRepo.setBuffer).not.toHaveBeenCalled();
};

describe('R5: a marked account Spotify still refuses', () => {
  it('answers TOKEN_REFRESH_FAILED, serves nothing, asks Spotify for no discovery, and keeps the mark', async () => {
    const userId = await linkedUser({ marked: true });
    const socket = await moodRun(userId);

    expect(ready(socket)).toEqual([]);
    expect(errors(socket)).toEqual([expect.objectContaining({ reqId: 41, reason: 'TOKEN_REFRESH_FAILED' })]);
    expect(spotify.fetchVibeDiscovery).not.toHaveBeenCalled();
    expect(geminiEngine.buildEmotionPlaylist).not.toHaveBeenCalled();
    nothingRecorded();
    expect(await markOf(userId)).toEqual(MARKED_AT);
    // One forced refresh, never the stored access token.
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('a marked account that also has YouTube is not switched to a YouTube playlist', async () => {
    const userId = await linkedUser({ marked: true, youtube: true });
    const socket = await moodRun(userId);
    expect(ready(socket)).toEqual([]);
    expect(errors(socket)).toEqual([expect.objectContaining({ reason: 'TOKEN_REFRESH_FAILED' })]);
    nothingRecorded();
  });

  it('the heart-rate branch answers the same and never reads the disc:bio cache', async () => {
    const userId = await linkedUser({ marked: true });
    const socket = makeSocket(userId);
    await generateAndEmitPlaylist(socket, 'heart', makeState({ stableHR: 120, latestActivity: 'walking', lastReqId: 7 }));
    await flush();
    expect(ready(socket)).toEqual([]);
    expect(errors(socket)).toEqual([expect.objectContaining({ reason: 'TOKEN_REFRESH_FAILED' })]);
    nothingRecorded();
  });
});

describe('R5: a marked account whose refresh Spotify accepts', () => {
  it('clears the mark and serves as before', async () => {
    grantState = 'ok';
    const userId = await linkedUser({ marked: true });
    const socket = await moodRun(userId);

    expect(errors(socket)).toEqual([]);
    expect(ready(socket)).toHaveLength(1);
    expect(await markOf(userId)).toBeNull();
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
  });
});

describe('an unmarked account is unchanged', () => {
  it('serves with the stored token, no refresh', async () => {
    const userId = await linkedUser({ marked: false });
    const socket = await moodRun(userId);
    expect(errors(socket)).toEqual([]);
    expect(ready(socket)).toHaveLength(1);
    expect(axios.post).not.toHaveBeenCalled();
    expect(PlaylistSession.create).toHaveBeenCalledTimes(1);
    expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
  });
});

describe('R10: a mark that lands during the run', () => {
  it('the main path: no playlist_ready and no side effects, TOKEN_REFRESH_FAILED instead', async () => {
    const userId = await linkedUser({ marked: false });
    geminiEngine.buildEmotionPlaylist.mockImplementation(async () => {
      await markNow(userId);
      return { params: AI_PARAMS, tracks: DISCOVERY };
    });
    const socket = await moodRun(userId);

    expect(ready(socket)).toEqual([]);
    expect(errors(socket)).toEqual([expect.objectContaining({ reqId: 41, reason: 'TOKEN_REFRESH_FAILED' })]);
    nothingRecorded();
  });

  it('the deterministic fallback path: the same', async () => {
    const userId = await linkedUser({ marked: false });
    geminiEngine.buildEmotionPlaylist.mockImplementation(async () => {
      await markNow(userId);
      throw new Error('LLM down');
    });
    const socket = await moodRun(userId);

    expect(ready(socket)).toEqual([]);
    expect(errors(socket)).toEqual([expect.objectContaining({ reason: 'TOKEN_REFRESH_FAILED' })]);
    nothingRecorded();
  });

  it('a Spotify disconnect (no mark) that lands during the run still serves, as RA-2 pins: the gate is the mark', async () => {
    const userId = await linkedUser({ marked: false });
    geminiEngine.buildEmotionPlaylist.mockImplementation(async () => {
      await User.updateOne({ _id: userId }, { $unset: { spotifyToken: 1 } });
      return { params: AI_PARAMS, tracks: DISCOVERY };
    });
    const socket = await moodRun(userId);
    expect(errors(socket)).toEqual([]);
    expect(ready(socket)).toHaveLength(1);
  });

  it('fails closed: an unreadable mark serves nothing', async () => {
    const userId = await linkedUser({ marked: false });
    geminiEngine.buildEmotionPlaylist.mockImplementation(async () => {
      jest.spyOn(User, 'exists').mockRejectedValue(new Error('mongo down'));
      return { params: AI_PARAMS, tracks: DISCOVERY };
    });
    const socket = await moodRun(userId);
    expect(ready(socket)).toEqual([]);
    expect(errors(socket)).toEqual([expect.objectContaining({ reason: 'TOKEN_REFRESH_FAILED' })]);
    nothingRecorded();
  });
});
