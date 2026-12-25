'use strict';

// RA-303: a full playlist of 60 artists needs no genre search (it once looked short and spent six to nine of them, whose answer was then
// dropped again). RA-313: the pool is not trimmed by artist ids either: the 50-id limit belongs to the tag lookup, where the ids are read.

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';
jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));
const axios = require('axios');
const spotify = require('../app/services/spotify');
const { distinctCount, shapePool, planFor } = require('../app/services/discovery/varietyPlan');

const idOf = (n) => `T${String(n).padStart(21, '0')}`;
const trackOf = (n, extra = []) => ({ id: idOf(n), uri: `spotify:track:${idOf(n)}`, name: `T${n}`, type: 'track', artists: [{ id: `a${n}`, name: `A${n}` }, ...extra] });
const QUERY = { seed_genres: ['pop', 'rock'], mood_keywords: [], playlist_queries: ['a', 'b', 'c', 'd'] };

let trackSearches;
let tracksOfPlaylist;
beforeEach(() => {
  jest.clearAllMocks();
  spotify._resetProcessState();
  trackSearches = 0;
  tracksOfPlaylist = () => Array.from({ length: 60 }, (_, i) => trackOf(i + 1));
  let n = 1000;
  axios.get.mockImplementation(async (url, cfg = {}) => {
    if (url.endsWith('/search') && cfg.params.type === 'playlist') return { data: { playlists: { items: [{ id: `pl${cfg.params.q}`, owner: { id: 'someone' } }] } } };
    if (url.endsWith('/search')) { trackSearches += 1; return { data: { tracks: { items: Array.from({ length: 10 }, () => trackOf(++n)) } } }; }
    if (/\/playlists\/[^/]+\/items$/.test(url)) return { data: { items: tracksOfPlaylist().map((item) => ({ item })) } };
    throw Object.assign(new Error('404'), { response: { status: 404, data: {}, headers: {} } });
  });
});

describe('a full playlist of 60 artists needs no genre search, at every step that has a plan', () => {
  test.each(['very_close', 'close', 'varied', 'very_varied'])('%s', async (variety) => {
    const out = await spotify.fetchVibeDiscovery('at', QUERY, { limit: 60, variety });
    expect(trackSearches).toBe(0);
    expect(out).toHaveLength(60); // nothing is dropped for its artists
  });
});

describe('a full playlist whose tracks name several artists stays a full pool (RA-313)', () => {
  test('sixty tracks that each name a second artist keep all sixty and need no genre search', async () => {
    tracksOfPlaylist = () => Array.from({ length: 60 }, (_, i) => trackOf(i + 1, [{ id: `b${i + 1}`, name: `B${i + 1}` }]));
    const out = await spotify.fetchVibeDiscovery('at', QUERY, { limit: 60, variety: 'close' });
    expect(out).toHaveLength(60);
    expect(trackSearches).toBe(0);
  });

  test('shapePool keeps a track that brings new artist ids, and one of an artist already counted', () => {
    const plan = planFor('close', QUERY, { limit: 60 });
    const lead = Array.from({ length: 49 }, (_, i) => trackOf(i + 1));
    const crowd = trackOf(100, [{ id: 'x1', name: 'X1' }]);
    const again = trackOf(200); again.artists = [{ id: 'a1', name: 'A1' }];
    const out = shapePool([[...lead, crowd, again]], plan, 60);
    expect(out.map((t) => t.id)).toEqual([...lead.map((t) => t.id), crowd.id, again.id]);
  });
});

describe('distinctCount is the number of distinct tracks before any cap', () => {
  test('counts distinct ids across reads, ignores gaps', () => {
    expect(distinctCount([[trackOf(1), trackOf(2)], [trackOf(2), trackOf(3)], null, undefined])).toBe(3);
    expect(distinctCount(undefined)).toBe(0);
  });
});
