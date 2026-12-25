'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-10 (#379): a set's build that falls back (the LLM refuses, or runs past the AI budget) is still the set's build:
// its playlist_ready carries the setId, the reqId and the public plan (never the consent grant), and the pending set
// holds the fallback's tracks for set_playing. Through the REAL socket handler and the REAL orchestrator, with the
// LLM captured at axios (the network boundary) and the deterministic fallback faked to one known track.
// Faked here (data sources and providers, never the code under test): the user and profile reads, Spotify, the serve
// ledger, the feature queue, the session playlist and the fallback's library read.

const mockLlm = { mode: 'reject400' };
jest.mock('axios', () => ({
  post: jest.fn(async () => {
    if (mockLlm.mode === 'hang') return new Promise(() => {});
    const err = new Error('Request failed with status code 400');
    err.response = { status: 400, data: {} };
    throw err;
  }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/models/User', () => ({
  findById: jest.fn(async () => ({ _id: 'user-set', spotifyToken: { blob: 'x' }, musicProvider: 'spotify', spotifyScopes: '' })),
}));
jest.mock('../app/models/MusicProfile', () => ({
  findOne: jest.fn(() => ({ lean: async () => ({ userId: 'user-set', library: [], topGenres: [], genreSet: [], createdAt: new Date(0) }) })),
}));
jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn(async () => null) }));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn(async () => null) }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn(async () => []) }));
jest.mock('../app/models/BiometricLog', () => ({ exists: jest.fn(async () => null), insertMany: jest.fn(async (docs) => docs), find: jest.fn() }));
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus: jest.fn(async () => ({ granted: true, currentVersion: 1, staleVersion: false })),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));
jest.mock('../app/services/spotify', () => ({
  getValidToken: jest.fn(async () => 'tok'),
  fetchVibeDiscovery: jest.fn(async () => []),
  getArtistsGenres: jest.fn(async () => ({})),
  artistGenresAvailable: jest.fn(() => true), artistTagsAvailable: jest.fn(() => true), discoveryPaused: jest.fn(() => false),
  markDiscoveryUnavailable: jest.fn(),
}));
jest.mock('../app/services/crossPlatform', () => ({
  ...jest.requireActual('../app/services/crossPlatform'),
  translateToSpotify: jest.fn(async (tracks) => ({ tracks, translated: 0, missed: 0 })),
}));
jest.mock('../app/services/ledger/serveLedger', () => ({ recordServes: jest.fn(async () => ({ recorded: 0 })) }));
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({ queued: true })) }));
jest.mock('../app/models/PlaylistSession', () => ({ create: jest.fn(async () => ({})) }));
jest.mock('../app/services/spotifySessionPlaylist', () => ({ writeSessionPlaylist: jest.fn(async () => { throw new Error('no context in tests'); }) }));
jest.mock('../app/services/generation/deterministicFallback', () => ({
  buildDeterministicFallback: jest.fn(async () => {
    const tracks = [{ id: 'spotify:track:f1ffffffffffffffffffff', uri: 'spotify:track:f1ffffffffffffffffffff', title: 'F', artist: 'Z', provider: 'spotify' }];
    return { tracks, built: { familiar: tracks, discovery: [], merged: tracks, targets: null }, fallbackTier: 1, featured: 0, params: {}, reason: null };
  }),
}));

const live = require('../app/services/set/liveStore');
const { keyOf } = require('../app/services/set/setEngine');
const handler = require('../app/sockets/biometricHandler');

jest.setTimeout(60000);
beforeAll(() => { process.env.LLM_API_KEY = 'test-key-not-real'; });
afterAll(() => { delete process.env.LLM_API_KEY; delete process.env.GENERATION_AI_BUDGET_MS; });
afterEach(() => { handler._resetDebounceState(); live._resetMemory(); delete process.env.GENERATION_AI_BUDGET_MS; });

let n = 0;
function fakeSocket() {
  const emitted = [];
  const socket = { id: `sock-fb-${++n}`, data: { user: { _id: 'user-set' }, wire: 3 }, on: () => {}, emit: (ev, p) => emitted.push([ev, p]) };
  handler.registerBiometricHandler(socket);
  return { socket, emitted };
}

const until = async (fn, ms = 10000) => {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 5));
  }
};

const plan = { v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.5, end: 0.5, shape: 'auto' }, styles: ['jazz'], excludeStyles: [],
  noLearn: false, fitAskDrawn: false, lang: 'he', consentGrantId: 'grant-1', source: 'next', builtAt: '2026-12-17T09:00:00.000Z' };

describe.each([
  ['the LLM refuses with a 400', () => { mockLlm.mode = 'reject400'; }],
  ['the LLM never answers within the AI budget', () => { mockLlm.mode = 'hang'; process.env.GENERATION_AI_BUDGET_MS = '50'; }],
])('%s', (_label, arrange) => {
  test('the fallback answers as the set: setId, reqId, the public plan, and the pending set holds its tracks', async () => {
    arrange();
    const fallback = require('../app/services/generation/deterministicFallback').buildDeterministicFallback;
    const axios = require('axios');
    fallback.mockClear();
    axios.post.mockClear();
    const setId = '64b0000000000000000000b1';
    await live.set(keyOf.pending('user-set', setId), { userId: 'user-set', reqId: 9, plan, taps: [{ x: 0.2, y: 0.3 }], contextKey: 'walking', provider: 'spotify', built: {}, tracks: null }, 900);
    const s = fakeSocket();
    await handler.startSetGeneration(s.socket, { setId, reqId: 9 });
    await until(() => s.emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));
    const ready = s.emitted.find(([ev]) => ev === 'playlist_ready');
    expect(ready).toBeTruthy();
    expect(axios.post).toHaveBeenCalled(); // the LLM was asked, and failed
    expect(fallback).toHaveBeenCalledTimes(1); // the ready came from the fallback path
    expect(ready[1]).toMatchObject({ setId, reqId: 9, fallback: true });
    expect(ready[1].plan).toMatchObject({ styles: ['jazz'] });
    expect(ready[1].plan).not.toHaveProperty('consentGrantId');
    await new Promise((r) => setTimeout(r, 30));
    const pending = await live.get(keyOf.pending('user-set', setId));
    expect(pending.tracks.map((t) => t.uri)).toEqual(['spotify:track:f1ffffffffffffffffffff']);

    // BE-807: what the real build left with the pending set answers a repeat of the set_start as the first one did.
    const engine = require('../app/services/set/setEngine');
    const start = jest.spyOn(engine, 'start').mockResolvedValue({ ok: true, setId, duplicate: true });
    try {
      const handlers = new Map();
      const again = [];
      const socket = { id: 'sock-again', data: { user: { _id: 'user-set' }, wire: 3 }, on: (e, f) => handlers.set(e, f), emit: (e, p) => again.push([e, p]) };
      for (const register of require('../app/sockets/handlers.d/set')) register(socket, {});
      await new Promise((resolve) => { handlers.get('set_start')({ v: 3, reqId: 9 }, resolve); });
      await new Promise((r) => setTimeout(r, 30));
      const { params, ...first } = ready[1]; // the generation's own parameters are not held (the v3 phone does not read them)
      expect(params).toBeDefined();
      expect(again).toEqual([['playlist_ready', first]]);
      expect(fallback).toHaveBeenCalledTimes(1);
    } finally {
      start.mockRestore();
    }
  });
});
