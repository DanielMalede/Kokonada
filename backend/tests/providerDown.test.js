'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// BE-860: "the music is out for everyone" is a reason of its own, PROVIDER_DOWN, on playlist_error and as a set_start refusal.
// It is said only when Spotify fails every user: the app's shared pause is on, or every Spotify request of this build failed
// with a 5xx or no answer at all. One person's 401, 403 or 429, and an answer with nothing in it, are never it.
//
// The real handler, the real Spotify adapter with its real pauses, the real selection core and the real translation run over a
// fake network (axios); models answer from fixtures, Redis is absent and the LLM step runs its real discovery port.

jest.mock('axios');
jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn(), connectRedis: jest.fn() }));
jest.mock('../app/config/sentry', () => ({
  initSentry: jest.fn(), getSentry: jest.fn(() => null), captureException: jest.fn(), scrubEvent: jest.fn((e) => e),
}));
jest.mock('../app/models/User', () => ({ findById: jest.fn(), exists: jest.fn(async () => null), updateOne: jest.fn(async () => ({ matchedCount: 1 })) }));
jest.mock('../app/models/MusicProfile', () => ({ findOne: jest.fn() }));
jest.mock('../app/models/BiometricLog', () => ({ find: jest.fn(() => ({ sort: () => ({ limit: () => Promise.resolve([]) }) })) }));
jest.mock('../app/models/PlaylistSession', () => {
  const chain = { sort: () => chain, limit: () => chain, select: () => chain, lean: () => Promise.resolve([]) };
  return { create: jest.fn(async () => ({})), find: jest.fn(() => chain), countDocuments: jest.fn(async () => 0) };
});
jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn(async () => null) }));
jest.mock('../app/services/geminiEngine', () => ({ buildEmotionPlaylist: jest.fn(), adjustBiometricPlaylist: jest.fn(), critiqueTrackVibe: jest.fn() }));
jest.mock('../app/services/features/featureService', () => ({ hydrate: jest.fn(), enqueueHydration: jest.fn(async () => ({ queued: true })) }));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn(async () => null) }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn(async () => []) }));
jest.mock('../app/services/ledger/serveLedger', () => ({
  recordServes: jest.fn(async () => ({ recorded: 0 })), hardExcluded: jest.fn(async () => new Set()),
  moodExcluded: jest.fn(async () => new Set()), getExposure: jest.fn(async () => new Map()),
}));
jest.mock('../app/repositories/shadowBufferRepo', () => ({ getBuffer: jest.fn(async () => null), setBuffer: jest.fn(async () => true) }));
jest.mock('../app/repositories/audioFeatureRepo', () => ({ getMany: jest.fn(async () => new Map()), upsertMany: jest.fn(), missingKeys: jest.fn() }));
jest.mock('../app/services/vector/vectorIndex', () => ({ getMany: jest.fn(async () => new Map()), upsertMany: jest.fn(), queryNear: jest.fn(), use: jest.fn() }));
jest.mock('../app/agents/runtime/physiology/liveStateAdapter', () => ({ onlineUpdate: jest.fn() }));
jest.mock('../app/services/learning/rewardDispatch', () => ({
  ...jest.requireActual('../app/services/learning/rewardDispatch'), dispatchReward: jest.fn(async () => ({ dispatched: true })),
}));
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus: jest.fn(async () => ({ granted: false })), HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));

const axios = require('axios');
const User = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');
const geminiEngine = require('../app/services/geminiEngine');
const spotify = require('../app/services/spotify');
const { translateToSpotify } = require('../app/services/crossPlatform');
const { generateAndEmitPlaylist, _resetDebounceState, _settleDiscoveryRefreshes, PLAYLIST_ERROR_REASONS } = require('../app/sockets/biometricHandler');

const QUERY = { seed_genres: ['pop'], mood_keywords: ['calm'], playlist_queries: ['calm evening'] };
const PARAMS = { target_energy: 0.4, target_valence: 0.6, target_tempo: 100, seed_genres: ['pop'] };

const answered = (status, headers = {}) => Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, response: { status, data: {}, headers } });
const noAnswer = (code) => Object.assign(new Error(code), { isAxiosError: true, code });
const fails = (err) => axios.get.mockImplementation(async () => { throw err; });
// An answer with nothing in it, in the shape each endpoint has.
const nothing = async (url) => ({ data: url.endsWith('/recommendations') ? { tracks: [] } : { tracks: { items: [] }, playlists: { items: [] }, items: [] } });

const realNow = Date.now;
let skew; // the clock moves, the timers do not
let expiresAt;
beforeEach(() => {
  jest.clearAllMocks();
  skew = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => realNow.call(Date) + skew);
  for (const m of ['log', 'warn', 'info', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
  spotify._resetProcessState();
  expiresAt = Date.now() + 3_600_000;
  User.findById.mockImplementation(async () => ({
    _id: 'user-123', spotifyToken: { blob: 'x' }, youtubeMusicToken: null, save: async () => true,
    getToken: (field) => (field === 'spotifyToken' ? { accessToken: 'at', refreshToken: 'rt', expiresAt } : null),
  }));
  MusicProfile.findOne.mockImplementation(() => {
    const doc = { userId: 'user-123', lastAnalyzed: new Date('2026-11-01T00:00:00Z'), topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [], library: [] };
    const q = Promise.resolve(doc);
    q.lean = () => Promise.resolve(doc);
    return q;
  });
  // The LLM's own part is a fixture; the discovery it asks for goes through the port it is handed.
  geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => ({ params: PARAMS, query: QUERY, tracks: await fetchTracks(PARAMS, QUERY) }));
  axios.get.mockImplementation(nothing);
});
afterEach(async () => {
  await _settleDiscoveryRefreshes();
  _resetDebounceState();
  spotify._resetProcessState();
  jest.restoreAllMocks();
});

async function build() {
  const socket = { id: `s-${Math.random()}`, data: { user: { _id: 'user-123' } }, emit: jest.fn(), on: jest.fn() };
  const state = { stableHR: null, pendingHR: null, latestActivity: null, timer: null, consecutiveSkips: 0, lastEmotionTaps: [{ x: 0.5, y: 0.4 }], lastTextPrompt: '', lastActivity: null, lastReqId: 41 };
  await generateAndEmitPlaylist(socket, 'emotion', state);
  const sent = socket.emit.mock.calls.filter(([e]) => e === 'playlist_error').map(([, p]) => p);
  expect(sent).toHaveLength(1);
  return sent[0];
}
const DOWN = (retryAfterSec) => ({ reqId: 41, reason: 'PROVIDER_DOWN', message: expect.any(String), retryAfterSec });

test('the reason is in the closed list', () => { expect(PLAYLIST_ERROR_REASONS).toContain('PROVIDER_DOWN'); });

describe('the shared pause is on', () => {
  test('the build that meets the 429 says so, with the wait Spotify named', async () => {
    fails(answered(429, { 'retry-after': '120' }));
    const e = await build();
    expect(e).toEqual(DOWN(expect.any(Number)));
    expect(e.retryAfterSec).toBeGreaterThan(110);
    expect(e.retryAfterSec).toBeLessThanOrEqual(120);
  });

  test('every other person\'s build says so while it holds, and asks Spotify nothing; after it, an empty answer is EMPTY', async () => {
    fails(answered(429, { 'retry-after': '60' }));
    await build();
    axios.get.mockClear();
    axios.get.mockImplementation(nothing);
    skew = 30_000;
    const e = await build();
    expect(e).toEqual(DOWN(expect.any(Number)));
    expect(e.retryAfterSec).toBeLessThanOrEqual(30);
    expect(axios.get).not.toHaveBeenCalled();
    skew = 60_001;
    expect((await build()).reason).toBe('EMPTY');
  });

  test('a stall pause counts too: it stops everyone\'s discovery', async () => {
    spotify.markDiscoveryUnavailable(300_000);
    const e = await build();
    expect(e).toEqual(DOWN(expect.any(Number)));
    expect(e.retryAfterSec).toBeGreaterThan(290);
    expect(e.retryAfterSec).toBeLessThanOrEqual(300);
  });
});

describe('no pause: every request of this build failed', () => {
  test.each([
    ['500', () => answered(500)], ['503', () => answered(503)],
    ['a refused connection', () => noAnswer('ECONNREFUSED')], ['a request with no answer in its time', () => noAnswer('ECONNABORTED')],
  ])('%s to every request: PROVIDER_DOWN, with no wait to name', async (_name, err) => {
    fails(err());
    expect(await build()).toEqual(DOWN(null));
  });

  test('one request answered, with nothing in it: EMPTY', async () => {
    let n = 0;
    axios.get.mockImplementation(async (url) => { n += 1; if (n === 1) return nothing(url); throw answered(500); });
    expect((await build()).reason).toBe('EMPTY');
    expect(n).toBeGreaterThan(1);
  });

  test('every answer empty: EMPTY', async () => { expect((await build()).reason).toBe('EMPTY'); });

  test.each([401, 403])('a %i to every request is this person\'s, never the music being out', async (status) => {
    fails(answered(status));
    expect((await build()).reason).toBe('EMPTY');
  });

  // BE-669: the model's failure no longer ends the build; Spotify is asked with the mood's own parameters, and what Spotify answers decides.
  test('the AI step failed (its 503 is not Spotify\'s): Spotify is asked from the mood, and when it has nothing the answer is EMPTY', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(answered(503)); // the AI provider's 503, not Spotify's
    expect((await build()).reason).toBe('EMPTY');
    expect(axios.get).toHaveBeenCalled();
  });

  test('the AI step failed and Spotify is out too: PROVIDER_DOWN, from the requests the mood-only search made', async () => {
    geminiEngine.buildEmotionPlaylist.mockRejectedValue(answered(503));
    fails(answered(503));
    expect(await build()).toEqual(DOWN(null));
  });
});

describe('the token refresh', () => {
  beforeEach(() => { expiresAt = Date.now() - 1000; });
  test.each([['a 503', () => answered(503)], ['no answer', () => noAnswer('ENOTFOUND')]])('%s: PROVIDER_DOWN', async (_name, err) => {
    axios.post.mockRejectedValue(err());
    expect(await build()).toEqual(DOWN(null));
  });
  test.each([[400], [401], [429]])('a %i is this person\'s link: TOKEN_REFRESH_FAILED, even while a pause is on', async (status) => {
    axios.post.mockRejectedValue(answered(status));
    spotify.markDiscoveryUnavailable(300_000);
    const e = await build();
    expect(e.reason).toBe('TOKEN_REFRESH_FAILED');
    expect(e).not.toHaveProperty('retryAfterSec');
  });
});

describe('the searches that turn a catalogue song into a Spotify one are requests of the build too', () => {
  const songs = [{ title: 'One', artist: 'A', uri: null }, { title: 'Two', artist: 'B', uri: null }];
  const heard = async () => {
    const ends = [];
    await translateToSpotify(songs, 'at', { probe: { start: () => {}, end: (err) => ends.push(err?.response?.status ?? (err ? 'none' : 'ok')) } });
    return ends;
  };
  test('each one reports how it ended', async () => {
    fails(answered(500));
    expect(await heard()).toEqual(Array(6).fill(500)); // three query forms a song
    axios.get.mockResolvedValue({ data: { tracks: { items: [{ id: 'x', uri: 'spotify:track:x', name: 'One', artists: [{ name: 'A' }] }] } } });
    expect(await heard()).toEqual(['ok', 'ok']);
  });
});
