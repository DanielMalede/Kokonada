'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';
process.env.LLM_API_KEY = 'test-key-not-real';
process.env.LLM_MAX_RETRIES = '0'; // a 429 is not waited out here: the answer is the failure itself

// BE-669 (RA-18): the language model fails (an error, a 429, its time budget) and the person still gets a set. The real handler (set_start and
// request_playlist alike), the real model client, prompt, Spotify adapter and selection on a real Mongo; axios is the only fake. The model answers
// 500, 429 and never; each ends in a set built from Spotify by the mood's own parameters, and nothing of the person goes to Spotify beyond what the
// ordinary path sends. Only when Spotify has nothing is it today's honest error.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('axios');
const axios = require('axios');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const { idOf } = require('./helpers/tailFixtures');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const spotify = require('../app/services/spotify');
const vectorIndex = require('../app/services/vector/vectorIndex');
const tailReserve = require('../app/services/set/tailReserve');
const handler = require('../app/sockets/biometricHandler');
const User = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');

jest.setTimeout(120000);
let stop;
let asked;
let model; // how the model answers: '500' | '429' | 'never' | 'ok'
let spotifyEmpty;
let spotifyHung; // BE-905: a search that never answers
let hungModelAnswer; // the resolver of the one model request a 'hung' model holds
beforeAll(async () => {
  stop = await startMongo('kokonada_model_down');
  vectorIndex.use({ queryNear: async () => [], getMany: async () => new Map() });
});
afterAll(async () => { vectorIndex.use(null); await stop(); });
const httpError = (status) => Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, response: { status, data: {}, headers: {} } });
beforeEach(() => {
  live._resetMemory();
  spotify._resetProcessState();
  tailReserve.install();
  S.phones();
  // The automock keeps its calls from one test to the next: without this the control below counted every earlier test's model request (15 of them,
  // 3 failures x 5 tests, one request each since LLM_MAX_RETRIES is 0, plus its own: 16), not what the one build asked.
  axios.post.mockReset(); axios.get.mockReset(); axios.put.mockReset();
  axios.put.mockImplementation(async () => ({ data: {} }));
  asked = []; model = '500'; spotifyEmpty = false; spotifyHung = false; hungModelAnswer = null;
  for (const m of ['log', 'warn', 'error', 'info']) jest.spyOn(console, m).mockImplementation(() => {});
  axios.post.mockImplementation(async () => {
    if (model === '500') throw httpError(500);
    if (model === '429') throw httpError(429);
    if (model === 'never') return new Promise((resolve) => { hungModelAnswer = resolve; }); // held: a test may answer it late
    return { data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ target_bpm: 100, target_energy: 0.5, target_valence: 0.5, target_acousticness: 0.4, seed_artists: [], seed_genres: ['jazz'], mood_keywords: ['warm'], tempo_category: 'active' }) } }], usage: {} } };
  });
  axios.get.mockImplementation(async (url, { params = {} } = {}) => {
    const path = url.replace('https://api.spotify.com/v1', '');
    const pl = /\/playlists\/([^/]+)\/items/.exec(path)?.[1];
    if (pl) {
      asked.push({ kind: 'read', id: pl });
      const words = pl.replace(/_/g, '');
      return { data: { items: spotifyEmpty ? [] : Array.from({ length: 60 }, (_, i) => ({ item: { id: idOf(`${words}${i + 10}`), uri: `spotify:track:${idOf(`${words}${i + 10}`)}`, type: 'track', name: `Song ${words} ${i}`, artists: [{ id: `${words}a${i}`, name: `${words} artist ${i}` }] } })) } };
    }
    if (path === '/search' && params.type === 'playlist') {
      asked.push({ kind: 'search', q: params.q, params });
      if (spotifyHung) return new Promise(() => {});
      return { data: { playlists: { items: spotifyEmpty ? [] : [{ id: params.q.replace(/ /g, '_'), owner: { id: 'x' } }] } } };
    }
    if (path === '/artists') return { data: { artists: String(params.ids).split(',').map((id) => ({ id, genres: Number(/(\d+)$/.exec(id)?.[1] ?? 0) % 2 ? ['heavy metal'] : ['ambient'] })) } };
    return { data: { tracks: { items: [] } } };
  });
});
afterEach(async () => { await S.drain(); await tailReserve._drain(); handler._resetDebounceState(); jest.restoreAllMocks(); delete process.env.GENERATION_AI_BUDGET_MS; delete process.env.GENERATION_TIMEOUT_MS; delete process.env.GENERATION_MOOD_BUDGET_MS; delete process.env.VECTOR_DISCOVERY; require('../app/services/ledger/pendingWrites')._forget(); });

const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 10)); } };
let n = 0;
async function freshUser({ settled = false } = {}) {
  const { userId } = await makeUser();
  const user = await User.findById(userId);
  user.setToken('spotifyToken', { accessToken: 'tok', refreshToken: 'ref', expiresAt: Date.now() + 3_600_000 });
  user.set({ musicProvider: 'spotify', spotifySessionPlaylistId: 'pl', spotifyScopes: 'playlist-modify-private' });
  await user.save();
  await MusicProfile.create({ userId, library: [], topGenres: [], lastAnalyzed: new Date() });
  // A just-built profile is WARMING UP: its wall clock is a heartbeat and the ceiling is 180 s. A settled one has the ordinary 30 s clock (GENERATION_TIMEOUT_MS).
  if (settled) await MusicProfile.collection.updateOne({ userId: new (require('mongoose').Types.ObjectId)(String(userId)) }, { $set: { createdAt: new Date(Date.now() - 3 * 3_600_000) } });
  return userId;
}
const settle = (emitted) => until(() => emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));

async function buildSet({ styles = [], excludeStyles = [], variety = 'middle', onUser = null, settled = false } = {}) {
  const userId = await freshUser({ settled });
  if (onUser) onUser(userId);
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++n, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.35, y: 0.25 }], contextKey: null, lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect(s.ok).toBe(true);
  await live.update(engine.keyOf.pending(userId, s.setId), (p) => ({ ...p, plan: { ...p.plan, variety, styles, excludeStyles } }), 900);
  const emitted = [];
  const socket = { id: `down-${n}`, data: { user: { _id: userId }, wire: 3 }, on: () => {}, emit: (ev, p) => emitted.push([ev, p]) };
  await handler.startSetGeneration(socket, { setId: s.setId, reqId: n });
  await settle(emitted);
  return { emitted, ready: emitted.find(([ev]) => ev === 'playlist_ready')?.[1], error: emitted.find(([ev]) => ev === 'playlist_error')?.[1], userId, setId: s.setId };
}

async function requestPlaylist() {
  const userId = await freshUser();
  const emitted = [];
  const socket = { id: `req-${++n}`, data: { user: { _id: userId } }, on: () => {}, emit: (ev, p) => emitted.push([ev, p]) };
  const state = { stableHR: null, pendingHR: null, latestActivity: null, timer: null, consecutiveSkips: 0, lastEmotionTaps: [{ x: 0.35, y: 0.25 }], lastTextPrompt: '', lastActivity: null, lastReqId: n };
  await handler.generateAndEmitPlaylist(socket, 'emotion', state);
  await settle(emitted);
  return { ready: emitted.find(([ev]) => ev === 'playlist_ready')?.[1], error: emitted.find(([ev]) => ev === 'playlist_error')?.[1] };
}

const DOWNS = [['500', () => { model = '500'; }], ['429', () => { model = '429'; }], ['never answers (the budget)', () => { model = 'never'; process.env.GENERATION_AI_BUDGET_MS = '400'; }]];
const searchesOf = () => asked.filter((a) => a.kind === 'search').map((a) => a.q);

describe.each(DOWNS)('the model answers %s', (_name, arrange) => {
  test('set_start ends in a set from the ordinary Spotify search with the mood\'s own words, and no model chose a song', async () => {
    arrange();
    const r = await buildSet();
    expect(r.error).toBeUndefined();
    expect(r.ready.tracks).toHaveLength(50);
    expect(r.ready.fallback).toBeUndefined(); // an ordinary build: not the library ladder
    // the focus mood's own searches, as a middle step makes them (P-36): three of its four words and 1 read, so five requests are the most
    expect(searchesOf()).toEqual(['deep focus', 'instrumental study', 'concentration']);
    expect(asked.filter((a) => a.kind === 'read')).toHaveLength(1);
    // the receipt and the why line claim a mood and a tempo, never a model
    expect(JSON.stringify(r.ready)).not.toMatch(/\b(?:model|llm|groq|gemini|AI)\b/i);
    for (const t of r.ready.tracks) expect(t.receipt?.codes?.basis ?? 'mood').toBe('mood');
    // the pool and the reserve are the ordinary ones: the set can be pressed
    const pool = await live.get(engine.keyOf.pendingPool(r.userId, r.setId));
    expect(pool.tracks.length).toBeGreaterThanOrEqual(50);
    expect(axios.post).toHaveBeenCalled(); // the model was asked, and failed
  });

  test('request_playlist ends in a set too', async () => {
    arrange();
    const r = await requestPlaylist();
    expect(r.error).toBeUndefined();
    expect(r.ready.tracks.length).toBeGreaterThan(0);
    expect(r.ready.fallback).toBeUndefined();
    expect(searchesOf()).toEqual(['deep focus', 'instrumental study', 'concentration']);
  });

  test('the person\'s styles, exclusions and the step reach the music without the model', async () => {
    arrange();
    const r = await buildSet({ styles: ['isr', 'rock'], excludeStyles: ['metal'], variety: 'varied' });
    expect(r.error).toBeUndefined();
    for (const q of searchesOf()) expect(q).toMatch(/^(israeli|rock) /);
    expect(JSON.stringify(axios.get.mock.calls)).not.toMatch(/metal|exclude_styles|excludeStyles/);
    const pool = await live.get(engine.keyOf.pendingPool(r.userId, r.setId));
    for (const t of pool.tracks) expect(t.genres.join(' ')).not.toMatch(/metal/);
  });

  test('nothing about the person beyond the ordinary path: Spotify is sent search words, ids and a token, never a taste or a heart rate', async () => {
    arrange();
    await buildSet();
    const sent = JSON.stringify(axios.get.mock.calls.map(([u, c]) => [u, c?.params]));
    expect(sent).not.toMatch(/heart|\bbpm\b|\bhr\b|target_|taste|library|userId/i);
  });

  test('Spotify has nothing: today\'s honest error, and no song', async () => {
    arrange();
    spotifyEmpty = true;
    const r = await buildSet();
    expect(r.ready).toBeUndefined();
    expect(r.error).toMatchObject({ reason: 'EMPTY' });
  });
});

test('the model answers: the build is the one it always was (the control: the same searches, the model asked once)', async () => {
  model = 'ok';
  const r = await buildSet();
  expect(r.ready.tracks).toHaveLength(50);
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(searchesOf()).toEqual(['deep focus', 'instrumental study', 'concentration']);
});

// RA-327: the model is hung, the set is built without it, and THEN the model answers: its answer sends Spotify nothing. The model's request is
// held and answered by the test itself, after the set is out (the earlier version never answered, so it could not tell a late answer from no answer).
test('the hung model answers late: it sends Spotify nothing (one build, one set of requests)', async () => {
  model = 'never';
  process.env.GENERATION_AI_BUDGET_MS = '300';
  const r = await buildSet();
  expect(r.ready.tracks).toHaveLength(50);
  const before = asked.length;
  expect(typeof hungModelAnswer).toBe('function'); // the model was asked and is still holding its request
  hungModelAnswer({ data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ target_bpm: 100, target_energy: 0.5, target_valence: 0.5, target_acousticness: 0.4, seed_artists: [], seed_genres: ['jazz'], mood_keywords: ['late'], tempo_category: 'active' }) } }], usage: {} } });
  await new Promise((done) => setTimeout(done, 400));
  expect(asked.length).toBe(before); // nothing was asked of Spotify by the late answer
  expect(searchesOf()).toEqual(['deep focus', 'instrumental study', 'concentration']);
});

// RA-328: an ordinary error AFTER discovery began is Spotify's, not the model's: no second search starts from the mood's own words (it would repeat
// the same failure and double P-36's count). The model answers, the one Spotify discovery call fails with a 500, and it was called once.
// The adapter is told when its pass ends, so an extra read is never started too late to be of use.
test.each([
  ['the model\'s own search', 'ok', {}, 18_000],
  ['the mood-only search of a model that failed', '500', {}, 18_000],
  ['the mood-only search after a hung model on a short clock', 'never', { GENERATION_AI_BUDGET_MS: '300', GENERATION_TIMEOUT_MS: '8000' }, 5_000],
])('%s is handed the time its pass has left', async (_name, answers, env, most) => {
  model = answers;
  Object.assign(process.env, env);
  const real = spotify.fetchVibeDiscovery;
  const left = [];
  jest.spyOn(spotify, 'fetchVibeDiscovery').mockImplementation((token, query, opts) => { left.push(opts.deadlineAt - Date.now()); return real(token, query, opts); });
  await buildSet({ settled: true });
  expect(left.length).toBeGreaterThan(0);
  for (const ms of left) {
    expect(ms).toBeLessThanOrEqual(most);
    expect(ms).toBeGreaterThan(most - 3000);
  }
});

test('the model answers and Spotify fails: one discovery call, no second search from the mood\'s own words', async () => {
  model = 'ok';
  const send = jest.spyOn(spotify, 'fetchVibeDiscovery').mockRejectedValue(httpError(500));
  await buildSet();
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
  expect(searchesOf()).toEqual([]); // the mood-only build asked nothing of Spotify either
});

// RA-329: a ledger write that never ends and a hung model together. The ledger's own ceiling is raised here above the wall clock, so only
// the deadline handed down by the build can end the wait in time. The 8 s clock leaves the mood-only search its 2 s minimum (until 5 s).
test('a hung model and a ledger write that never ends: the set still arrives inside the wall clock (the ledger wait is capped at the time left)', async () => {
  model = 'never';
  process.env.GENERATION_AI_BUDGET_MS = '300';
  process.env.GENERATION_TIMEOUT_MS = '8000';
  const writes = require('../app/services/ledger/pendingWrites');
  const serveLedger = require('../app/services/ledger/serveLedger');
  serveLedger._setWriteWaitMs(10_000);
  try {
    const t0 = Date.now();
    // a settled profile: the 8 s wall clock applies to it (a warming-up one has the 180 s ceiling and would never read the cap)
    const r = await buildSet({ settled: true, onUser: (userId) => writes.track(userId, new Promise(() => {})) });
    const took = Date.now() - t0;
    expect(r.error).toBeUndefined();
    expect(r.ready.tracks).toHaveLength(50);
    expect(took).toBeGreaterThan(2000); // it did wait for the write: the case is not vacuous
    expect(took).toBeLessThan(7000);    // and the deadline, half of what was left, ended the wait
  } finally {
    serveLedger._setWriteWaitMs(3000);
    writes._forget();
  }
}, 45_000);

// BE-905: the mood-only build runs inside a bound of its own (GENERATION_MOOD_BUDGET_MS, 18 s by default), not the 180 s of a warming-up profile (the
// phone gives up at 180 s) and not the model's budget (which a short model budget, as in the cases above, would starve). Every profile here is a
// just-built one, so it IS warming up: the model fails at once and Spotify's search never answers; the person gets the honest answer at that bound.
test('a warming-up profile, a model error and a hung Spotify: cut at the step\'s budget, with today\'s honest error', async () => {
  model = '500';
  spotifyHung = true;
  process.env.GENERATION_MOOD_BUDGET_MS = '600'; // the mood-only build's own bound (BE-905), not the model's
  const t0 = Date.now();
  const r = await buildSet();
  expect(r.ready).toBeUndefined();
  expect(r.error).toMatchObject({ reason: 'EMPTY' });
  expect(Date.now() - t0).toBeLessThan(5000);
});
