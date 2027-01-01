'use strict';

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// One artist must not fill a set (7 of the next 10 songs on the phone). The limit was nowhere: the discovery pool was the first
// playlist of a mood, the selection had 60 songs for 50 places, and the line of a sloped set laid one playlist in a block.
// The real adapter, the real selection pipeline and the real press pick; axios is a stateful fake of Spotify.

jest.mock('axios');
jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => ({ insertMany: jest.fn(async (d) => d), find: jest.fn(() => ({ lean: async () => [] })) }));
jest.mock('../app/repositories/trackCatalogRepo', () => ({ getMany: async () => new Map() }));
jest.mock('../app/repositories/audioFeatureRepo', () => ({ getMany: jest.fn(async () => new Map()), upsertMany: jest.fn(), missingKeys: jest.fn() }));

const axios = require('axios');
const spotify = require('../app/services/spotify');
const vectorIndex = require('../app/services/vector/vectorIndex');
const { generateV2 } = require('../app/services/generation/orchestrator');
const { spaceArtists } = require('../app/services/selection/artistSpread');
const { pickTail } = require('../app/services/set/tailPick');
const { toDiscoveryQuery } = require('../app/services/discovery/discoveryQuery');
const P = require('../app/services/set/params');
const { many, poolOf, song } = require('./helpers/tailFixtures');

const NOW = Date.parse('2026-12-30T12:00:00Z');

// no stored embeddings: without this the pipeline waits for a database that is not there
vectorIndex.use({ queryNear: async () => [], getMany: async () => new Map() });

const nameOf = (t) => t.artists?.[0]?.name ?? t.artist;
const perArtist = (list) => list.reduce((m, t) => m.set(nameOf(t), (m.get(nameOf(t)) || 0) + 1), new Map());
const countOf = (list, a) => list.filter((t) => nameOf(t) === a).length;
/** Places where a song follows one by the same artist although a song of another artist was still to come. */
const needlessPairs = (list) => list.filter((t, i) => i > 0 && nameOf(t) === nameOf(list[i - 1]) && list.slice(i + 1).some((x) => nameOf(x) !== nameOf(t))).length;

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('the order', () => {
  const t = (id, artist, side = 0) => ({ id, artist, side });
  const list = (spec) => spec.split(' ').map((w, i) => t(`${w}${i}`, w.replace('-', ''), w.startsWith('-') ? -1 : 0));

  test('no two in a row by one artist while others are left, at most two of one artist in the first ten, and nothing lost', () => {
    const input = list('x x x x x x x a b c d e f g h i j k l');
    const out = spaceArtists(input);
    expect(needlessPairs(out)).toBe(0);
    expect(countOf(out.slice(0, 10), 'x')).toBe(2);
    expect(out.map((s) => s.id).sort()).toEqual(input.map((s) => s.id).sort());
  });

  test('a list that already keeps the rules is left as it is', () => {
    const input = list('a b c a b c d e f g h');
    expect(spaceArtists(input)).toEqual(input);
  });

  test('one artist is all there is: the list is served as it came', () => {
    const input = list('x x x x x x');
    expect(spaceArtists(input)).toEqual(input);
  });

  test('the limits loosen only when nothing else is left: every other song is placed before the artist\'s fifth', () => {
    const out = spaceArtists(list(`${'x '.repeat(20)}a b c d e f g h`.trim()));
    const fifth = out.map((s, i) => [s, i]).filter(([s]) => s.artist === 'x')[4][1];
    expect(out.slice(fifth).every((s) => s.artist === 'x')).toBe(true);
  });

  test('the line holds where it can: a place laid for the end mood takes an end song while the rules allow one', () => {
    const out = spaceArtists(list('a b c d -x -x -x -x -e -f'));
    expect(out.slice(0, 4).map((s) => s.side)).toEqual([0, 0, 0, 0]);
    expect(out.slice(4, 8).map((s) => s.artist)).toEqual(['x', 'e', 'x', 'f']);
  });
});

// The whole build as the handler runs it: the pool in Spotify's shape, the real selection, the line of a sloped set.
describe('a set', () => {
  const raw = (id, artist, side) => ({
    id, uri: `spotify:track:${id}`, provider: 'spotify', name: `Song ${id}`, artists: [{ id: `a-${artist}`, name: artist }],
    genres: [], isDiscovery: true, ...(side ? { side, level: 0.1 } : {}),
  });
  const build = async (discoveryTracks, over = {}) => (await generateV2({
    userId: 'u-spread', musicProfile: { library: [], lastAnalyzed: new Date(NOW) }, moodKey: 'focus', provider: 'spotify',
    aiParams: {}, targets: {}, discoveryTracks, k: 50, now: NOW, variety: 'middle', ...over,
  })).merged;
  const SLOPE = { side: -1, setLenMin: 40 };
  const sloped = () => [
    ...Array.from({ length: 30 }, (_, i) => raw(`s${i}`, `start ${i}`)),
    ...Array.from({ length: 30 }, (_, i) => raw(`e${i}`, 'one', -1)),
  ];

  // thirty songs of one artist the listener knows best, and sixty others
  const favoured = () => [...Array.from({ length: 30 }, (_, i) => ({ ...raw(`x${i}`, 'one'), affinity: 10 })), ...Array.from({ length: 60 }, (_, i) => raw(`o${i}`, `other ${i}`))];

  test('a softer set whose end mood is one artist: two of it in the first ten, never two in a row while others are left', async () => {
    const out = await build(sloped(), { slope: SLOPE });
    expect(out).toHaveLength(50);
    expect(countOf(out.slice(0, 10), 'one')).toBeLessThanOrEqual(2);
    expect(needlessPairs(out)).toBe(0);
    // the pool holds nothing else for the last places, so they are the one artist's: all thirty others come before its fifth song
    expect(countOf(out, 'one')).toBe(20);
    const fifth = out.map((t, i) => [t, i]).filter(([t]) => nameOf(t) === 'one')[4][1];
    expect(out.slice(fifth).filter((t) => nameOf(t) !== 'one')).toHaveLength(0);
  });

  test('enough other artists in the pool: at most four songs of one artist in the set', async () => {
    const pool = favoured();
    const out = await build(pool, { variety: 'very_close' }); // the step that would take them by score alone
    expect(out).toHaveLength(50);
    expect(countOf(out, 'one')).toBe(4);
    expect(countOf(out.slice(0, 10), 'one')).toBeLessThanOrEqual(2);
    expect(needlessPairs(out)).toBe(0);
  });

  test('a step with a smaller limit keeps its own', async () => {
    const pool = favoured();
    expect(countOf(await build(pool, { variety: 'very_varied' }), 'one')).toBeLessThanOrEqual(2);
  });

  test('not a set (no step): the build is as it was', async () => {
    expect(countOf(await build(favoured(), { variety: null }), 'one')).toBeGreaterThan(4);
  });
});

describe('the source: what the pool holds of one artist', () => {
  const Q = ['deep focus', 'instrumental study', 'concentration', 'focus flow'];
  const QUERY = toDiscoveryQuery({ seed_genres: ['ambient'], mood_keywords: ['calm'], playlist_queries: Q });
  const END = { side: -1, level: 0.1, query: 'ambient chill' };
  const item = (name, artist) => ({ item: { id: name, uri: `spotify:track:${name}`, type: 'track', name, artists: [{ id: `a-${artist}`, name: artist }] } });
  const distinct = (pl) => Array.from({ length: 100 }, (_, i) => item(`${pl}_${i}`, `${pl} artist ${i}`));
  const allOne = (pl) => Array.from({ length: 100 }, (_, i) => item(`${pl}_${i}`, 'one'));

  let asked;
  let playlists; // playlist id -> items; a playlist not named is 100 songs of 100 artists
  beforeEach(() => {
    spotify._resetProcessState();
    asked = []; playlists = {};
    axios.get.mockImplementation(async (url, { params = {} }) => {
      const pl = /\/playlists\/([^/]+)\/items/.exec(url)?.[1];
      if (pl) { asked.push(`read ${pl}`); return { data: { items: (playlists[pl] ?? distinct(pl)).slice(0, params.limit) } }; }
      if (params.type !== 'playlist') throw Object.assign(new Error('not asked here'), { response: { status: 404, headers: {} } });
      asked.push(`search ${params.q}`);
      const words = params.q.replace(/ /g, '_');
      return { data: { playlists: { items: [0, 1, 2].map((n) => ({ id: `${words}~${n}`, owner: { id: 'x' } })) } } };
    });
  });
  const fetch = (over = {}) => spotify.fetchVibeDiscovery('tok', QUERY, { limit: 60, variety: 'middle', ...over });
  const reads = () => asked.filter((r) => r.startsWith('read'));

  test('a softer set, the end\'s playlist all one artist: one more end playlist is read, inside the five requests', async () => {
    playlists = { 'ambient_chill~0': allOne('ambient_chill~0') };
    const pool = await fetch({ slope: END });
    expect(asked).toEqual([`search ${Q[0]}`, 'read deep_focus~0', 'search ambient chill', 'read ambient_chill~0', 'read ambient_chill~1']);
    expect(pool).toHaveLength(60);
    expect(countOf(pool, 'one')).toBeLessThanOrEqual(4);
    expect(pool.filter((t) => t.side === -1).length).toBeGreaterThanOrEqual(20);
  });

  test('the same when the start\'s playlist is the thin one', async () => {
    playlists = { 'deep_focus~0': allOne('deep_focus~0') };
    const pool = await fetch({ slope: END });
    expect(reads()).toEqual(['read deep_focus~0', 'read ambient_chill~0', 'read deep_focus~1']);
    expect(asked).toHaveLength(5);
    expect(countOf(pool, 'one')).toBeLessThanOrEqual(4);
    expect(pool.filter((t) => !t.side).length).toBeGreaterThanOrEqual(20);
  });

  test('a set that stays, the first playlist all one artist: the next one is read, inside the five requests', async () => {
    playlists = { 'deep_focus~0': allOne('deep_focus~0') };
    const pool = await fetch();
    expect(asked).toEqual([...Q.slice(0, 3).map((q) => `search ${q}`), 'read deep_focus~0', 'read deep_focus~1']);
    expect(pool).toHaveLength(60);
    expect(countOf(pool, 'one')).toBe(4);
  });

  test('all the playlists one artist: the pass stops at five requests, and the pool is still served full', async () => {
    for (const q of Q) for (let n = 0; n < 3; n += 1) { const id = `${q.replace(/ /g, '_')}~${n}`; playlists[id] = allOne(id); }
    const pool = await fetch();
    expect(reads()).toHaveLength(2);
    expect(asked).toHaveLength(5);
    expect(pool).toHaveLength(60);
  });

  test('a close set with a thin playlist reads another of those it found', async () => {
    playlists = { 'deep_focus~0': allOne('deep_focus~0') };
    const pool = await fetch({ variety: 'close' });
    expect(reads()).toEqual(['read deep_focus~0', 'read deep_focus~1']);
    expect(asked.length).toBeLessThanOrEqual(5);
    expect(countOf(pool, 'one')).toBeLessThanOrEqual(4);
  });

  test.each([
    ['a set that stays', {}, [...Q.map((q) => `search ${q}`), 'read deep_focus~0']],
    ['a close set', { variety: 'close' }, [`search ${Q[0]}`, 'read deep_focus~0']],
    ['a softer set', { slope: END }, [`search ${Q[0]}`, 'read deep_focus~0', 'search ambient chill', 'read ambient_chill~0']],
  ])('a refresh of %s with a thin playlist reads no extra one: it asks what it asked before the limits', async (_name, over, requests) => {
    playlists = { 'deep_focus~0': allOne('deep_focus~0') };
    await fetch({ skip: () => false, ...over });
    expect(asked).toEqual(requests);
  });

  test('the whole page of the same request is used: forty songs of one artist at the head give four of them', async () => {
    playlists = { 'deep_focus~0': [...allOne('deep_focus~0').slice(0, 40), ...distinct('deep_focus~0').slice(40)] };
    const pool = await fetch();
    expect(reads()).toEqual(['read deep_focus~0']);
    expect(asked.length).toBeLessThanOrEqual(5);
    expect(countOf(pool, 'one')).toBe(4);
  });

  test('a playlist of many artists: three searches and one read', async () => {
    await fetch();
    expect(asked).toEqual([...Q.slice(0, 3).map((q) => `search ${q}`), 'read deep_focus~0']);
  });

  test('three searches that find no playlist: the fourth words are searched, still inside five', async () => {
    const real = axios.get.getMockImplementation();
    axios.get.mockImplementation(async (url, cfg = {}) => {
      const r = await real(url, cfg);
      if (cfg.params?.type === 'playlist' && cfg.params.q !== Q[3]) return { data: { playlists: { items: [] } } };
      return r;
    });
    const pool = await fetch();
    expect(asked).toEqual([...Q.map((q) => `search ${q}`), 'read focus_flow~0']);
    expect(pool).toHaveLength(60);
  });

  test('every step, softer or not, with every playlist one artist: never more than five searches and reads', async () => {
    for (const q of [...Q, END.query]) for (let n = 0; n < 3; n += 1) { const id = `${q.replace(/ /g, '_')}~${n}`; playlists[id] = allOne(id); }
    for (const variety of ['very_close', 'close', 'middle', 'varied', 'very_varied', null]) {
      for (const slope of [null, END]) {
        asked = [];
        await fetch({ variety, ...(slope ? { slope } : {}) });
        expect([variety, !!slope, asked.filter((r) => r.startsWith('search') || r.startsWith('read')).length <= 5]).toEqual([variety, !!slope, true]);
      }
    }
  });

  test('a short playlist of many artists is not thin: nothing more is read for it', async () => {
    playlists = { 'ambient_chill~0': distinct('ambient_chill~0').slice(0, 10) };
    await fetch({ slope: END });
    expect(asked).toHaveLength(4);
  });
});

// A read past the pass's share is a bonus: it must never cost the pass what it already has.
describe('the extra reads', () => {
  const Q = ['deep focus', 'instrumental study', 'concentration', 'focus flow'];
  const QUERY = toDiscoveryQuery({ seed_genres: ['ambient'], mood_keywords: ['calm'], playlist_queries: Q });
  const END = { side: -1, level: 0.1, query: 'ambient chill' };
  const item = (name, artist) => ({ item: { id: name, uri: `spotify:track:${name}`, type: 'track', name, artists: [{ id: `a-${artist}`, name: artist }] } });
  const allOne = (pl) => ({ data: { items: Array.from({ length: 100 }, (_, i) => item(`${pl}_${i}`, 'one')) } });
  const HANG = () => new Promise(() => {});
  const fail = (status, headers = {}) => () => Promise.reject(Object.assign(new Error(`${status}`), { isAxiosError: true, response: { status, data: {}, headers } }));
  const after = (ms, value) => () => new Promise((r) => { setTimeout(() => r(value), ms); });

  let reads;
  let answer; // read number (from 1) -> how that read answers; the others are one artist's page at once
  let probe;
  beforeEach(() => {
    spotify._resetProcessState();
    reads = []; answer = {};
    probe = { start: jest.fn(), end: jest.fn() };
    axios.get.mockImplementation(async (url, { params = {} }) => {
      const pl = /\/playlists\/([^/]+)\/items/.exec(url)?.[1];
      if (pl) { reads.push(pl); return answer[reads.length] ? answer[reads.length]() : allOne(pl); }
      const words = params.q.replace(/ /g, '_');
      return { data: { playlists: { items: [0, 1, 2].map((n) => ({ id: `${words}~${n}`, owner: { id: 'x' } })) } } };
    });
    jest.useFakeTimers({ now: NOW });
  });
  afterEach(() => jest.useRealTimers());

  /** The pass under the handler's own budget for the step: what came back, and how long it took. */
  async function pass(over) {
    const started = Date.now();
    let out = null;
    let at = null;
    spotify.fetchVibeDiscovery('tok', QUERY, { limit: 60, variety: 'middle', probe, ...over }).then((r) => { out = r; at = Date.now() - started; });
    await jest.advanceTimersByTimeAsync(18_000);
    return { out, at };
  }

  test.each([
    ['a set that stays', {}, 2],
    ['a softer set', { slope: END }, 3],
    ['a close set', { variety: 'close' }, 2],
  ])('%s: a hung extra read is cut at 2.5 s, the pool in hand is served, and nothing is paused or blamed', async (_name, over, nth) => {
    for (let i = nth; i < nth + 4; i += 1) answer[i] = HANG;
    const { out, at } = await pass(over);
    expect(out).toHaveLength(60);
    expect(at).toBeLessThanOrEqual(2600);
    expect(reads).toHaveLength(nth); // the first failure ends them
    expect(spotify.discoveryPaused()).toBe(false);
    // the caller's stall clock and tally never see the extra read
    expect(probe.start.mock.calls.length).toBe(probe.end.mock.calls.length);
    expect(probe.end.mock.calls.every(([err]) => err === null)).toBe(true);
  });

  /** The ordinary requests take their time: 2 s a search, 1 s a read. */
  const slow = () => {
    const real = axios.get.getMockImplementation();
    axios.get.mockImplementation((url, cfg) => new Promise((resolve, reject) => {
      setTimeout(() => real(url, cfg).then(resolve, reject), url.includes('/playlists/') ? 1000 : 2000);
    }));
  };

  // A mood-only build after a hung model has about 9 s. The pool is in hand at 7 s, or 6 s; an extra read would outlive the pass.
  test.each([
    ['a set that stays', {}, 1, 7000],
    ['a softer set', { slope: END }, 2, 6000],
  ])('%s with 9 s for the pass: no extra read is started when less than its time and the tagging remains', async (_name, over, nth, spent) => {
    slow();
    for (let i = nth + 1; i < nth + 4; i += 1) answer[i] = HANG;
    const { out, at } = await pass({ deadlineAt: Date.now() + 9000, ...over });
    expect(out).toHaveLength(60);
    expect(at).toBeLessThanOrEqual(spent + 100);
    expect(reads).toHaveLength(nth);
  });

  test('with the time to spare the extra read is made as before', async () => {
    slow();
    answer[2] = HANG;
    const { out, at } = await pass({ deadlineAt: Date.now() + 18_000 });
    expect(out).toHaveLength(60);
    expect(reads).toHaveLength(2);
    expect(at).toBeLessThanOrEqual(10_600);
  });

  // What a playlist holds is all of one artist and under a pool's worth, so the genre top-up follows: the time is the top-up's.
  test.each([
    ['a close set', { variety: 'close' }, 40, 1],
    ['a softer set', { slope: END }, 25, 2],
  ])('%s with a short playlist and 4.1 s left: no extra read before the genre top-up, and the whole pool comes back', async (_name, over, size, nth) => {
    const real = axios.get.getMockImplementation();
    let found = 0;
    axios.get.mockImplementation((url, cfg = {}) => {
      if (cfg.params?.type === 'track') {
        const items = Array.from({ length: 10 }, () => { found += 1; return { id: `g${found}`, uri: `spotify:track:g${found}`, type: 'track', name: `g${found}`, artists: [{ id: `a-g${found}`, name: `g${found}` }] }; });
        return after(500, { data: { tracks: { items } } })();
      }
      return real(url, cfg).then((res) => (res.data.items && url.includes('/playlists/') ? { data: { items: res.data.items.slice(0, size) } } : res));
    });
    for (let i = nth + 1; i < nth + 4; i += 1) answer[i] = HANG;
    const { out, at } = await pass({ deadlineAt: Date.now() + 4100, ...over });
    expect(reads).toHaveLength(nth);
    expect(out).toHaveLength(60);
    expect(at).toBeLessThanOrEqual(4100);
  });

  // Never a smaller pool where there is time: the top-up may bring nothing (a 429, no track found), and the extra read is then all there is.
  test.each([
    ['a close set', { variety: 'close' }, 40],
    ['a softer set', { slope: END }, 25],
  ])('%s with a short playlist, time to spare and a top-up that brings nothing: the extra reads are made', async (_name, over, size) => {
    const real = axios.get.getMockImplementation();
    axios.get.mockImplementation((url, cfg = {}) => {
      if (cfg.params?.type === 'track') return Promise.resolve({ data: { tracks: { items: [] } } });
      return real(url, cfg).then((res) => (url.includes('/playlists/') ? { data: { items: res.data.items.slice(0, size) } } : res));
    });
    const { out } = await pass({ deadlineAt: Date.now() + 18_000, ...over });
    expect(reads).toHaveLength(3);
    expect(out).toHaveLength(60);
  });

  test('two extra reads share the one deadline', async () => {
    answer[2] = () => after(2000, allOne('second'))();
    answer[3] = HANG;
    const { out, at } = await pass({ variety: 'close' });
    expect(reads).toHaveLength(3);
    expect(out).toHaveLength(60);
    expect(at).toBeLessThanOrEqual(2600);
  });

  test.each([403, 500])('an extra read answered %i: no further one, the pool in hand, nothing paused or blamed', async (status) => {
    answer[2] = fail(status);
    const { out } = await pass({ variety: 'close' });
    expect(reads).toHaveLength(2);
    expect(out).toHaveLength(60);
    expect(spotify.discoveryPaused()).toBe(false);
    expect(probe.end.mock.calls.every(([err]) => err === null)).toBe(true);
  });

  test.each([
    ['a set that stays', {}, 2],
    ['a softer set', { slope: END }, 3],
    ['a close set', { variety: 'close' }, 2],
  ])('%s: a 429 on an extra read is a 429: discovery pauses, and what was in hand is kept', async (_name, over, nth) => {
    answer[nth] = fail(429, { 'retry-after': '30' });
    const { out } = await pass(over);
    expect(reads).toHaveLength(nth);
    expect(out.length).toBeGreaterThan(0);
    expect(spotify.discoveryPaused()).toBe(true);
  });
});

describe('who counts as one artist', () => {
  const t = (id, over) => ({ id, side: 0, ...over });
  test('a song with no artist is nobody\'s: it is never held back and holds nobody back', () => {
    const input = [t('1', {}), t('2', {}), t('3', { artist: '' }), t('4', { artists: [] })];
    expect(spaceArtists(input)).toEqual(input);
  });
  test('several artists: the lead one counts, in either shape', () => {
    const input = [t('1', { artists: [{ name: 'A' }, { name: 'B' }] }), t('2', { artist: 'A' }), t('3', { artists: [{ name: 'B' }, { name: 'A' }] })];
    expect(spaceArtists(input).map((s) => s.id)).toEqual(['1', '3', '2']);
  });
  test('a difference of case or of spaces at the ends is the same artist', () => {
    const input = [t('1', { artist: 'The Band' }), t('2', { artist: 'the band ' }), t('3', { artist: 'Other' })];
    expect(spaceArtists(input).map((s) => s.id)).toEqual(['1', '3', '2']);
  });
  test('five hundred candidates are built inside the budget', async () => {
    const perf = require('../jest/perfBudget');
    jest.useRealTimers();
    const pool = Array.from({ length: 500 }, (_, i) => ({ id: `p${i}`, uri: `spotify:track:p${i}`, provider: 'spotify', name: `S${i}`, artists: [{ id: `a${i % 60}`, name: `artist ${i % 60}` }], genres: [], isDiscovery: true }));
    const build = () => generateV2({ userId: 'u-perf', musicProfile: { library: [], lastAnalyzed: new Date(NOW) }, moodKey: 'focus', provider: 'spotify', aiParams: {}, targets: {}, discoveryTracks: pool, k: 50, now: NOW, variety: 'middle' });
    const m = await perf.measure(build, { label: 'artistSpread.500', samples: 5, warmup: 2 });
    perf.expectWithinBudget(m, { budgetMs: perf.COLLAPSE_BUDGET_MS, strictMs: perf.SLO_MS });
    const out = (await build()).merged;
    expect(out).toHaveLength(50);
    expect(Math.max(...perArtist(out).values())).toBeLessThanOrEqual(4);
  });
});

describe('after a press', () => {
  const N = 12;
  const planned = many('b', N);
  const run = (reserve, by) => {
    const pool = poolOf([...planned, ...reserve]);
    const r = pickTail({ pool, size: pool.tracks.length, order: [...Array(N).keys()], from: 1, shiftAt: () => by * P.STEER_STEP, dir: Math.sign(by) });
    return r.order.map((i) => pool.tracks[i]);
  };

  test('softer, with a reserve that is mostly one artist: it never follows itself while others are left, and two of it in the first ten', () => {
    const out = run([...many('x', 12, { side: -1, artist: 'one' }), ...many('s', 8, { side: -1 })], -2);
    expect(needlessPairs(out)).toBe(0);
    expect(countOf(out.slice(0, 10), 'one')).toBeLessThanOrEqual(2);
    expect(new Set(out.map((t) => t.id)).size).toBe(N);
  });

  // Every built set of five over the three sides, two changes in a row with the second song played between them: no song is lost and none is doubled.
  test('whatever the built sides are, a press and the one after it keep every song of the set, once', () => {
    const wrong = [];
    for (let m = 0; m < 243; m += 1) {
      const sides = [0, 1, 2, 3, 4].map((i) => (Math.floor(m / 3 ** i) % 3) - 1);
      const pool = poolOf(sides.map((side, i) => song(`b${i}`, { side })));
      const press = (order, from, by, heard) => pickTail({ pool, size: 5, order, from, shiftAt: () => by * P.STEER_STEP, heard, dir: Math.sign(by) }).order;
      for (const first of [-2, -1, 1, 2]) {
        for (const second of [-2, -1, 0, 1, 2]) {
          const a = press([0, 1, 2, 3, 4], 1, first, [0]);
          const b = press(a, 2, second, [0, a[1]]);
          for (const order of [a, b]) if (order.length !== 5 || new Set(order).size !== 5) wrong.push({ sides, first, second, order });
        }
      }
    }
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  test('four songs of one artist already played: the press takes none of that artist from the reserve while there are others', () => {
    const before = [...many('x', 4, { artist: 'one' }), ...planned.slice(4)];
    const pool = poolOf([...before, ...many('y', 4, { side: -1, artist: 'one' }), ...many('s', 10, { side: -1 })]);
    const r = pickTail({ pool, size: pool.tracks.length, order: [...Array(N).keys()], from: 4, shiftAt: () => -2 * P.STEER_STEP, dir: -1 });
    expect(countOf(r.order.slice(4).map((i) => pool.tracks[i]), 'one')).toBe(0);
  });

  test('the songs already played count: an artist heard just before the change does not come next', () => {
    const before = [song('b0', { artist: 'one' }), ...planned.slice(1)];
    const pool = poolOf([...before, song('x0', { side: -1, artist: 'one' }), song('s0', { side: -1 })]);
    const r = pickTail({ pool, size: pool.tracks.length, order: [...Array(N).keys()], from: 1, shiftAt: () => -2 * P.STEER_STEP, dir: -1 });
    expect(pool.tracks[r.order[1]].artist).not.toBe('one');
  });
});

test('the limits are the same for the pool, the set and the press: four in a set, two in the first ten', () => {
  const { ARTIST_CAP_SET, ARTIST_CAP_FIRST, FIRST } = require('../app/services/selection/artistSpread');
  expect([ARTIST_CAP_SET, ARTIST_CAP_FIRST, FIRST]).toEqual([4, 2, 10]);
});
