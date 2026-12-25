'use strict';

process.env.NODE_ENV = 'test';

// BE-897: the styles a person chose count in the score. The REAL selectPlaylist (score, hard filters, the diversity pick) with the repositories
// faked at their boundary, on a mixed pool of Spotify songs (no audio feature: the path the tester build runs), at each of the five steps.
// A set built with a style chosen holds clearly more songs of that style than the same build with none, never by a filter (every other
// song is still a candidate), and a build with no style chosen is the same list as before.

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => ({
  insertMany: jest.fn(async (d) => d),
  find: jest.fn(() => ({ lean: async () => [] })),
}));
jest.mock('../app/repositories/trackCatalogRepo', () => ({ getMany: async () => new Map() }));
jest.mock('../app/repositories/audioFeatureRepo', () => ({
  getMany: jest.fn(async () => new Map()), upsertMany: jest.fn(), missingKeys: jest.fn(),
}));

const vectorIndex = require('../app/services/vector/vectorIndex');
const { VOCAB } = require('../app/contracts/wire');
const { selectPlaylist } = require('../app/services/selection/pipeline');
const { genresNameStyle } = require('../app/services/discovery/styleWords');

jest.setTimeout(120000);

const NOW = Date.parse('2026-12-23T12:00:00Z');
const STEPS = [...VOCAB.variety];
const K = 20;
const ALLOW = ['ambient', 'jazz']; // what the mood's own list asks for: a chosen "rock" is not in it
// 60 songs, one artist each, four kinds in turn: 15 of the chosen style (Spotify's own words for it), 15 of each mood-list genre, 15 with no genre.
const KINDS = [['israeli rock'], ['ambient'], ['jazz'], []];
const pool = () => Array.from({ length: 60 }, (_, i) => ({
  id: `sp${i}`, provider: 'spotify', uri: `spotify:track:sp${i}`, title: `S${i}`, artist: `Artist ${i}`, genres: [...KINDS[i % 4]], isDiscovery: true,
}));

beforeAll(() => { vectorIndex.use({ queryNear: async () => [], getMany: async () => new Map() }); jest.spyOn(console, 'log').mockImplementation(() => {}); });
afterAll(() => { vectorIndex.use(null); jest.restoreAllMocks(); });

const serve = async (variety, extra = {}) => (await selectPlaylist({
  userId: 'u-chosen', musicProfile: { library: [], lastAnalyzed: new Date(NOW) }, moodKey: 'calm', provider: 'spotify',
  aiParams: { allow_genres: ALLOW, ...extra }, targets: {}, discoveryTracks: pool(), k: K, now: NOW, variety,
})).tracks;
const rockOf = (list) => list.filter((t) => genresNameStyle(t.genres, ['rock'])).length;

describe.each([...STEPS, null])('at %s', (variety) => {
  test('a chosen style fills the set with its songs, and the first six are its songs', async () => {
    const none = await serve(variety);
    const chosen = await serve(variety, { chosen_styles: ['rock'] });
    expect(chosen).toHaveLength(K);
    expect(rockOf(chosen)).toBeGreaterThanOrEqual(rockOf(none) + 5);
    expect(rockOf(chosen.slice(0, 6))).toBeGreaterThanOrEqual(5);
    // the other songs are still there to be picked (never a filter): the set is not made of the chosen style alone when there are not enough
    expect(chosen.length - rockOf(chosen)).toBeGreaterThan(0);
  });

  test('with no style chosen the list is the one it always was (no key, an empty list, or a style the person also excluded)', async () => {
    const plain = (await serve(variety)).map((t) => t.uri);
    expect((await serve(variety, { chosen_styles: [] })).map((t) => t.uri)).toEqual(plain);
    expect((await serve(variety, { chosen_styles: ['bogus'] })).map((t) => t.uri)).toEqual(plain);
    expect((await serve(variety, { chosen_styles: ['rock'], exclude_styles: ['rock'] })).map((t) => t.uri))
      .toEqual((await serve(variety, { exclude_styles: ['rock'] })).map((t) => t.uri));
  });
});

test('a style excluded and the pool holding only its songs and others: the excluded songs are out, the chosen ones lead', async () => {
  const out = await serve('middle', { chosen_styles: ['rock'], exclude_styles: ['jazz'] });
  expect(out.some((t) => genresNameStyle(t.genres, ['jazz']))).toBe(false);
  expect(rockOf(out)).toBeGreaterThanOrEqual(10);
});
