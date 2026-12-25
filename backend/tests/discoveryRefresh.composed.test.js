'use strict';

// BE-661 round 3, RA-110 — the composed path. The listener with an EMPTY library asks for the same mood five
// times. Through the REAL socket handler, the REAL generation engine (its own 24 h cache included), the REAL
// orchestrator and selection pipeline, the REAL Spotify adapter and the REAL refresh port, the only things
// faked are the network (axios: Groq and Spotify) and the stores (user, profile, session, serve ledger, redis).
// Before the fix build 3 was `EMPTY ... library=0` and `playlist_error`; now every build delivers, and no
// served track is ever delivered twice.

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios', () => ({ post: jest.fn(), get: jest.fn() }));
jest.mock('../app/config/redis', () => {
  const store = new Map();
  const redis = {
    store,
    get: async (k) => (store.has(k) ? store.get(k) : null),
    set: async (k, v) => { store.set(k, v); return 'OK'; },
    setex: async (k, _t, v) => { store.set(k, v); return 'OK'; },
    del: async (k) => { store.delete(k); return 1; },
  };
  // any other command a module may issue answers "nothing" (a cache that holds nothing for it)
  const safe = new Proxy(redis, { get: (t, p) => (p in t ? t[p] : async () => null) });
  return { getRedis: () => safe, connectRedis: async () => {}, createConnection: jest.fn() };
});
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn(), getSentry: jest.fn(() => null), scrubEvent: jest.fn((e) => e) }));
jest.mock('../app/models/User', () => ({
  findById: jest.fn(async () => ({ _id: 'user-empty', spotifyToken: { blob: 'x' }, musicProvider: 'spotify', spotifyScopes: '' })),
  exists: jest.fn(async () => ({ _id: 'user-empty' })),
}));
jest.mock('../app/models/MusicProfile', () => ({
  findOne: jest.fn(() => {
    const value = { userId: 'user-empty', library: [], topGenres: ['electronic'], genreSet: [], knownArtistIds: [], createdAt: new Date(0), lastAnalyzed: new Date('2026-07-01') };
    const q = Promise.resolve(value);
    q.lean = () => Promise.resolve(value);
    return q;
  }),
}));
jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn(async () => null) }));
jest.mock('../app/models/BiometricLog', () => ({ exists: jest.fn(async () => null), insertMany: jest.fn(async (d) => d), find: jest.fn() }));
jest.mock('../app/models/PlaylistSession', () => ({
  create: jest.fn(async () => ({})), find: jest.fn(), countDocuments: jest.fn(async () => 0),
}));
jest.mock('../app/utils/biometricAudit', () => ({ logBiometricAccess: jest.fn(), auditedDecrypt: jest.fn() }));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn(async () => null) }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn(async () => []) }));
jest.mock('../app/repositories/shadowBufferRepo', () => ({ getBuffer: jest.fn(async () => null), setBuffer: jest.fn(async () => true) }));
jest.mock('../app/agents/runtime/physiology/liveStateAdapter', () => ({
  onlineUpdate: jest.fn(async () => ({ ok: false, transitioned: false, from: null, to: null, band: null, regimeChanged: false })),
}));
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus: jest.fn(async () => ({ granted: true, currentVersion: 1, staleVersion: false })),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));
jest.mock('../app/services/features/featureService', () => ({ hydrate: jest.fn(), enqueueHydration: jest.fn(async () => ({ queued: true })) }));
jest.mock('../app/services/learning/rewardDispatch', () => ({
  ...jest.requireActual('../app/services/learning/rewardDispatch'), dispatchReward: jest.fn(async () => ({ dispatched: true })),
}));
jest.mock('../app/services/spotifySessionPlaylist', () => ({ writeSessionPlaylist: jest.fn(async () => { throw new Error('no context in tests'); }) }));
jest.mock('../app/repositories/trackCatalogRepo', () => ({
  updateResolvedUris: jest.fn(async () => ({ updated: 0 })), invalidateResolvedUri: jest.fn(async () => ({ invalidated: false })),
  upsertMany: jest.fn(async () => ({ upserted: 0 })), getMany: jest.fn(async () => new Map()),
}));
jest.mock('../app/services/vector/vectorIndex', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn().mockResolvedValue({ upserted: 0 }), queryNear: jest.fn().mockResolvedValue([]), use: jest.fn(),
}));
jest.mock('../app/repositories/audioFeatureRepo', () => ({ getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn(), missingKeys: jest.fn() }));
// A stateful ledger with the real window semantics: hardExcluded answers every key served in the last 8 h.
jest.mock('../app/services/ledger/serveLedger', () => {
  const rows = [];
  return {
    __rows: rows,
    recordServes: jest.fn(async ({ userId, entries = [] }, now = Date.now()) => {
      for (const e of entries) if (e?.canonicalKey) rows.push({ userId: String(userId), key: e.canonicalKey, at: now });
      return { recorded: entries.length };
    }),
    hardExcluded: jest.fn(async (userId, now = Date.now()) => new Set(rows.filter((r) => r.userId === String(userId) && r.at >= now - 8 * 3_600_000).map((r) => r.key))),
    moodExcluded: jest.fn(async () => new Set()),
    getExposure: jest.fn(async () => new Map()),
  };
});
jest.mock('../app/services/spotify', () => ({
  ...jest.requireActual('../app/services/spotify'),
  getValidToken: jest.fn(async () => 'tok'),
}));

const axios = require('axios');
const ledger = require('../app/services/ledger/serveLedger');
const spotify = require('../app/services/spotify');
const handler = require('../app/sockets/biometricHandler');

jest.setTimeout(60000);

const PLAYLISTS = 6;
const PER_PLAYLIST = 60;
const idOf = (p, n) => `P${p}T${n}`.padEnd(22, 'x');
const LLM_PARAMS = { target_bpm: 120, target_energy: 0.6, target_valence: 0.6, target_acousticness: 0.2, seed_artists: [], seed_genres: ['electronic'] };

let llmCalls;
let spotifyReads;
beforeEach(() => {
  jest.clearAllMocks();
  ledger.__rows.length = 0;
  llmCalls = 0;
  spotifyReads = { search: 0, items: 0, artists: 0 };
  process.env.LLM_API_KEY = 'test-llm-key';
  axios.post.mockImplementation(async () => {
    llmCalls += 1;
    return { status: 200, data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(LLM_PARAMS) } }] } };
  });
  axios.get.mockImplementation(async (url, cfg = {}) => {
    if (url.endsWith('/search') && cfg.params?.type === 'playlist') {
      spotifyReads.search += 1;
      return { data: { playlists: { items: Array.from({ length: PLAYLISTS }, (_, i) => ({ id: `pl${i + 1}`, owner: { id: 'someone' } })).slice(0, cfg.params.limit) } } };
    }
    const m = url.match(/\/playlists\/pl(\d+)\/items$/);
    if (m) {
      spotifyReads.items += 1;
      const p = Number(m[1]);
      return { data: { items: Array.from({ length: Math.min(PER_PLAYLIST, cfg.params.limit) }, (_, n) => ({ item: {
        id: idOf(p, n), uri: `spotify:track:${idOf(p, n)}`, type: 'track', name: `Song ${p}-${n}`, artists: [{ id: 'artist1', name: 'Artist' }],
      } })) } };
    }
    if (url.endsWith('/artists')) { spotifyReads.artists += 1; return { data: { artists: [{ id: 'artist1', genres: ['house'] }] } }; }
    if (url.endsWith('/recommendations')) throw Object.assign(new Error('gone'), { response: { status: 404 } });
    return { data: { tracks: { items: [] } } };
  });
  spotify._resetArtistGenresCache();
});
afterEach(() => { handler._resetDebounceState(); });
afterAll(() => { delete process.env.LLM_API_KEY; });

let seq = 0;
async function build(reqId) {
  const emitted = [];
  const socket = { id: `sock-${++seq}`, data: { user: { _id: 'user-empty' }, wire: 3 }, on: () => {}, emit: (ev, p) => emitted.push([ev, p]) };
  const state = {
    stableHR: null, pendingHR: null, latestActivity: null, timer: null, consecutiveSkips: 0,
    lastEmotionTaps: [{ x: 0.5, y: 0.5 }], lastTextPrompt: '', lastReqId: reqId,
  };
  await handler.generateAndEmitPlaylist(socket, 'emotion', state);
  const ready = emitted.find(([ev]) => ev === 'playlist_ready');
  const error = emitted.find(([ev]) => ev === 'playlist_error');
  return { ready: ready?.[1], error: error?.[1] };
}

describe('RA-110: five builds of one mood for a listener with no library, through the whole handler', () => {
  it('every build delivers, nothing served is delivered twice, and the model is asked once', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const seen = new Set();
    const sizes = [];
    try {
      for (let n = 1; n <= 5; n += 1) {
        const { ready, error } = await build(n);
        expect(error).toBeUndefined();
        expect(ready).toBeDefined();
        const uris = ready.tracks.map((t) => t.uri);
        sizes.push(uris.length);
        expect(uris.length).toBeGreaterThanOrEqual(10);
        for (const uri of uris) {
          expect(uri).toMatch(/^spotify:track:[A-Za-z0-9]{22}$/);
          expect(seen.has(uri)).toBe(false);
          seen.add(uri);
        }
      }
      const lines = warn.mock.calls.map((c) => String(c[0]));
      // build 1 and 2 are served from the first fetch; the window holds the pool at build 3, so a refresh ran then
      expect(lines.some((l) => l.startsWith('[selection.v2]') && / refresh=\d+\/[1-9]\d* /.test(l))).toBe(true);
      expect(lines.some((l) => l.startsWith('[generate] EMPTY playlist'))).toBe(false);
    } finally { warn.mockRestore(); }

    expect(sizes[0]).toBe(50);
    expect(llmCalls).toBe(1); // the params came from the engine's 24 h cache from build 2 on
    expect(ledger.__rows.length).toBe(seen.size); // exactly what reached the client was recorded as served
  });

  it('a stalled-out Spotify after the first build leaves the next builds an honest error, not a replay', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const b1 = await build(1);
      await build(2);
      expect(b1.ready.tracks).toHaveLength(50);
      spotify.markDiscoveryUnavailable(60_000); // discovery paused (a 429 recorded it)
      const asked = { ...spotifyReads };
      const b3 = await build(3);
      expect(b3.ready).toBeUndefined(); // never a repeat of a served track
      // Honest: the shared pause stops the music for everyone, so it is PROVIDER_DOWN with the wait (BE-860, S-01), not EMPTY.
      expect(b3.error).toMatchObject({ reqId: 3, reason: 'PROVIDER_DOWN', retryAfterSec: expect.any(Number) });
      expect(b3.error.retryAfterSec).toBeGreaterThan(0);
      expect(b3.error.retryAfterSec).toBeLessThanOrEqual(60);
      expect(b3.error).not.toHaveProperty('tracks');
      expect(spotifyReads).toEqual(asked); // and nothing was asked of Spotify inside the pause
    } finally { warn.mockRestore(); }
  });
});
