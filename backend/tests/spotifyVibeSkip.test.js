'use strict';

// BE-661 — the discovery refresh reaches fresh tracks by SKIPPING, locally, the ones the serve window
// already holds while it collects, so the pass runs on into later playlists. The skip is a local predicate:
// it changes which tracks are kept and what is requested next, never what a request carries.

process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));
const axios = require('axios');
const spotify = require('../app/services/spotify');

const tr = (id) => ({ id, uri: `spotify:track:${id}`, name: `Song ${id}`, artists: [{ id: 'a', name: 'A' }] });
const items = (...ids) => ({ data: { items: ids.map((id) => ({ item: tr(id) })) } });

beforeEach(() => {
  jest.resetAllMocks();
  delete process.env.VIBE_PLAYLIST_SOURCING;
});

describe('getVibePlaylistTracks with a skip predicate', () => {
  it('skips the tracks the predicate names and carries on into the next playlist', async () => {
    axios.get.mockImplementation(async (url) => (url.includes('/playlists/p1/') ? items('t1', 't2', 't3') : items('t4', 't5', 't6')));

    const out = await spotify.getVibePlaylistTracks('tok', ['p1', 'p2'], { limit: 4, skip: (t) => ['t1', 't2', 't3'].includes(t.id) });

    expect(out.map((t) => t.id)).toEqual(['t4', 't5', 't6']);
  });

  it('without a predicate the result is exactly what it always was (control)', async () => {
    axios.get.mockImplementation(async (url) => (url.includes('/playlists/p1/') ? items('t1', 't2', 't3') : items('t4')));

    const out = await spotify.getVibePlaylistTracks('tok', ['p1', 'p2'], { limit: 4 });

    expect(out.map((t) => t.id)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('a predicate that throws is a kept track, not a failed pass (a local filter never costs the playlist)', async () => {
    axios.get.mockResolvedValue(items('t1', 't2'));

    const out = await spotify.getVibePlaylistTracks('tok', ['p1'], { limit: 5, skip: () => { throw new Error('boom'); } });

    expect(out.map((t) => t.id)).toEqual(['t1', 't2']);
  });
});

describe('fetchVibeDiscovery with a skip predicate', () => {
  const query = { seed_genres: ['electronic'], mood_keywords: ['upbeat'], playlist_queries: ['beast mode'] };

  it('passes the skip to the collection, and sends the SAME requests as without it (the exclusion never leaves)', async () => {
    const seen = [];
    axios.get.mockImplementation(async (url, cfg) => {
      seen.push({ url, params: cfg?.params });
      if (url.endsWith('/search')) return { data: { playlists: { items: [{ id: 'p1', owner: { id: 'x' } }, { id: 'p2', owner: { id: 'x' } }] } } };
      return url.includes('/playlists/p1/') ? items('t1', 't2') : items('t3', 't4');
    });

    const plain = await spotify.fetchVibeDiscovery('tok', query, { limit: 2 });
    const plainRequests = JSON.stringify(seen);
    seen.length = 0;
    const skipped = await spotify.fetchVibeDiscovery('tok', query, { limit: 2, skip: (t) => t.id === 't1' || t.id === 't2' });

    expect(plain.map((t) => t.id)).toEqual(['t1', 't2']);
    expect(skipped.map((t) => t.id)).toEqual(['t3', 't4']);
    // p1 is read first in both runs; the skipped run goes on to p2: it only ADDS the next playlist read
    expect(JSON.stringify(seen.slice(0, 2))).toBe(JSON.stringify(JSON.parse(plainRequests).slice(0, 2)));
    expect(JSON.stringify(seen)).not.toMatch(/skip|exclude|t1|t2/);
  });

  it('the genre top-up honours the skip too (a served track cannot come back through it)', async () => {
    axios.get.mockImplementation(async (url, cfg) => {
      if (url.endsWith('/search') && cfg.params.type === 'playlist') return { data: { playlists: { items: [] } } };
      if (url.endsWith('/search') && cfg.params.type === 'track') return { data: { tracks: { items: [tr('r1'), tr('r2')] } } };
      return { data: { tracks: { items: [] } } };
    });

    const out = await spotify.fetchVibeDiscovery('tok', query, { limit: 5, skip: (t) => t.id === 'r1' });

    expect(out.map((t) => t.id)).toEqual(['r2']);
  });

  it('RA-108: the genre-only path (no playlist queries, or sourcing off) honours the skip: removing it there turns this red', async () => {
    axios.get.mockImplementation(async (url, cfg) => {
      if (url.endsWith('/search') && cfg.params.type === 'track') return { data: { tracks: { items: [tr('r1'), tr('r2'), tr('r3')] } } };
      return { data: { tracks: { items: [] } } };
    });

    const noQueries = await spotify.fetchVibeDiscovery('tok', { seed_genres: ['electronic'], mood_keywords: [], playlist_queries: [] },
      { limit: 5, skip: (t) => t.id === 'r1' });
    process.env.VIBE_PLAYLIST_SOURCING = 'false';
    const sourcingOff = await spotify.fetchVibeDiscovery('tok', query, { limit: 5, skip: (t) => t.id === 'r1' });

    expect(noQueries.map((t) => t.id)).toEqual(['r2', 'r3']);
    expect(sourcingOff.map((t) => t.id)).toEqual(['r2', 'r3']);
  });
});
