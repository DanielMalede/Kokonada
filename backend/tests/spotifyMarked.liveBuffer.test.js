'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R9, the warm Live buffer. A buffer holds Spotify tracks built
// for the account; serving it plays them and records their serves. For an account marked as a suspected
// revocation the buffer is not served: the mark is read fresh from the database (never the socket's
// handshake snapshot) after the buffer read and before the emit, failing closed, and the serve falls to
// the cold path, whose generation answers TOKEN_REFRESH_FAILED (R5). A YouTube-only account (no Spotify
// token, no mark) keeps its buffer as before.
//
// Real MongoDB for the User, the real handler; the buffer store is a leaf fake as elsewhere.

const DB_NAME = 'spotify_marked_livebuffer_it';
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

const { recalibrateForBand, _settleDiscoveryRefreshes, _resetDebounceState } = require('../app/sockets/biometricHandler');

const BUFFER = () => ({
  tracks: [
    { id: 'b1', uri: 'spotify:track:b1', title: 'B1', artist: 'A', recordingKey: null, receipt: {} },
    { id: 'b2', uri: 'spotify:track:b2', title: 'B2', artist: 'A', recordingKey: null, receipt: {} },
  ],
  familiar: 2, discovery: 0, builtAt: Date.now(),
});

afterEach(async () => {
  await _settleDiscoveryRefreshes();
  _resetDebounceState();
  jest.restoreAllMocks();
});

async function serve(userId) {
  const socket = makeSocket(userId);
  await recalibrateForBand(socket, makeState({ liveMode: true, stableHR: 120, latestActivity: 'walking', lastReqId: 2 }));
  await flush();
  return socket;
}
const buffered = (socket) => ready(socket).filter((p) => p.buffered);

it('an unmarked account is served its buffer (control)', async () => {
  const userId = await linkedUser({ marked: false });
  shadowBufferRepo.getBuffer.mockResolvedValue(BUFFER());
  const socket = await serve(userId);
  expect(buffered(socket)).toHaveLength(1);
  expect(serveLedger.recordServes).toHaveBeenCalledTimes(1);
});

it('a marked account is not served its buffer: the cold path answers TOKEN_REFRESH_FAILED, no serves recorded', async () => {
  const userId = await linkedUser({ marked: true });
  shadowBufferRepo.getBuffer.mockResolvedValue(BUFFER());
  const socket = await serve(userId);
  expect(ready(socket)).toEqual([]);
  expect(errors(socket)).toEqual([expect.objectContaining({ reason: 'TOKEN_REFRESH_FAILED' })]);
  expect(serveLedger.recordServes).not.toHaveBeenCalled();
  expect(await markOf(userId)).toEqual(MARKED_AT);
});

it('a mark that lands while the buffer is read stops the serve', async () => {
  const userId = await linkedUser({ marked: false });
  shadowBufferRepo.getBuffer.mockImplementation(async () => {
    await markNow(userId);
    return BUFFER();
  });
  const socket = await serve(userId);
  expect(buffered(socket)).toEqual([]);
  expect(serveLedger.recordServes).not.toHaveBeenCalled();
});

it('fails closed: an unreadable mark serves no buffer', async () => {
  const userId = await linkedUser({ marked: false });
  shadowBufferRepo.getBuffer.mockResolvedValue(BUFFER());
  jest.spyOn(User, 'exists').mockRejectedValue(new Error('mongo down'));
  const socket = await serve(userId);
  expect(buffered(socket)).toEqual([]);
});

it('a YouTube-only account (no Spotify token, no mark) keeps its buffer', async () => {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'y@example.test', musicProvider: 'youtube' });
  user.setToken('youtubeMusicToken', { accessToken: 'yt', refreshToken: 'yt-rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  shadowBufferRepo.getBuffer.mockResolvedValue(BUFFER());
  const socket = await serve(user._id.toString());
  expect(buffered(socket)).toHaveLength(1);
});
