'use strict';

// RA-1 (PR #322, OPS-587): candidatePool caches each user's library partition keyed only on
// musicProfile.lastAnalyzed, and musicProfileView.generationView keeps lastAnalyzed. A partition
// cached from the raw stored profile before the deploy must never be served to the view after it.
// Stateful in-memory Redis fake (get/set with real storage semantics); no server, no network.

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

jest.mock('../app/config/redis', () => {
  const store = new Map();
  const fake = {
    get: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    set: jest.fn(async (k, v) => { store.set(k, v); return 'OK'; }),
    __store: store,
  };
  return { getRedis: jest.fn(() => fake), createConnection: jest.fn(), __fake: fake };
});

const redis = require('../app/config/redis');
const { buildPool } = require('../app/services/selection/candidatePool');
const { generationView } = require('../app/services/musicProfileView');

const LAST = new Date('2026-11-01T00:00:00Z');
const storedSpotifyProfile = () => ({
  userId: 'u1',
  lastAnalyzed: LAST,
  topGenres: ['spsentinelgenre'],
  genreSet: ['spsentinelgenre'],
  knownArtistIds: ['spart-1'],
  library: [{
    id: 'sp1', provider: 'spotify', uri: 'spotify:track:sp1', name: 'SPSENTINEL Song',
    artist: 'SPSENTINEL Artist', genres: ['spsentinelgenre'], artistIds: ['spart-1'], affinity: 9,
  }],
});

beforeEach(() => {
  redis.__fake.__store.clear();
  jest.clearAllMocks();
});

describe('RA-1: a pool partition cached before OPS-587 never reaches generation', () => {
  it('serves no Spotify row to the generation view when a pre-deploy partition is cached', async () => {
    // Before the deploy: generation read the raw profile and the pool cached its Spotify rows.
    await buildPool({ userId: 'u1', musicProfile: storedSpotifyProfile(), moodKey: 'calm' });
    expect(redis.__fake.set).toHaveBeenCalledTimes(1);

    // After the deploy: same user, same mood, same lastAnalyzed, read through the view.
    const pool = await buildPool({ userId: 'u1', musicProfile: generationView(storedSpotifyProfile()), moodKey: 'calm' });
    expect(pool.map((t) => t.id)).toEqual([]);
    expect(JSON.stringify(pool)).not.toMatch(/spsentinel|spart-1|"sp1"/i);
  });

  it('still reuses a partition the view itself cached (the cache keeps working)', async () => {
    const view = generationView(storedSpotifyProfile());
    await buildPool({ userId: 'u1', musicProfile: view, moodKey: 'calm' });
    await buildPool({ userId: 'u1', musicProfile: view, moodKey: 'calm' });
    expect(redis.__fake.set).toHaveBeenCalledTimes(1);
  });
});
