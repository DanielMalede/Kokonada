'use strict';
process.env.NODE_ENV = 'test';
jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
const { buildPool } = require('../app/services/selection/candidatePool');

const lib = (i) => ({ id: `t${i}`, provider: 'spotify', name: `S${i}`, artist: `A${i}`, genres: ['pop'], affinity: i, uri: `spotify:track:t${i}` });

describe('candidatePool.buildPool — uncapped', () => {
  it('returns the whole library when it exceeds the old 500 cap', async () => {
    const library = Array.from({ length: 800 }, (_, i) => lib(i));
    const pool = await buildPool({ userId: 'u1', musicProfile: { library, lastAnalyzed: new Date() }, moodKey: 'uplift' });
    expect(pool.length).toBe(800);
  });
});

// A discovery candidate carries an `id` = the FULL recordingKey (e.g. `spotify:<trackId>`),
// NOT a bare Spotify id. Dedup MUST key on canonicalKey (the pool boundary), never on that
// colon-bearing id. attachCanonicalKeys force-recomputes discovery keys, so both tracks below
// share the SAME real canonical identity (same title/artist) and collapse library-first.
describe('candidatePool.buildPool — canonicalKey dedup with recordingKey-shaped discovery ids', () => {
  const libraryTrack = { id: 'lib1', provider: 'spotify', title: 'Same Song', artist: 'Same Artist', genres: ['pop'], affinity: 10, uri: 'spotify:track:lib1' };

  it('collapses a discovery duplicate (id = a full recordingKey) onto the familiar copy by canonicalKey', async () => {
    const discoveryDup = { id: 'spotify:abc', provider: 'spotify', title: 'Same Song', artist: 'Same Artist', uri: 'spotify:track:abc' };
    const pool = await buildPool({
      userId: 'u1',
      musicProfile: { library: [libraryTrack], lastAnalyzed: new Date() },
      moodKey: 'uplift',
      discoveryTracks: [discoveryDup],
    });
    expect(pool).toHaveLength(1);
    expect(pool[0].id).toBe('lib1'); // library-first: the familiar copy owns the identity
  });

  it('keeps a discovery track with a DIFFERENT canonical identity', async () => {
    const discoveryNew = { id: 'spotify:xyz', provider: 'spotify', title: 'Other Song', artist: 'Other Artist', uri: 'spotify:track:xyz' };
    const pool = await buildPool({
      userId: 'u1',
      musicProfile: { library: [libraryTrack], lastAnalyzed: new Date() },
      moodKey: 'uplift',
      discoveryTracks: [discoveryNew],
    });
    expect(pool).toHaveLength(2);
  });
});

// RA-1 (PR #322, OPS-587): a cached partition carries the schema version it was built under. An
// entry from before the bump (no `v`, or an older one) is a miss even when its builtFrom matches,
// and the rebuild is written back under the same `pool:<userId>:` key, so userRedisPurge still
// finds it. Stateful in-memory Redis: get/set store and return real strings.
describe('candidatePool.buildPool — the cache is versioned', () => {
  const redis = require('../app/config/redis');
  const { POOL_SCHEMA } = require('../app/services/selection/candidatePool');
  const LAST = new Date('2026-11-01T00:00:00Z');
  let store;
  beforeEach(() => {
    store = new Map();
    redis.getRedis.mockReturnValue({
      get: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
      set: jest.fn(async (k, v) => { store.set(k, v); return 'OK'; }),
    });
  });
  afterEach(() => redis.getRedis.mockReturnValue(null));

  const yt = { id: 'y1', provider: 'youtube_music', name: 'Y1', artist: 'YA', genres: ['pop'], affinity: 1, uri: 'youtube:y1' };
  const legacy = { id: 'old1', provider: 'youtube_music', name: 'Old', artist: 'OA', genres: ['pop'], affinity: 5, uri: 'youtube:old1' };

  it.each([
    ['no version', { builtFrom: LAST.getTime(), tracks: [legacy] }],
    ['an older version', { v: 0, builtFrom: LAST.getTime(), tracks: [legacy] }],
  ])('rejects an entry with %s even when builtFrom matches, and rewrites it under pool:<userId>:', async (_label, entry) => {
    expect(POOL_SCHEMA).toBeGreaterThan(1);
    store.set('pool:u1:calm', JSON.stringify(entry));
    const pool = await buildPool({ userId: 'u1', musicProfile: { library: [yt], lastAnalyzed: LAST }, moodKey: 'calm' });
    expect(pool.map((t) => t.id)).toEqual(['y1']);
    const written = JSON.parse(store.get('pool:u1:calm'));
    expect(written.v).toBe(POOL_SCHEMA);
    expect(written.builtFrom).toBe(LAST.getTime());
    expect(written.tracks.map((t) => t.id)).toEqual(['y1']);
  });

  it('serves a current-version entry whose builtFrom matches', async () => {
    store.set('pool:u1:calm', JSON.stringify({ v: POOL_SCHEMA, builtFrom: LAST.getTime(), tracks: [legacy] }));
    const pool = await buildPool({ userId: 'u1', musicProfile: { library: [yt], lastAnalyzed: LAST }, moodKey: 'calm' });
    expect(pool.map((t) => t.id)).toEqual(['old1']);
  });
});
