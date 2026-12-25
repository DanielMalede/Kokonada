'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// BE-624: one account could make the server search Spotify without end, and Spotify's limit is one for the whole app. Every build that is
// about to search takes one from the account's budget (P-46), over all its sockets; past it Spotify is asked nothing and the
// phone is told at once. The real handler and Spotify adapter run over a fake network; Redis is absent all through, so the
// limit here is the one that holds in an outage.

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
const P = require('../app/services/set/params');
const { registerBiometricHandler, generateAndEmitPlaylist, _resetDebounceState, _settleDiscoveryRefreshes } = require('../app/sockets/biometricHandler');

const QUERY = { seed_genres: ['pop'], mood_keywords: ['calm'], playlist_queries: ['calm evening'] };
const PARAMS = { target_energy: 0.4, target_valence: 0.6, target_tempo: 100, seed_genres: ['pop'] };
const BURST = P.SEARCH_BUILD_RATE.burst;
const REFILL_MS = Math.ceil(1000 / P.SEARCH_BUILD_RATE.perSec) + 1;
const REFUSED = (reqId) => ({ reqId, reason: 'RATE_LIMITED', message: expect.any(String) });

const realNow = Date.now;
let now;
let hasProfile;
beforeEach(() => {
  jest.clearAllMocks();
  now = realNow.call(Date);
  hasProfile = true;
  jest.spyOn(Date, 'now').mockImplementation(() => now); // the clock stands still unless a test moves it
  for (const m of ['log', 'warn', 'info', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
  spotify._resetProcessState();
  _resetDebounceState();
  User.findById.mockImplementation(async (id) => ({
    _id: id, spotifyToken: { blob: 'x' }, youtubeMusicToken: null, save: async () => true,
    getToken: (field) => (field === 'spotifyToken' ? { accessToken: 'at', refreshToken: 'rt', expiresAt: now + 3_600_000 * 24 } : null),
  }));
  MusicProfile.findOne.mockImplementation(() => {
    const doc = hasProfile ? { lastAnalyzed: new Date('2026-11-01T00:00:00Z'), topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [], library: [] } : null;
    const q = Promise.resolve(doc);
    q.lean = () => Promise.resolve(doc);
    return q;
  });
  geminiEngine.buildEmotionPlaylist.mockImplementation(async ({ fetchTracks }) => ({ params: PARAMS, query: QUERY, tracks: await fetchTracks(PARAMS, QUERY) }));
  axios.get.mockImplementation(async (url) => ({ data: url.endsWith('/recommendations') ? { tracks: [] } : { tracks: { items: [] }, playlists: { items: [] }, items: [] } }));
});
afterEach(async () => {
  await _settleDiscoveryRefreshes();
  _resetDebounceState();
  spotify._resetProcessState();
  jest.restoreAllMocks();
});

let n = 0;
function phone(userId) {
  n += 1;
  const doors = {};
  const socket = { id: `s-${n}`, data: { user: { _id: userId } }, emit: jest.fn(), on: (e, fn) => { doors[e] = fn; } };
  registerBiometricHandler(socket);
  const state = { lastEmotionTaps: [{ x: 0.5, y: 0.4 }], lastTextPrompt: '', lastActivity: null };
  let reqId = 0;
  return {
    socket, doors,
    errors: () => socket.emit.mock.calls.filter(([e]) => e === 'playlist_error').map(([, p]) => p),
    // One build to its end. The library is empty here, so one that searched ends with EMPTY.
    async build() {
      reqId += 1;
      state.lastReqId = reqId;
      const before = axios.get.mock.calls.length;
      await generateAndEmitPlaylist(socket, 'emotion', state);
      const last = socket.emit.mock.calls.at(-1);
      return { event: last[0], payload: last[1], asked: axios.get.mock.calls.length - before };
    },
  };
}
async function spend(...phones) {
  for (let i = 0; i < BURST; i += 1) {
    const r = await phones[i % phones.length].build(); // eslint-disable-line no-await-in-loop -- one build after another
    expect([r.payload.reason, r.asked > 0]).toEqual(['EMPTY', true]);
  }
}

test('past the budget the build is refused at once, Spotify is asked nothing, and the answer names the request', async () => {
  const a = phone('user-a');
  await spend(a);
  const r = await a.build();
  expect([r.event, r.payload, r.asked]).toEqual(['playlist_error', REFUSED(BURST + 1), 0]);
});

test('two sockets of one account share it', async () => {
  const [one, two] = [phone('user-a'), phone('user-a')];
  await spend(one, two);
  expect((await one.build()).payload.reason).toBe('RATE_LIMITED');
  expect((await two.build()).payload.reason).toBe('RATE_LIMITED');
});

test('another account is not affected', async () => {
  const a = phone('user-a');
  await spend(a);
  await a.build();
  const r = await phone('user-b').build();
  expect([r.payload.reason, r.asked > 0]).toEqual(['EMPTY', true]);
});

test('one comes back within the time the phone asks again by itself, and one only', async () => {
  const a = phone('user-a');
  await spend(a);
  expect((await a.build()).payload.reason).toBe('RATE_LIMITED');
  now += REFILL_MS;
  expect((await a.build()).payload.reason).toBe('EMPTY');
  expect((await a.build()).payload.reason).toBe('RATE_LIMITED');
});

test('a library that is still being built costs nothing: the phone asks again every few seconds then', async () => {
  const a = phone('user-a');
  hasProfile = false;
  for (let i = 0; i < BURST * 2; i += 1) expect((await a.build()).payload.code).toBe('LIBRARY_BUILDING'); // eslint-disable-line no-await-in-loop
  hasProfile = true;
  expect((await a.build()).payload.reason).toBe('EMPTY');
});

test('the socket of an account that comes again does not start a new budget', async () => {
  const a = phone('user-a');
  await spend(a);
  a.doors.disconnect();
  expect((await phone('user-a').build()).payload.reason).toBe('RATE_LIMITED');
});

test('a flood of request_playlist at the door: what is over the rate is answered RATE_LIMITED under its own reqId, before any read', async () => {
  const a = phone('user-a');
  const sent = P.SOCKET_RATE.burst + 5;
  for (let i = 1; i <= sent; i += 1) a.doors.request_playlist({ reqId: i });
  expect(a.errors()).toEqual([1, 2, 3, 4, 5].map((k) => REFUSED(P.SOCKET_RATE.burst + k)));
  expect(User.findById.mock.calls.length).toBeLessThanOrEqual(1); // the running build; the rest joined it
  // the one build that ran ends inside this test
  for (let i = 0; i < 500 && !a.errors().some((e) => e.reason === 'EMPTY'); i += 1) await new Promise((r) => { setTimeout(r, 2); }); // eslint-disable-line no-await-in-loop
  expect(a.errors().some((e) => e.reason === 'EMPTY')).toBe(true);
});

test('a flood of emotion_update is dropped past the rate, and says nothing', () => {
  const a = phone('user-a');
  const { _debounceMap } = require('../app/sockets/biometricHandler');
  const tap = (i) => ({ taps: [{ x: i / 1000, y: 0 }] });
  for (let i = 1; i <= P.SOCKET_RATE.burst + 5; i += 1) a.doors.emotion_update(tap(i));
  expect(_debounceMap.get(a.socket.id).lastEmotionTaps).toEqual(tap(P.SOCKET_RATE.burst).taps);
  expect(a.socket.emit).not.toHaveBeenCalled();
});
