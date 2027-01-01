'use strict';

// BE-661 — a listener with an EMPTY library got an EMPTY playlist ("try again") from the third build on.
//
// The mechanism, reproduced here on the real units (no stub stands in for the engine, the selection
// pipeline or the Spotify adapter):
//   * geminiEngine caches the AI params by md5(prompt) for 24 h, so the same taps give the same params,
//     the same playlist_queries, and so the same 60 discovery candidates;
//   * 50 of the 60 are served by build 1 and the other 10 by build 2, so by build 3 the whole pool sits in
//     the serve window (ledger.hardExcluded) and the L4 last resort replays FAMILIAR tracks only;
//   * library=0, so nothing is left: `[selection.v2] pool=60 ... filtered=0 relax=2`, then EMPTY.
//
// The fix is bounded: when selection comes back under MIN_FILL with no familiar track in it, the generation
// fetches discovery ONCE more, telling the source which tracks the window already holds, and selects again.
// The window still applies to whatever the second fetch returns. BE-930 (rehearsal R-7) changed what happens when that brings nothing either: an
// old song beats an error screen, so the songs served longest ago are played again, never the set just played while anything older exists.

process.env.NODE_ENV = 'test';
process.env.LLM_API_KEY = 'test-llm-key';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';
delete process.env.GROQ_API_KEY;

jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));
jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(), createConnection: jest.fn() }));
jest.mock('../app/services/vector/vectorIndex', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()),
  upsertMany: jest.fn().mockResolvedValue({ upserted: 0 }),
  queryNear: jest.fn().mockResolvedValue([]),
  use: jest.fn(),
}));
jest.mock('../app/repositories/audioFeatureRepo', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()),
  upsertMany: jest.fn(),
  missingKeys: jest.fn(),
}));
// A stateful ledger with the real window semantics: a serve is remembered under its canonicalKey and
// hardExcluded answers every key served inside the last LEDGER_GLOBAL_EXCLUDE_HOURS (default 8).
jest.mock('../app/services/ledger/serveLedger', () => {
  const rows = [];
  const HOUR = 3_600_000;
  return {
    __rows: rows,
    recordServes: jest.fn(async ({ userId, entries = [] }, now = Date.now()) => {
      for (const e of entries) if (e?.canonicalKey) rows.push({ userId, key: e.canonicalKey, at: now });
      return { recorded: entries.length };
    }),
    hardExcluded: jest.fn(async (userId, now = Date.now()) =>
      new Set(rows.filter((r) => r.userId === userId && r.at >= now - 8 * HOUR).map((r) => r.key))),
    moodExcluded: jest.fn().mockResolvedValue(new Set()),
    getExposure: jest.fn().mockResolvedValue(new Map()),
    // BE-930: the same rows, read for the replay: when each song was last served, and when the newest build (10 songs or more at one time) was
    lastServed: jest.fn(async (userId) => {
      const at = new Map();
      const perTime = new Map();
      for (const r of rows.filter((x) => x.userId === userId)) { at.set(r.key, Math.max(at.get(r.key) ?? r.at, r.at)); perTime.set(r.at, (perTime.get(r.at) ?? 0) + 1); }
      const builds = [...perTime].filter(([, n]) => n >= 10).map(([t]) => t);
      return { at, lastSetFrom: builds.length ? Math.max(...builds) : null };
    }),
  };
});

const axios = require('axios');
const { getRedis } = require('../app/config/redis');
const ledger = require('../app/services/ledger/serveLedger');
const spotify = require('../app/services/spotify');
const { canonicalKey } = require('../app/services/identity/trackIdentity');
const { buildEmotionPlaylist } = require('../app/services/geminiEngine');
const { generateV2 } = require('../app/services/generation/orchestrator');

const USER = 'user-empty-library';
const TAPS = [{ x: 0.5, y: 0.5 }];
const LLM_PARAMS = {
  target_bpm: 120, target_energy: 0.6, target_valence: 0.6,
  target_acousticness: 0.2, seed_artists: [], seed_genres: ['electronic'],
};
const TARGETS = { bpmCenter: 120, bpmWidth: 40, energyFloor: 0.2, energyCeiling: 0.9, valenceTarget: 0.6, confidence: 1 };
const PLAYLISTS = 6;
const PER_PLAYLIST = 60;

// A fake Spotify with real behaviour: playlist search returns the same playlists for any query (the
// SAME queries give the SAME results, which is the point), and each playlist answers its own 60 tracks.
// A Spotify track id is 22 base-62 characters (RA-15: the sink refuses any other), so the fixtures carry real-shaped ids.
const idOf = (p, n) => `P${p}T${n}`.padEnd(22, 'x');
const trackOf = (p, n) => ({
  id: idOf(p, n), uri: `spotify:track:${idOf(p, n)}`, name: `Song ${p}-${n}`,
  artists: [{ id: `a${p}`, name: `Artist ${p}` }],
});
function installFakeSpotify(calls) {
  axios.get.mockImplementation(async (url, cfg = {}) => {
    calls.push(url);
    if (url.endsWith('/search') && cfg.params?.type === 'playlist') {
      const items = Array.from({ length: PLAYLISTS }, (_, i) => ({ id: `pl${i + 1}`, owner: { id: 'someone' } }));
      return { data: { playlists: { items: items.slice(0, cfg.params.limit) } } };
    }
    const m = url.match(/\/playlists\/pl(\d+)\/items$/);
    if (m) {
      const p = Number(m[1]);
      return { data: { items: Array.from({ length: Math.min(PER_PLAYLIST, cfg.params.limit) }, (_, n) => ({ item: trackOf(p, n) })) } };
    }
    // /recommendations is dead (404 → search fallback); the track search finds nothing here.
    if (url.endsWith('/recommendations')) throw Object.assign(new Error('gone'), { response: { status: 404 } });
    return { data: { tracks: { items: [] } } };
  });
}

function memoryRedis() {
  const store = new Map();
  return {
    store,
    get: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    set: jest.fn(async (k, v) => { store.set(k, v); return 'OK'; }),
    setex: jest.fn(async (k, _ttl, v) => { store.set(k, v); return 'OK'; }),
  };
}

// What biometricHandler composes for a run, on the real units: the engine's own cached LLM step, the
// Spotify adapter as the discovery port, selection, and the serve record that follows a delivery.
// `skipServed` is the one piece of glue: the ledger's canonical keys, as a predicate over a raw track.
const skipServed = (exclude) => (t) => exclude.has(canonicalKey({ ...t, provider: t.provider ?? 'spotify' }));
async function build({ withRefresh = true, port: portOverride = null, onFetch = () => {} } = {}) {
  const port = portOverride ?? (async (_params, query, refresh) => {
    onFetch(refresh);
    return spotify.fetchVibeDiscovery('tok', query, {
      limit: 60,
      ...(refresh?.excludeCanonicalKeys ? { skip: skipServed(refresh.excludeCanonicalKeys) } : {}),
    });
  });
  const ai = await buildEmotionPlaylist({
    musicProfile: { library: [], topGenres: ['electronic'] }, emotionTaps: TAPS, fetchTracks: port,
  });
  const playlist = await generateV2({
    userId: USER, musicProfile: { library: [], lastAnalyzed: new Date('2026-07-01') },
    moodKey: 'emotion:test', provider: 'spotify', aiParams: ai.params,
    discoveryTracks: ai.tracks, targets: TARGETS,
    ...(withRefresh
      ? { refreshDiscovery: ({ excludeCanonicalKeys }) => port(ai.params, ai.query, { excludeCanonicalKeys }) }
      : {}),
  });
  // The serve record the handler writes after a delivery, so the next build sees this one's window.
  await ledger.recordServes({ userId: USER, entries: playlist.merged.map((t) => ({ canonicalKey: t.canonicalKey })) });
  return { ai, playlist, ids: playlist.merged.map((t) => t.id) };
}

let httpCalls;
let llmCalls;
beforeEach(() => {
  jest.clearAllMocks();
  ledger.__rows.length = 0;
  httpCalls = [];
  llmCalls = 0;
  getRedis.mockReturnValue(memoryRedis());
  axios.post.mockImplementation(async () => {
    llmCalls += 1;
    return { status: 200, data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(LLM_PARAMS) } }] } };
  });
  installFakeSpotify(httpCalls);
});

describe('BE-661: an empty-library listener keeps getting a playlist across builds', () => {
  it('without a refresh port, build 3 has the whole pool in the serve window: the oldest served are played again (BE-930; it was EMPTY)', async () => {
    const b1 = await build({ withRefresh: false });
    const b2 = await build({ withRefresh: false });
    const b3 = await build({ withRefresh: false });

    expect(b1.ids).toHaveLength(50);
    expect(b2.ids).toHaveLength(10);
    expect(llmCalls).toBe(1); // the params came from the 24 h cache on builds 2 and 3: the same queries every time
    expect(b3.playlist.telemetry).toEqual(expect.objectContaining({ poolSize: 60, afterFilters: 0, relaxLevel: 5, held: 60 }));
    // build 1's songs (the older set), none of build 2's (the set just played)
    expect(b3.ids).toHaveLength(50);
    expect(b3.ids.every((id) => b1.ids.includes(id))).toBe(true);
    expect(b3.ids.some((id) => b2.ids.includes(id))).toBe(false);
  });

  it('the engine hands back the health-free query it fetched with, so the refresh asks with the very same one', async () => {
    const port = jest.fn().mockResolvedValue([]);

    const ai = await buildEmotionPlaylist({ musicProfile: { library: [] }, emotionTaps: TAPS, fetchTracks: port });

    expect(ai.query).toBe(port.mock.calls[0][1]);
    expect(Object.keys(ai.query).sort()).toEqual(['mood_keywords', 'playlist_queries', 'seed_genres']);
    expect(llmCalls).toBe(1);
  });

  it('builds 3, 4 and 5 are non-empty: fresh candidates are fetched, and no served track is ever repeated', async () => {
    const served = new Set();
    for (let n = 1; n <= 5; n += 1) {
      const { ids } = await build();
      expect(ids.length).toBeGreaterThanOrEqual(10);
      for (const id of ids) {
        expect(served.has(id)).toBe(false); // never resurrect a served discovery track
        served.add(id);
      }
    }
    expect(llmCalls).toBe(1); // still ONE model call: the refresh asks the source again, never the model
  });

  it('is bounded: at most one extra discovery fetch per generation, none when the pool still has enough', async () => {
    const fetches = [];
    const onFetch = (refresh) => fetches.push(refresh ? 'refresh' : 'first');

    await build({ onFetch });                       // build 1: 50 of 60
    expect(fetches).toEqual(['first']);
    await build({ onFetch });                       // build 2: the other 10, not under MIN_FILL
    expect(fetches).toEqual(['first', 'first']);
    await build({ onFetch });                       // build 3: the window holds the pool → exactly one refresh
    expect(fetches).toEqual(['first', 'first', 'first', 'refresh']);
  });

  it('a source that keeps answering served tracks: after ONE refresh the longest-ago served are played again (BE-930), not the set just played', async () => {
    const b1 = await build();
    const b2 = await build();
    let refreshes = 0;
    const stuckPort = jest.fn(async (_p, query, refresh) => {
      if (refresh) refreshes += 1;
      return spotify.fetchVibeDiscovery('tok', query, { limit: 60 }); // ignores the exclusion: playlist 1 again
    });

    const b3 = await build({ port: stuckPort });

    expect(b3.ids).toHaveLength(50);
    expect(b3.ids.every((id) => b1.ids.includes(id))).toBe(true);
    expect(b3.ids.some((id) => b2.ids.includes(id))).toBe(false);
    expect(refreshes).toBe(1);
  });

  it('a refresh that throws is swallowed: generation does not fail, and the older songs are played again (BE-930)', async () => {
    const b1 = await build();
    await build();
    const failing = jest.fn(async (_p, query, refresh) => {
      if (refresh) throw new Error('spotify down');
      return spotify.fetchVibeDiscovery('tok', query, { limit: 60 });
    });

    const b3 = await build({ port: failing });

    expect(b3.ids).toHaveLength(50);
    expect(b3.ids.every((id) => b1.ids.includes(id))).toBe(true);
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it('a listener WITH a library is still never left empty (the familiar last resort, as before)', async () => {
    const library = Array.from({ length: 12 }, (_, i) => ({
      id: `L${i}`.padEnd(22, 'x'), provider: 'spotify', name: `Mine ${i}`, artist: `Me ${i}`, genres: ['pop'], affinity: 5, uri: `spotify:track:${`L${i}`.padEnd(22, 'x')}`,
    }));
    const port = jest.fn(async (_p, query) => spotify.fetchVibeDiscovery('tok', query, { limit: 60 }));
    const run = async () => {
      const ai = await buildEmotionPlaylist({ musicProfile: { library }, emotionTaps: TAPS, fetchTracks: port });
      const p = await generateV2({
        userId: USER, musicProfile: { library, lastAnalyzed: new Date('2026-07-01') }, moodKey: 'emotion:test',
        provider: 'spotify', aiParams: ai.params, discoveryTracks: ai.tracks, targets: TARGETS,
      });
      await ledger.recordServes({ userId: USER, entries: p.merged.map((t) => ({ canonicalKey: t.canonicalKey })) });
      return p;
    };
    for (let n = 0; n < 4; n += 1) {
      const p = await run();
      expect(p.merged.length).toBeGreaterThan(0);
    }
  });
});
