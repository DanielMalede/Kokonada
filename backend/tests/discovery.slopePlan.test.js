'use strict';

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// BE-815: a set that goes softer or livelier asks Spotify for two moods, the start's and the end's, inside the request ceiling of
// today's pass (4 searches and 1 read). The real adapter; axios is a stateful fake that records every request.

jest.mock('axios');
const axios = require('axios');
const spotify = require('../app/services/spotify');
const { planFor } = require('../app/services/discovery/varietyPlan');
const { toDiscoveryQuery } = require('../app/services/discovery/discoveryQuery');
const { slopeOf } = require('../app/services/set/lineOrder');

const STEPS = ['very_close', 'close', 'middle', 'varied', 'very_varied'];
const Q = ['deep focus', 'instrumental study', 'concentration', 'focus flow'];
const QUERY = toDiscoveryQuery({ seed_genres: ['ambient', 'chill', 'piano'], mood_keywords: ['calm'], playlist_queries: Q });
const END = { side: -1, level: 0.1, query: 'ambient chill' };

let asked;
let sizes; // songs a playlist holds, by the search words that found it
let found; // playlists a search finds, by its words
let fail; // (request) => error | null
const id = (words, n) => `${words.replace(/ /g, '_')}~${n}`;
const songOf = (name, artist = name) => ({ id: name, uri: `spotify:track:${name}`, type: 'track', name, artists: [{ id: `a-${artist}`, name: artist }] });
beforeEach(() => {
  spotify._resetProcessState();
  asked = []; sizes = {}; found = {}; fail = () => null;
  axios.get.mockImplementation(async (url, { params = {} }) => {
    const path = url.replace('https://api.spotify.com/v1', '');
    const pl = /\/playlists\/([^/]+)\/items/.exec(path)?.[1];
    const req = pl ? `read ${pl}` : params.type === 'playlist' ? `search ${params.q}` : `genre ${path}`;
    asked.push(req);
    const err = fail(req);
    if (err) throw err;
    if (path === '/recommendations') throw Object.assign(new Error('404'), { response: { status: 404, headers: {} } });
    if (pl) {
      const words = pl.split('~')[0].replace(/_/g, ' ');
      return { data: { items: Array.from({ length: Math.min(params.limit, sizes[words] ?? 100) }, (_, i) => ({ item: songOf(`${pl}~${i}`) })) } };
    }
    if (params.type === 'playlist') return { data: { playlists: { items: Array.from({ length: found[params.q] ?? 3 }, (_, n) => ({ id: id(params.q, n), owner: { id: 'x' } })) } } };
    return { data: { tracks: { items: [] } } };
  });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const fetch = (variety, slope, query = QUERY) => spotify.fetchVibeDiscovery('tok', query, { limit: 60, variety, ...(slope ? { slope } : {}) });
const sides = (list) => ({ start: list.filter((t) => !t.side).length, end: list.filter((t) => t.side === -1).length });
const playlistRequests = () => asked.filter((r) => !r.startsWith('genre'));

describe('what a build asks for, before (level) and after (sloped)', () => {
  const S0 = `search ${Q[0]}`;
  const E = ['search ambient chill', 'read ambient_chill~0'];
  test.each([
    ['very_close', [S0, 'read deep_focus~0'], [S0, 'read deep_focus~0', ...E]],
    ['close', [S0, 'read deep_focus~0'], [S0, 'read deep_focus~0', ...E]],
    ['middle', [...Q.slice(0, 3).map((q) => `search ${q}`), 'read deep_focus~0'], [S0, 'read deep_focus~0', ...E]], // three searches: five requests in all (P-36)
    ['varied', [S0, `search ${Q[1]}`, 'read deep_focus~0', 'read instrumental_study~0'], [S0, 'read deep_focus~0', ...E]],
    ['very_varied', [S0, `search ${Q[1]}`, 'read deep_focus~0', 'read instrumental_study~0', 'read deep_focus~1'], [S0, 'read deep_focus~0', 'read deep_focus~1', ...E]],
  ])('%s: exactly these requests, and never more than five', async (step, before, after) => {
    await fetch(step);
    expect(asked).toEqual(before);
    asked = [];
    await fetch(step, END);
    expect(asked).toEqual(after);
    expect(asked.length).toBeLessThanOrEqual(5);
  });

  test('without a slope the plan of every step is untouched, and middle has none', () => {
    for (const s of STEPS) expect(planFor(s, QUERY, { slope: false })).toEqual(planFor(s, QUERY));
    expect(planFor('middle', QUERY)).toBeNull();
    expect(planFor('middle', QUERY, { slope: true })).toMatchObject({ searches: 2, reads: 2 });
  });
});

describe('the two moods', () => {
  test('30 songs of each, in turn, the end\'s marked with its side and level and the start\'s with neither', async () => {
    const out = await fetch('middle', END);
    expect(sides(out)).toEqual({ start: 30, end: 30 });
    expect(out.slice(0, 4).map((t) => t.side ?? 0)).toEqual([0, -1, 0, -1]);
    expect(out.filter((t) => t.side).every((t) => t.level === 0.1)).toBe(true);
    expect(out.filter((t) => !t.side).every((t) => t.level === undefined)).toBe(true);
  });

  test('a short start is filled from the end, and a short end from the start', async () => {
    sizes = { 'deep focus': 10 };
    expect(sides(await fetch('middle', END))).toEqual({ start: 10, end: 50 });
    sizes = { 'ambient chill': 10 };
    expect(sides(await fetch('middle', END))).toEqual({ start: 50, end: 10 });
    expect(asked.some((r) => r.startsWith('genre'))).toBe(false);
  });

  test('a song in both playlists belongs to the start', async () => {
    const real = axios.get.getMockImplementation();
    axios.get.mockImplementation(async (url, cfg) => { const r = await real(url, cfg); if (r.data.items) r.data.items[1] = { item: songOf('both') }; return r; });
    const out = await fetch('middle', END);
    expect(out.filter((t) => t.id === 'both').map((t) => t.side)).toEqual([undefined]);
  });

  test('the artist cap of the step holds over both moods together', async () => {
    axios.get.mockImplementation(((real) => async (url, cfg) => { const r = await real(url, cfg); (r.data.items ?? []).slice(0, 10).forEach((x) => { x.item.artists = [{ id: 'one', name: 'one' }]; }); return r; })(axios.get.getMockImplementation()));
    const out = await fetch('varied', END);
    expect(out.slice(0, 40).filter((t) => t.artists[0].id === 'one')).toHaveLength(3);
  });
});

describe('when one mood brings nothing', () => {
  test('the end\'s search is empty: the set stays level and nothing more is asked', async () => {
    found = { 'ambient chill': 0 };
    const out = await fetch('middle', END);
    expect(sides(out)).toEqual({ start: 60, end: 0 });
    expect(asked).toEqual([`search ${Q[0]}`, 'read deep_focus~0', 'search ambient chill']);
  });

  test('the start\'s first search is empty: its second words are tried once, inside the five', async () => {
    found = { [Q[0]]: 0 };
    expect(sides(await fetch('middle', END))).toEqual({ start: 30, end: 30 });
    expect(asked).toEqual([`search ${Q[0]}`, `search ${Q[1]}`, 'read instrumental_study~0', 'search ambient chill', 'read ambient_chill~0']);
  });

  test('the start brings nothing at all: the end\'s songs never open the set, and the genre search fills it as today', async () => {
    found = { [Q[0]]: 0, [Q[1]]: 0 };
    expect(await fetch('middle', END)).toEqual([]);
    expect(playlistRequests()).toEqual([`search ${Q[0]}`, `search ${Q[1]}`]);
    expect(asked.length).toBeGreaterThan(2);
  });

  test('a query with no playlist words has no slope', async () => {
    await fetch('middle', END, toDiscoveryQuery({ seed_genres: ['ambient'] }));
    expect(playlistRequests()).toEqual([]);
  });
});

test('a 429 on the end\'s read ends the pass and keeps the start\'s songs', async () => {
  fail = (r) => (r.startsWith('read ambient') ? Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '30' } } }) : null);
  expect(sides(await fetch('middle', END))).toEqual({ start: 60, end: 0 });
  expect(asked).toHaveLength(4);
  expect(spotify.discoveryPaused()).toBe(true);
});

test('a pass that is cut asks nothing more', async () => {
  const cut = new AbortController();
  fail = (r) => { if (r.startsWith('read')) cut.abort(); return null; };
  await spotify.fetchVibeDiscovery('tok', QUERY, { limit: 60, variety: 'middle', slope: END, signal: cut.signal });
  expect(asked).toEqual([`search ${Q[0]}`, 'read deep_focus~0']);
});

describe('which sets go somewhere', () => {
  test.each([
    ['focus', 'down', 'ambient chill', -1], ['focus', 'up', 'good vibes', 1],
    ['unwind', 'down', 'calm vibes', -1], ['calm', 'up', 'acoustic chill', 1], ['intense', 'down', 'power workout', -1],
  ])('%s %s ends in "%s"', (mood, dir, query, side) => {
    expect(slopeOf({ dir }, mood)).toMatchObject({ query, side, level: expect.any(Number) });
  });

  test.each([['focus', 'stay'], ['focus', 'auto'], ['focus', undefined], ['calm', 'down'], ['intense', 'up'], [null, 'down']])('%s %s stays level', (mood, dir) => {
    expect(slopeOf({ dir }, mood)).toBeNull();
  });

  test('the direction comes from the plan\'s own choice: a line or a bias that a heart rate moved changes nothing', () => {
    const plan = { dir: 'down', styles: ['jazz'], excludeStyles: [] };
    expect(slopeOf({ ...plan, line: { start: 0.9, end: 1 }, hrBias: 0.12 }, 'focus')).toEqual(slopeOf(plan, 'focus'));
    expect(slopeOf(plan, 'focus').query).toBe('jazz ambient chill');
  });
});
