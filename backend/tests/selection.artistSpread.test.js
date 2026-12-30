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

  test('a set that stays, the first playlist all one artist: the next ones are read, two at the most', async () => {
    playlists = { 'deep_focus~0': allOne('deep_focus~0') };
    const pool = await fetch();
    expect(reads()).toEqual(['read deep_focus~0', 'read deep_focus~1']);
    expect(pool).toHaveLength(60);
    expect(countOf(pool, 'one')).toBe(4);
  });

  test('all the playlists one artist: the reads stop at two more, and the pool is still served full', async () => {
    for (const q of Q) for (let n = 0; n < 3; n += 1) { const id = `${q.replace(/ /g, '_')}~${n}`; playlists[id] = allOne(id); }
    const pool = await fetch();
    expect(reads()).toHaveLength(3);
    expect(pool).toHaveLength(60);
  });

  test('a close set with a thin playlist reads another of those it found', async () => {
    playlists = { 'deep_focus~0': allOne('deep_focus~0') };
    const pool = await fetch({ variety: 'close' });
    expect(reads()).toEqual(['read deep_focus~0', 'read deep_focus~1']);
    expect(countOf(pool, 'one')).toBeLessThanOrEqual(4);
  });

  test('the whole page of the same request is used: forty songs of one artist at the head give four of them', async () => {
    playlists = { 'deep_focus~0': [...allOne('deep_focus~0').slice(0, 40), ...distinct('deep_focus~0').slice(40)] };
    const pool = await fetch();
    expect(reads()).toEqual(['read deep_focus~0']);
    expect(countOf(pool, 'one')).toBe(4);
  });

  test('a playlist of many artists: the requests are what they were', async () => {
    await fetch();
    expect(asked).toEqual([...Q.map((q) => `search ${q}`), 'read deep_focus~0']);
  });

  test('a short playlist of many artists is not thin: nothing more is read for it', async () => {
    playlists = { 'ambient_chill~0': distinct('ambient_chill~0').slice(0, 10) };
    await fetch({ slope: END });
    expect(asked).toHaveLength(4);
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
