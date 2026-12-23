'use strict';

// BE-231 — Spotify receives no value derived from medical information, the sleep note's effect
// included; the health filtering happens here, after the results come back (the owner's ruling of
// 2026-10-28: "Spotify לא יקבל שום ערך שנגזר ממידע רפואי, כולל ההשפעה של הערת שינה. הסינון לפי
// בריאות יקרה אצלנו אחרי שהתוצאות חוזרות.").
//
// The REAL spotify.js runs under a mocked axios: a stateful fake Spotify that answers each endpoint
// from what it was asked (the same request always gets the same answer, so a byte-identical request
// log is a byte-identical run), and records every request. The socket handler's generate path, the
// generation core and the mood descriptors run for real too; the fake Groq of llmHealthEgress.test.js
// answers the emotion prompt. Every assertion reads the requests spotify.js actually produced.
//
// Three kinds of proof, each with /recommendations answering 200 and answering 403 (the fallback
// search path):
//   · invariance — the Spotify request log is byte-identical while the heart rate, the baseline
//     ratio, the state label, the watch activity, the kill switch, band-aware targets, the stored
//     health profile and a note about sleep vary. A request that does not change cannot carry what
//     changed.
//   · vocabulary — no request carries a target_*, min_* or max_* audio key.
//   · the local effect is kept — the params the run served still move with the band and with a
//     sleep note, so the health filtering moved here rather than disappearing.
//   · RA-1 — the heart-rate branch sends no discovery request at all: it serves the per-user cache
//     that only user-driven events fill (opening a live session, the emotion branch's runs).

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';
process.env.LLM_API_KEY    = 'test-llm-key';
delete process.env.GROQ_API_KEY;
delete process.env.GEMINI_API_KEY;

jest.mock('axios');

// ── The handler's data layer and non-Spotify upstreams (spotify.js itself stays REAL) ─────────
jest.mock('../app/models/User', () => ({ findById: jest.fn(), exists: jest.fn() }));
jest.mock('../app/models/MusicProfile', () => ({ findOne: jest.fn() }));
jest.mock('../app/models/BiometricLog', () => ({ find: jest.fn() }));
jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn() }));
jest.mock('../app/models/PlaylistSession', () => ({
  create:         jest.fn().mockResolvedValue({}),
  find:           jest.fn(),
  countDocuments: jest.fn().mockResolvedValue(0),
}));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn(), searchRecommendations: jest.fn() }));
jest.mock('../app/services/playlistMixer', () => ({
  personalizeWhitelist: jest.fn((t) => t),
  generateFallbackPlaylist: jest.fn().mockReturnValue([]),
}));
jest.mock('../app/services/features/featureService', () => ({
  hydrate: jest.fn(), enqueueHydration: jest.fn().mockResolvedValue({ queued: true }),
}));
jest.mock('../app/services/discovery/discoveryFetch', () => ({ vectorDiscoveryFetch: jest.fn(async () => []) }));
jest.mock('../app/repositories/shadowBufferRepo', () => ({
  getBuffer: jest.fn().mockResolvedValue(null), setBuffer: jest.fn().mockResolvedValue(true),
}));
jest.mock('../app/services/spotifySessionPlaylist', () => ({
  writeSessionPlaylist: jest.fn().mockResolvedValue({ contextUri: 'spotify:playlist:session-test' }),
}));
// Redis is absent (getRedis → null) except where a test installs this stateful fake: it keeps each
// value and the EX it was written with, and SCAN MATCH has real glob semantics, so whatever the code
// writes is read back the way Redis would answer it (RA-1's discovery cache, the candidate pool and
// the LLM cache alike).
jest.mock('../app/config/redis', () => {
  const store = new Map();
  const globToRegex = (glob) => new RegExp(`^${glob.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  const fake = {
    store,
    async get(key) { return store.has(key) ? store.get(key).value : null; },
    async set(key, value, ...args) {
      const ex = args.findIndex((a) => String(a).toUpperCase() === 'EX');
      store.set(key, { value: String(value), ttl: ex >= 0 ? Number(args[ex + 1]) : null });
      return 'OK';
    },
    async setex(key, seconds, value) { store.set(key, { value: String(value), ttl: Number(seconds) }); return 'OK'; },
    async del(...keys) { let n = 0; for (const k of keys.flat()) if (store.delete(k)) n += 1; return n; },
    async scan(_cursor, _match, pattern) { const rx = globToRegex(pattern); return ['0', [...store.keys()].filter((k) => rx.test(k))]; },
  };
  return { getRedis: jest.fn(() => null), createConnection: jest.fn(), __fake: fake };
});
jest.mock('../app/services/ledger/serveLedger', () => ({
  recordServes: jest.fn().mockResolvedValue({ recorded: 0 }),
  hardExcluded: jest.fn().mockResolvedValue(new Set()),
  moodExcluded: jest.fn().mockResolvedValue(new Set()),
  getExposure:  jest.fn().mockResolvedValue(new Map()),
}));
jest.mock('../app/repositories/audioFeatureRepo', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn(), missingKeys: jest.fn(),
  setVibeTags: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../app/services/vector/vectorIndex', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn().mockResolvedValue(undefined),
  queryNear: jest.fn(), use: jest.fn(),
}));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn().mockResolvedValue(null) }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn(async () => []) }));
jest.mock('../app/services/biosonic/affectService', () => {
  const actual = jest.requireActual('../app/services/biosonic/affectService');
  actual.resolveAffect = jest.fn(async () => null);
  return actual;
});
jest.mock('../app/services/biosonic/translate', () => {
  const actual = jest.requireActual('../app/services/biosonic/translate');
  actual.translate = jest.fn(() => ({}));
  return actual;
});
// OPS-587: generation reads musicProfileView.withoutSpotifyTaste (after withoutYoutube), which since no profile is built from
// Spotify data leaves this file's stored (Spotify) taste empty, so nothing would seed a request.
// This file proves what a request carries when there IS a taste to seed it, so the view passes the
// profile through here; the RA-1 block runs the real view once to pin that the stored Spotify
// taste seeds nothing (BE-312 tracks the taste-seeded paths left unreachable).
jest.mock('../app/services/musicProfileView', () => {
  const real = jest.requireActual('../app/services/musicProfileView');
  return { ...real, withoutSpotifyTaste: jest.fn((p) => p) };
});
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus:       jest.fn().mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false }),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));

const crypto = require('crypto');

const SPOTIFY_API = 'https://api.spotify.com/v1';
const DISCOVERY_PATH = /^\/(recommendations|search|artists|playlists\/[^/]+\/(tracks|items))$/;

// The modules a world is made of. The main world is the real module graph; the isolated world of the
// fail-closed test swaps the generation core for one that forgets the query.
function loadWorld() {
  return {
    axios:          require('axios'),
    redis:          require('../app/config/redis'),
    User:           require('../app/models/User'),
    MusicProfile:   require('../app/models/MusicProfile'),
    BiometricLog:   require('../app/models/BiometricLog'),
    MedicalProfile: require('../app/models/MedicalProfile'),
    spotify:        require('../app/services/spotify'),
    featureRepo:    require('../app/repositories/audioFeatureRepo'),
    baselines:      require('../app/services/biosonic/baselines'),
    sleepHistory:   require('../app/repositories/sleepHistoryRepo'),
    affectService:  require('../app/services/biosonic/affectService'),
    biosonic:       require('../app/services/biosonic/translate'),
    discoveryFetch: require('../app/services/discovery/discoveryFetch'),
    engine:         require('../app/services/geminiEngine'),
    handler:        require('../app/sockets/biometricHandler'),
    view:           require('../app/services/musicProfileView'),
  };
}
const W = loadWorld();

// ── The fake Groq (the emotion prompt's answer) ──────────────────────────────────────────────────

const PARAMS = {
  target_bpm: 110, target_energy: 0.6, target_valence: 0.5, target_acousticness: 0.3,
  seed_artists: [], seed_genres: ['electronic'], mood_keywords: ['calm', 'warm'],
};
// `playlistQueries` set: the fake model also answers with vibe-playlist queries (RA-2's run).
const groqPlan = { playlistQueries: null };
function installFakeGroq(axios) {
  axios.post.mockImplementation(async (url) => {
    if (String(url).startsWith(SPOTIFY_API)) throw new Error(`unexpected Spotify POST ${url}`);
    const answer = groqPlan.playlistQueries ? { ...PARAMS, playlist_queries: groqPlan.playlistQueries } : PARAMS;
    return { status: 200, data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] } };
  });
}

// ── The fake Spotify: deterministic per request, stateful in what it records ────────────────────

const fake = { recommendationsStatus: 200, hold: null };
const tag = (v) => crypto.createHash('md5').update(JSON.stringify(v)).digest('hex').slice(0, 8);
// A Spotify track id is 22 base-62 characters (BE-627 F-1, RA-15): the label is hashed to one.
const spotifyId = (label) => require('crypto').createHash('md5').update(String(label)).digest('hex').slice(0, 22);
const track = (label) => ({ id: spotifyId(label), uri: `spotify:track:${spotifyId(label)}`, name: `Track ${label}`, artists: [{ id: `art-${label}`, name: `Artist ${label}` }] });
function httpError(status) {
  return Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, headers: {} } });
}
function installFakeSpotify(axios) {
  axios.get.mockImplementation(async (url, config = {}) => {
    const u = String(url);
    if (!u.startsWith(SPOTIFY_API)) throw new Error(`unexpected GET ${u}`);
    if (fake.hold) await fake.hold.promise; // a test holds every Spotify answer while it races a purge
    const p = config.params || {};
    const route = u.slice(SPOTIFY_API.length);
    if (route === '/recommendations') {
      if (fake.recommendationsStatus !== 200) throw httpError(fake.recommendationsStatus);
      return { data: { tracks: [1, 2, 3].map((i) => track(`rec-${tag(p)}-${i}`)) } };
    }
    if (route === '/search' && p.type === 'track') return { data: { tracks: { items: [1, 2].map((i) => track(`s-${tag(p.q)}-${i}`)) } } };
    if (route === '/search' && p.type === 'playlist') return { data: { playlists: { items: [{ id: `pl-${tag(p.q)}`, owner: { id: 'someone' } }] } } };
    // Since February 2026: /playlists/{id}/tracks is removed (403), /items replaces it and a
    // playlist entry holds its object under `item` (spotifyFeb2026Api.test.js models the same).
    const pl = route.match(/^\/playlists\/([^/]+)\/(tracks|items)$/);
    if (pl && pl[2] === 'tracks') throw httpError(403);
    if (pl) return { data: { items: [1, 2].map((i) => ({ added_at: '2026-01-01T00:00:00Z', is_local: false, item: track(`p-${pl[1]}-${i}`) })), next: null } };
    if (route === '/artists') return { data: { artists: String(p.ids).split(',').map((id) => ({ id, genres: ['pop'] })) } };
    throw httpError(404);
  });
  axios.put.mockImplementation(async (url) => { throw new Error(`unexpected PUT ${url}`); });
}

// Every Spotify GET, in call order, as `route {params}` with the params' keys sorted. Headers carry
// only the fixed test token, so they add nothing a comparison could miss.
function spotifyRequests(axios) {
  return axios.get.mock.calls
    .filter(([url]) => String(url).startsWith(SPOTIFY_API))
    .map(([url, config = {}]) => {
      const p = config.params || {};
      const sorted = Object.fromEntries(Object.keys(p).sort().map((k) => [k, p[k]]));
      return `${String(url).slice(SPOTIFY_API.length)} ${JSON.stringify(sorted)}`;
    });
}
const discoveryRequests = (axios) => spotifyRequests(axios).filter((line) => DISCOVERY_PATH.test(line.split(' ')[0]));
const AUDIO_KEY = /"(?:target|min|max)_[a-z_]+"/;

// ── Fixtures ─────────────────────────────────────────────────────────────────────────────────────

const SPOTIFY_USER = {
  _id: 'user-123', spotifyToken: { blob: 'encrypted-spotify' }, youtubeMusicToken: null,
  getToken: jest.fn(), save: jest.fn().mockResolvedValue(true),
};
const LIBRARY = [{ id: 'fam1ZZZZZZZZZZZZZZZZZZ', provider: 'spotify', name: 'Familiar 1', artist: 'Fam Artist', genres: ['pop'], affinity: 10, uri: 'spotify:track:fam1ZZZZZZZZZZZZZZZZZZ' }];
const VECTOR_DISCO = {
  id: 'disco1ZZZZZZZZZZZZZZZZ', provider: 'spotify', recordingKey: 'youtube:disco1',
  title: 'Disco One', name: 'Disco One', artist: 'Disco Artist', genres: ['pop'], uri: 'spotify:track:disco1ZZZZZZZZZZZZZZZZ',
};
const HEALTH_PROFILE = { restingHeartRate: 70, hrv: 40, bodyBattery: 30, dailyReadiness: 45, sleepStages: { deep: 50, light: 200, rem: 60 } };
const CALM = [{ x: 0.45, y: -0.55 }];
const TOP_GENRES = ['pop', 'indie', 'ambient'];

function musicProfileQuery(value) {
  const q = Promise.resolve(value);
  q.lean = () => Promise.resolve(value);
  return q;
}
const socket = () => ({ id: 'socket-user-123', data: { user: { _id: 'user-123' } }, emit: jest.fn(), on: jest.fn() });
const state = (overrides = {}) => ({
  stableHR: null, pendingHR: null, latestActivity: null, timer: null, consecutiveSkips: 0,
  lastEmotionTaps: CALM, lastTextPrompt: '', lastActivity: null,
  ...overrides,
});
const readyOf = (s) => s.emit.mock.calls.find((c) => c[0] === 'playlist_ready')?.[1];

const ENV_KEYS = ['VECTOR_DISCOVERY', 'DISCOVERY_BAND_AWARE', 'WAVE4_LLM_BAND_FROM_STATE_DISABLED', 'DISCOVERY_CAPTION_LLM', 'VIBE_PLAYLIST_SOURCING'];

function arrange(m) {
  jest.clearAllMocks();
  installFakeGroq(m.axios);
  installFakeSpotify(m.axios);
  m.spotify._resetArtistGenresCache();
  jest.spyOn(m.spotify, 'getValidToken').mockResolvedValue('spotify-access-token');
  m.User.findById.mockResolvedValue(SPOTIFY_USER);
  // RA-2 (round 2): the cache write re-checks that the account still holds a Spotify token
  m.User.exists.mockResolvedValue({ _id: 'user-123' });
  m.MusicProfile.findOne.mockReturnValue(musicProfileQuery({
    userId: 'user-123', library: LIBRARY, lastAnalyzed: new Date('2026-07-01'),
    topGenres: TOP_GENRES, genreSet: ['pop'], knownArtistIds: [],
  }));
  m.MedicalProfile.findOne.mockResolvedValue(null);
  m.BiometricLog.find.mockReturnValue({ sort: () => ({ limit: () => Promise.resolve([]) }) });
  m.discoveryFetch.vectorDiscoveryFetch.mockImplementation(async () => [{ ...VECTOR_DISCO }]);
  m.featureRepo.getMany.mockResolvedValue(new Map());
  m.biosonic.translate.mockReturnValue({});
  m.baselines.peekBaselines.mockResolvedValue(null);
  m.sleepHistory.readNightHistory.mockResolvedValue([]);
  m.affectService.resolveAffect.mockResolvedValue(null);
  for (const k of ENV_KEYS) delete process.env[k];
}

// One generate run through the real handler. Returns the Spotify discovery request log, the full
// Spotify request log and what the run served.
async function run(m, trigger, st) {
  // CMP-590-1: spotify.js remembers a 404/403 from /recommendations for the process; each run here
  // starts as a fresh process would, so its request log is comparable with the others.
  m.spotify._resetRecommendationsCache();
  m.axios.get.mockClear();
  m.axios.post.mockClear();
  const s = socket();
  await m.handler.generateAndEmitPlaylist(s, trigger, st);
  const ready = readyOf(s);
  expect(ready).toBeDefined(); // the run served a playlist: a silent failure is not a pass
  return { log: discoveryRequests(m.axios).join('\n'), all: spotifyRequests(m.axios), ready };
}

beforeEach(() => {
  arrange(W);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const k of ENV_KEYS) delete process.env[k];
  groqPlan.playlistQueries = null;
});

describe.each([200, 403])('with /recommendations answering %i', (status) => {
  beforeEach(() => { fake.recommendationsStatus = status; });

  // A log that is identical across runs proves nothing if nothing was asked: every comparison
  // below first checks that discovery reached Spotify and that its tracks were served.
  function expectLive(r) {
    expect(r.log).not.toBe('');
    expect(r.log).toMatch(status === 200 ? /^\/recommendations /m : /^\/search .*"type":"track"/m);
    expect(r.ready.discovery).toBeGreaterThan(0);
    expect(r.log).not.toMatch(AUDIO_KEY);
  }

  // ── The heart-rate branch ──────────────────────────────────────────────────────────────────────

  describe('the heart-rate branch (RA-1: it reads the per-user cache and sends nothing)', () => {
    const heart = (hr, activity, extra = {}) => state({ stableHR: hr, latestActivity: activity, lastEmotionTaps: [], ...extra });
    // A filled cache, so every run below really serves discovery: a heart run that sent nothing
    // because it had nothing to serve would prove nothing.
    beforeEach(async () => {
      W.redis.__fake.store.clear();
      W.redis.getRedis.mockImplementation(() => W.redis.__fake);
      const { writeDiscoveryCandidates } = require('../app/services/discovery/discoveryCache');
      await writeDiscoveryCandidates('user-123', [1, 2, 3].map((i) => ({ ...track(`cached-${i}`), provider: 'spotify', artistIds: [], genres: ['pop'] })));
    });
    afterEach(() => W.redis.getRedis.mockImplementation(() => null));
    function expectServedFromCache(r) {
      expect(r.log).toBe('');
      expect(r.ready.discovery).toBeGreaterThan(0);
    }

    it('sends no request at heart rate 50, 95 and 180, whatever the watch detected', async () => {
      for (const [hr, act] of [[50, 'resting'], [95, 'walking'], [180, 'running'], [130, null]]) expectServedFromCache(await run(W, 'biometric', heart(hr, act)));
    });

    it('sends none when a baseline ratio, a state label or band-aware targets steer the band', async () => {
      W.baselines.peekBaselines.mockResolvedValue({ rhrMedian: 50 }); // ratio 2.0 → peak
      expectServedFromCache(await run(W, 'biometric', heart(100, 'walking')));

      process.env.DISCOVERY_BAND_AWARE = 'true';
      W.biosonic.translate.mockReturnValue({ stateId: 'exertion', bpmCenter: 160, bpmWidth: 200, energyFloor: 0, energyCeiling: 1, confidence: 0.9 });
      expectServedFromCache(await run(W, 'biometric', heart(100, 'walking')));

      W.biosonic.translate.mockReturnValue({ stateId: 'stress', bpmCenter: 70, bpmWidth: 200, energyFloor: 0, energyCeiling: 1, confidence: 0.9 });
      expectServedFromCache(await run(W, 'biometric', heart(100, 'walking')));
    });

    it('sends none with the W4-016 kill switch on', async () => {
      process.env.WAVE4_LLM_BAND_FROM_STATE_DISABLED = 'true';
      W.baselines.peekBaselines.mockResolvedValue({ rhrMedian: 50 });
      expectServedFromCache(await run(W, 'biometric', heart(60, 'resting')));
    });

    // DEC-208 (2026-12-17): the heart rate no longer moves the served params either: 50 and 180 bpm serve
    // the same params, and neither sends a request.
    it('the served params no longer follow the heart rate: 50 and 180 bpm serve the same params', async () => {
      const low  = await run(W, 'biometric', heart(50, 'resting'));
      const high = await run(W, 'biometric', heart(180, 'running'));
      expect(high.ready.params).toEqual(low.ready.params);
      expect(low.log).toBe('');
      expect(high.log).toBe('');
    });
  });

  // ── The emotion branch ─────────────────────────────────────────────────────────────────────────

  describe('the emotion branch', () => {
    it('sends a byte-identical log across heart rates, stored health and band-aware targets', async () => {
      const plain = await run(W, 'emotion', state());
      expectLive(plain);
      expect(plain.log).toMatch(/"type":"playlist"/); // the mood's vibe-playlist sourcing ran

      const hrs = [];
      for (const hr of [50, 180]) hrs.push(await run(W, 'emotion', state({ stableHR: hr, latestActivity: 'running' })));

      W.MedicalProfile.findOne.mockResolvedValue(HEALTH_PROFILE);
      const stored = await run(W, 'emotion', state({ stableHR: 150 }));

      process.env.DISCOVERY_BAND_AWARE = 'true';
      W.biosonic.translate.mockReturnValue({ stateId: 'exertion', bpmCenter: 160, bpmWidth: 200, energyFloor: 0, energyCeiling: 1, confidence: 0.9 });
      const banded = await run(W, 'emotion', state({ stableHR: 150 }));

      for (const r of [...hrs, stored, banded]) expect(r.log).toBe(plain.log);
    });

    // DEC-208: stored vitals and a held heart rate move neither the query nor the served targets now.
    it('stored vitals and a held heart rate move neither the served targets nor the log', async () => {
      const plain = await run(W, 'emotion', state());
      W.MedicalProfile.findOne.mockResolvedValue(HEALTH_PROFILE);
      const held = await run(W, 'emotion', state({ stableHR: 180 }));
      expect(held.ready.params).toEqual(plain.ready.params);
      expect(held.log).toBe(plain.log);
      expect(W.MedicalProfile.findOne).not.toHaveBeenCalled();
    });

    // The lexicon's sleep row: its words, its phrases, and notes that reach it through them.
    const SLEEP_NOTES = [
      'sleep', 'sleeping', 'bedtime', 'bed', 'wind down', 'winding down', 'before bed',
      "can't sleep", 'music before bed', 'getting ready for bed', 'help me sleep tonight',
    ];

    it.each(SLEEP_NOTES)('note %p, no chip: the log is byte-identical to an empty note\'s', async (note) => {
      const empty = await run(W, 'emotion', state());
      const sleep = await run(W, 'emotion', state({ lastTextPrompt: note }));
      expectLive(empty);
      expect(sleep.log).toBe(empty.log);
    });

    it('"calm music before bed" sends what "calm music" sends', async () => {
      const calm = await run(W, 'emotion', state({ lastTextPrompt: 'calm music' }));
      const calmBeforeBed = await run(W, 'emotion', state({ lastTextPrompt: 'calm music before bed' }));
      expectLive(calm);
      expect(calmBeforeBed.log).toBe(calm.log);
    });

    // R-24 (2026-12-17): the note never reaches a set, sleep or not: it moves neither the params nor the query.
    it.each(['music before bed', 'something energetic'])('note %p moves neither the served params nor the log', async (note) => {
      const empty = await run(W, 'emotion', state());
      const noted = await run(W, 'emotion', state({ lastTextPrompt: note }));
      expectLive(empty);
      expect(noted.ready.params).toEqual(empty.ready.params);
      expect(noted.log).toBe(empty.log);
    });
  });

  // ── Vector discovery, and a caller that forgets the query ──────────────────────────────────────

  it('VECTOR_DISCOVERY=true: no Spotify discovery request on either branch, and the heart rate moves no params (DEC-208)', async () => {
    process.env.VECTOR_DISCOVERY = 'true';
    const heartLow  = await run(W, 'biometric', state({ stableHR: 50, latestActivity: 'resting', lastEmotionTaps: [] }));
    const heartHigh = await run(W, 'biometric', state({ stableHR: 180, latestActivity: 'running', lastEmotionTaps: [] }));
    const mood      = await run(W, 'emotion', state({ lastTextPrompt: 'music before bed' }));
    for (const r of [heartLow, heartHigh, mood]) {
      expect(r.log).toBe('');
      expect(r.ready.discovery).toBeGreaterThan(0); // the vector corpus served: the run was live
    }
    const aiParams = W.discoveryFetch.vectorDiscoveryFetch.mock.calls.map(([a]) => a.aiParams.target_bpm);
    expect(aiParams).toHaveLength(3);
    expect(aiParams[1]).toBe(aiParams[0]);
  });

  it('every request of every run carries no target_*, min_* or max_* key', async () => {
    const lines = [];
    for (const st of [
      ['biometric', state({ stableHR: 180, latestActivity: 'running', lastEmotionTaps: [] })],
      ['emotion', state({ stableHR: 50, lastTextPrompt: 'calm music before bed' })],
    ]) lines.push(...(await run(W, ...st)).all);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(l).not.toMatch(AUDIO_KEY);
  });
});

// ── RA-1: the heart-rate branch never sends a discovery request ─────────────────────────────────
// BE-231 RA-1 (the owner's ruling of 2026-11-22: a per-user cache; decoupling the discovery request
// alone closes RA-1). A run a sustained heart-rate change triggers used to send Spotify a discovery
// request under the user's token, so the request's timing (and its fixed shape) told Spotify when
// the heart rate moved. Now the heart-rate branch reads `disc:bio:<userId>` only, and that cache is
// refreshed only by what the user does: opening a live session, and the emotion branch's own runs.
// The Redis here is the stateful fake above, so the cache really is written and read back.

describe.each([200, 403])('RA-1, with /recommendations answering %i: the heart-rate branch sends Spotify no discovery request', (status) => {
  const KEY = 'disc:bio:user-123';
  const redisFake = W.redis.__fake;
  const HRS = [50, 65, 80, 95, 110, 125, 140, 155, 170, 180];
  const ACTIVITY = (hr) => (hr < 80 ? 'resting' : hr < 125 ? 'walking' : 'running');
  const heart = (hr) => state({ stableHR: hr, latestActivity: ACTIVITY(hr), lastEmotionTaps: [] });
  let fetchVibe;
  let n = 0;

  beforeEach(() => {
    fake.recommendationsStatus = status;
    redisFake.store.clear();
    W.redis.getRedis.mockImplementation(() => redisFake);
    fetchVibe = jest.spyOn(W.spotify, 'fetchVibeDiscovery');
  });
  afterEach(() => {
    W.redis.getRedis.mockImplementation(() => null);
    W.handler._resetDebounceState();
  });

  const cachedIds = () => (redisFake.store.has(KEY) ? JSON.parse(redisFake.store.get(KEY).value).tracks.map((t) => t.id) : []);
  const servedDiscoveryIds = (ready) => ready.tracks.filter((t) => t.receipt?.label === 'New discovery').map((t) => t.id);

  // A socket with its handlers registered the way socket.io does; `held` is what the socket already
  // holds when the user opens the live session (a heart rate from earlier readings, say).
  function connect(m, held = {}) {
    const handlers = {};
    const s = { id: `socket-open-${++n}`, data: { user: { _id: 'user-123' } }, emit: jest.fn(), on: (e, fn) => { handlers[e] = fn; } };
    m.handler.registerBiometricHandler(s);
    handlers.emotion_update({ taps: [] }); // the socket's state exists (live_mode no longer creates it)
    Object.assign(m.handler._debounceMap.get(s.id), held);
    return {
      async liveMode(enabled) {
        m.axios.get.mockClear();
        handlers.live_mode({ enabled });
        await m.handler._settleDiscoveryRefreshes();
        return discoveryRequests(m.axios).join('\n');
      },
    };
  }

  it('ten heart-triggered runs at 50 to 180 bpm inside the window send no discovery request, and each still serves', async () => {
    for (const hr of HRS) {
      const r = await run(W, 'biometric', heart(hr));
      expect(r.log).toBe('');
      expect(r.ready.tracks.length).toBeGreaterThan(0); // the familiar ladder filled it
    }
    for (const trigger of ['heart', 'skip_loop']) expect((await run(W, trigger, heart(120))).log).toBe('');
    expect(fetchVibe).not.toHaveBeenCalled();
    expect(redisFake.store.has(KEY)).toBe(false); // and no heart run filled the cache
  });

  // DEC-208 / R-02 (2026-12-17): Live mode and its session-open refresh are deleted. Opening a live session,
  // whatever the socket holds, sends nothing and fills nothing; the cache is filled only by the emotion runs.
  it('opening a live session, on and off and on, with any heart rate held, sends nothing and caches nothing', async () => {
    for (const hr of [null, 50, 180]) {
      const c = connect(W, { stableHR: hr, latestActivity: hr ? ACTIVITY(hr) : null });
      expect(await c.liveMode(true)).toBe('');
      expect(await c.liveMode(false)).toBe('');
      expect(await c.liveMode(true)).toBe('');
    }
    expect(fetchVibe).not.toHaveBeenCalled();
    expect(W.spotify.getValidToken).not.toHaveBeenCalled();
    expect(redisFake.store.has(KEY)).toBe(false);
  });

  it('an emotion run sends the request it sent without the cache, and refreshes the cache with its candidates', async () => {
    W.redis.getRedis.mockImplementation(() => null);
    const without = await run(W, 'emotion', state());
    W.redis.getRedis.mockImplementation(() => redisFake);
    const withCache = await run(W, 'emotion', state());
    expect(without.log).not.toBe('');
    expect(withCache.log).toBe(without.log);
    const cached = cachedIds();
    expect(cached.length).toBeGreaterThan(0);
    for (const id of servedDiscoveryIds(withCache.ready)) expect(cached).toContain(id);

    // and the heart run that follows serves them with no request of its own
    const after = await run(W, 'biometric', heart(150));
    expect(after.log).toBe('');
    expect(after.ready.discovery).toBeGreaterThan(0);
  });

  // RA-2 (round 2): the emotion port writes after a slow fetch; a Spotify disconnect's purge that lands
  // inside that window must not be undone by the write. The purge is the REAL strict registry purge.
  it("a Spotify disconnect that lands while an emotion run's fetch is out leaves no disc:bio key", async () => {
    const { purgeUserKeysStrict } = require('../app/utils/userRedisPurge');
    let release;
    fake.hold = { promise: new Promise((r) => { release = r; }) };
    try {
      const s = socket();
      const running = W.handler.generateAndEmitPlaylist(s, 'emotion', state());
      while (spotifyRequests(W.axios).length === 0) await new Promise((r) => setImmediate(r)); // a request is out
      W.User.exists.mockResolvedValue(null); // the disconnect cleared the token...
      await purgeUserKeysStrict('user-123'); // ...and purged the user's keys
      fake.hold = null;
      release();
      await running;
      expect(readyOf(s)).toBeDefined(); // the run still served
      expect(redisFake.store.has(KEY)).toBe(false);
      expect(W.User.exists).toHaveBeenCalledWith(expect.objectContaining({ _id: 'user-123' }));
    } finally {
      fake.hold = null;
      if (release) release();
    }
  });

});

// ── The query against a prompt-sensitive model ───────────────────────────────────────────────────
// The fake Groq above answers the same PARAMS whatever it is asked, so a sleep intent that re-entered
// the prompt would change nothing it returns, and an equality of two queries could hold vacuously.
// Here the model's answer is a function of the prompt itself (a sha256 of it picks the genres, a
// keyword carrying the digest, and the tempo), so two queries are equal only if the two prompts were.
// The generation core runs for real; fetchTracks records the DiscoveryQuery it is handed.

describe('the DiscoveryQuery against a prompt-sensitive model (RA-2)', () => {
  const GENRE_POOL   = ['ambient', 'jazz', 'folk', 'classical', 'soul', 'lo-fi', 'indie', 'pop'];
  const KEYWORD_POOL = ['dreamy', 'warm', 'airy', 'bright', 'dusky', 'gentle', 'lush', 'sparse'];
  const PROFILE = { topGenres: TOP_GENRES, tempoBaseline: 110, energy: 0.5, valence: 0.5, acousticness: 0.4 };
  const prompts = [];

  function installPromptSensitiveGroq(axios) {
    axios.post.mockImplementation(async (url, body) => {
      if (String(url).startsWith(SPOTIFY_API)) throw new Error(`unexpected Spotify POST ${url}`);
      const prompt = body.messages[0].content;
      prompts.push(prompt);
      const h = crypto.createHash('sha256').update(prompt).digest();
      const answer = {
        target_bpm: 60 + (h[0] % 120), target_energy: (h[1] % 100) / 100,
        target_valence: (h[2] % 100) / 100, target_acousticness: (h[3] % 100) / 100,
        seed_artists: [],
        seed_genres: [GENRE_POOL[h[4] % 8], GENRE_POOL[(h[5] % 7 + 1 + h[4]) % 8]],
        mood_keywords: [`p-${h.toString('hex').slice(0, 8)}`, KEYWORD_POOL[h[6] % 8]],
      };
      return { status: 200, data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] } };
    });
  }

  beforeEach(() => {
    prompts.length = 0;
    installPromptSensitiveGroq(W.axios);
  });

  // One real generation run; returns the query the provider would be handed and the local params.
  // DEC-208 / DEC-215 (2026-12-17): the build takes taps, a chosen context and styles only. A note and stored
  // vitals are passed anyway, the way an old caller would, to prove they are dropped unread. `live`: the
  // model's answer reaches the query, which it does with no taps, or with taps and a chosen context (merge);
  // taps with no context are the strict mode, whose lists come from the mood descriptor alone.
  async function gen({ taps = [], note = null, ctx = null, contextKey = null, live = true } = {}) {
    const fetchTracks = jest.fn(async () => []);
    const { params } = await W.engine.buildEmotionPlaylist({
      musicProfile: PROFILE, emotionTaps: taps, textPrompt: note, contextKey, activity: null, biometricContext: ctx, fetchTracks,
    });
    expect(fetchTracks).toHaveBeenCalledTimes(1);
    const query = fetchTracks.mock.calls[0][1];
    expect(query).toBeDefined();
    expect(query.mood_keywords.some((k) => k.startsWith('p-'))).toBe(live);
    return { query: JSON.stringify(query), params };
  }

  it('control: the fake is prompt-sensitive, and a chosen-context change changes the query', async () => {
    const resting = await gen({ taps: CALM, contextKey: 'resting' });
    const running = await gen({ taps: CALM, contextKey: 'running' });
    expect(running.query).not.toBe(resting.query);
    const walking   = await gen({ contextKey: 'walking' });
    const commuting = await gen({ contextKey: 'commuting' });
    expect(commuting.query).not.toBe(walking.query);
    expect(new Set(prompts).size).toBe(4);
  });

  const NOTES = ['calm music', 'calm music before bed', 'help me sleep tonight', 'music before bed', 'winding down', "can't sleep", 'going for a run tonight'];

  it.each(NOTES)('R-24: note %p moves neither the query nor the params, with no mood, a mood, and a mood with a context', async (note) => {
    for (const [taps, contextKey, live] of [[[], null, true], [CALM, null, false], [CALM, 'resting', true]]) {
      const none  = await gen({ taps, contextKey, live });
      const noted = await gen({ taps, contextKey, live, note });
      expect(noted.query).toBe(none.query);
      expect(noted.params).toEqual(none.params);
    }
  });

  // BE-261 (SEC-293-1 on #293) pinned a sleep word beside a relaxing word. R-24 makes it total: no pair of
  // the lexicon's relaxing and sleep rows, in either order, reaches the build.
  const { _ACTIVITY_LEXICON } = require('../app/services/moodDescriptors');
  const rowOf = (activity) => _ACTIVITY_LEXICON.find((r) => r.activity === activity);
  const SLEEP_TERMS = [...rowOf('sleep').words, ...rowOf('sleep').phrases];
  const RELAX_PAIRS = rowOf('relaxing').words.flatMap((r) => SLEEP_TERMS.map((s) => [r, s]));

  it.each(RELAX_PAIRS)('BE-261 / R-24: %p with %p hands the provider what no note does, with and without a mood', async (relax, sleep) => {
    for (const [taps, live] of [[[], true], [CALM, false]]) {
      const none   = await gen({ taps, live });
      const after  = await gen({ taps, live, note: `${relax} ${sleep}` });
      const before = await gen({ taps, live, note: `${sleep} ${relax}` });
      expect(after.query).toBe(none.query);
      expect(before.query).toBe(none.query);
      expect(after.params).toEqual(none.params);
    }
  });

  it.each(RELAX_PAIRS)('BE-261: %p with %p, through the real handler: the Spotify log is the relaxing word\'s own', async (relax, sleep) => {
    fake.recommendationsStatus = 200;
    const alone = await run(W, 'emotion', state({ lastTextPrompt: relax }));
    const both  = await run(W, 'emotion', state({ lastTextPrompt: `${relax} ${sleep}` }));
    expect(alone.log).not.toBe('');
    expect(alone.ready.discovery).toBeGreaterThan(0);
    expect(both.log).toBe(alone.log);
    expect(both.ready.params.tempo_category).toBe('resting');
  });

  it.each([
    ['a mood and a chosen context (merge)', CALM, 'resting', true],
    ['a mood, no context (strict)', CALM, null, false],
    ['no mood, no context', [], null, true],
    ['no mood, a chosen context', [], 'walking', true],
  ])('DEC-208: stored vitals move neither the query nor the local params: %s', async (_name, taps, contextKey, live) => {
    const none = await gen({ taps, contextKey, live });
    const low  = await gen({ taps, contextKey, live, ctx: { heartRate: 50 } });
    const high = await gen({ taps, contextKey, live, ctx: { heartRate: 180, hrRatio: 2 } });
    expect(low.query).toBe(none.query);
    expect(high.query).toBe(none.query);
    expect(low.params).toEqual(none.params);
    expect(high.params).toEqual(none.params);
  });
});

// ── spotify.fetchVibeDiscovery itself: no query, no request ─────────────────────────────────────

describe('spotify.fetchVibeDiscovery fails closed', () => {
  it.each([
    ['no query', undefined],
    ['a null query', null],
    ['targets only', { target_bpm: 151, target_energy: 0.9, target_acousticness: 0.1, tempo_category: 'peak' }],
    ['inherited lists only', Object.create({ seed_genres: ['pop'], playlist_queries: ['beast mode'] })],
  ])('%s → no request and no tracks', async (_name, query) => {
    for (const status of [200, 403]) {
      fake.recommendationsStatus = status;
      W.axios.get.mockClear();
      expect(await W.spotify.fetchVibeDiscovery('tok', query, { limit: 10 })).toEqual([]);
      expect(W.axios.get).not.toHaveBeenCalled();
    }
  });

  it('a query with targets beside its lists sends the lists only', async () => {
    for (const status of [200, 403]) {
      fake.recommendationsStatus = status;
      W.axios.get.mockClear();
      await W.spotify.fetchVibeDiscovery('tok', { seed_genres: ['pop'], mood_keywords: ['calm'], target_bpm: 88, target_energy: 0.2 }, { limit: 10 });
      const log = discoveryRequests(W.axios);
      expect(log.length).toBeGreaterThan(0);
      for (const l of log) expect(l).not.toMatch(AUDIO_KEY);
    }
  });
});

// ── The handler's Spotify closure, called without a query ────────────────────────────────────────
// An isolated module graph whose generation core forgets the second argument — the mistake the
// positional contract exists to catch. The closure must send nothing, and the run must still serve.

describe('the handler\'s Spotify closure fails closed without a query', () => {
  let iso;
  beforeAll(() => {
    jest.isolateModules(() => {
      jest.doMock('../app/services/geminiEngine', () => {
        const forgetful = async ({ fetchTracks }) => {
          const params = { ...PARAMS, seed_genres: ['pop'], playlist_queries: ['peaceful piano'], target_bpm: 151 };
          return { params, tracks: await fetchTracks(params) };
        };
        return { buildEmotionPlaylist: forgetful, adjustBiometricPlaylist: forgetful, inferArtistGenres: async () => ({}) };
      });
      iso = loadWorld();
    });
    jest.dontMock('../app/services/geminiEngine');
  });
  beforeEach(() => arrange(iso));

  it.each([200, 403])('with /recommendations answering %i: no Spotify discovery request on either branch', async (status) => {
    fake.recommendationsStatus = status;
    const heart = await run(iso, 'biometric', state({ stableHR: 180, latestActivity: 'running', lastEmotionTaps: [] }));
    const mood  = await run(iso, 'emotion', state());
    expect(heart.log).toBe('');
    expect(mood.log).toBe('');
  });

  it('control: the same forgetful core with VECTOR_DISCOVERY=true still reaches the vector port', async () => {
    process.env.VECTOR_DISCOVERY = 'true';
    await run(iso, 'emotion', state());
    expect(iso.discoveryFetch.vectorDiscoveryFetch).toHaveBeenCalledTimes(1);
  });
});

// ── RA-2: vibe-playlist sourcing on the current API ─────────────────────────────────────────────
// The fake serves /playlists/{id}/items in the `item` shape and answers 403 on the removed /tracks,
// as Spotify does since February 2026. A run whose model answer carries playlist_queries must read
// /items, send no audio target, and serve a playlist track.

describe('RA-2 · vibe-playlist sourcing reads /playlists/{id}/items', () => {
  it.each([200, 403])('with /recommendations answering %i: the emotion branch reads /items and serves a playlist track', async (status) => {
    fake.recommendationsStatus = status;
    groqPlan.playlistQueries = ['peaceful piano'];
    const r = await run(W, 'emotion', state());
    expect(r.all.some((l) => /^\/playlists\/pl-[0-9a-f]+\/items /.test(l))).toBe(true);
    expect(r.all.some((l) => /^\/playlists\/[^/]+\/tracks/.test(l))).toBe(false);
    for (const l of r.all) expect(l).not.toMatch(AUDIO_KEY);
    expect(JSON.stringify(r.ready.tracks)).toMatch(/"title":"Track p-pl-[0-9a-f]+-\d"/);
  });
});
