'use strict';

// BE-661 round 3 — the bounds of the refresh pass, on the real Spotify adapter and the real refresh port:
//   RA-101/SEC-DR-5  a cut after less than one request timeout is not a Spotify stall
//   RA-102           the cut stops the pass: no further request after it
//   RA-103           only `spotify:track:` items are collected
//   RA-104           the genre-only pass reaches past the served tracks

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));

const axios = require('axios');
const spotify = require('../app/services/spotify');
const { makeRefreshDiscovery } = require('../app/services/discovery/discoveryRefresh');

const id = (n) => `T${n}`.padEnd(22, 'x');
const track = (n) => ({ id: id(n), uri: `spotify:track:${id(n)}`, name: `Song ${n}`, artists: [{ id: 'a', name: 'A' }] });
const QUERY = Object.freeze({ seed_genres: ['electronic'], mood_keywords: ['upbeat'], playlist_queries: ['beast mode'] });

beforeEach(() => {
  jest.resetAllMocks();
  spotify._resetRecommendationsCache();
  spotify._resetArtistGenresCache();
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.VIBE_PLAYLIST_SOURCING;
});

describe('RA-101: the port only reports a cut; the pause policy is the caller\'s one helper', () => {
  it('a cut after any window calls onCut once and rejects gen_budget (the handler\'s helper decides what it means)', async () => {
    jest.useFakeTimers();
    const onCut = jest.fn();
    const refresh = makeRefreshDiscovery({
      fetchTracks: () => new Promise(() => {}), params: {}, query: QUERY, deadlineAt: Date.now() + 2_500, onCut,
    });
    const settled = refresh({ excludeCanonicalKeys: new Set() }).then(() => 'resolved', (e) => e.code);
    await jest.advanceTimersByTimeAsync(2_501);

    expect(await settled).toBe('gen_budget');
    expect(onCut).toHaveBeenCalledTimes(1);
  });
});

describe('RA-102: the cut stops the pass', () => {
  it('the refresh hands its port a signal that is aborted at the cut', async () => {
    jest.useFakeTimers();
    let seen;
    const refresh = makeRefreshDiscovery({
      fetchTracks: (_p, _q, opts) => { seen = opts.signal; return new Promise(() => {}); },
      params: {}, query: QUERY, deadlineAt: Date.now() + 3_000,
    });
    const settled = refresh({ excludeCanonicalKeys: new Set() }).then(() => 'resolved', (e) => e.code);
    expect(seen.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(3_001);
    await settled;
    expect(seen.aborted).toBe(true);
  });

  it('the adapter makes no request after the signal is aborted (playlist reads and searches)', async () => {
    const ctl = new AbortController();
    let reads = 0;
    axios.get.mockImplementation(async (url) => {
      if (url.endsWith('/search')) return { data: { playlists: { items: ['p1', 'p2', 'p3'].map((x) => ({ id: x, owner: { id: 'u' } })) } } };
      reads += 1;
      ctl.abort(); // the cut lands while the first playlist read is out
      return { data: { items: [{ item: track(reads) }] } };
    });

    const out = await spotify.fetchVibeDiscovery('tok', QUERY, { limit: 50, signal: ctl.signal });

    expect(reads).toBe(1);                                // p2 and p3 were never read
    expect(axios.get.mock.calls.filter(([u]) => u.endsWith('/search'))).toHaveLength(1);
    expect(out.map((t) => t.id)).toEqual([id(1)]);        // what was gathered is returned
  });

  it('an already aborted signal sends nothing at all', async () => {
    const ctl = new AbortController();
    ctl.abort();
    await spotify.fetchVibeDiscovery('tok', QUERY, { limit: 10, signal: ctl.signal });
    process.env.VIBE_PLAYLIST_SOURCING = 'false';
    await spotify.fetchVibeDiscovery('tok', QUERY, { limit: 10, signal: ctl.signal });
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('the genre search stops paging once aborted', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'false';
    const ctl = new AbortController();
    let pages = 0;
    axios.get.mockImplementation(async (url, cfg = {}) => {
      if (url.endsWith('/recommendations')) throw Object.assign(new Error('gone'), { response: { status: 404 } });
      pages += 1;
      ctl.abort();
      return { data: { tracks: { items: Array.from({ length: cfg.params.limit }, (_, i) => track(pages * 100 + i)) } } };
    });

    await spotify.fetchVibeDiscovery('tok', { seed_genres: ['a', 'b'], mood_keywords: [], playlist_queries: [] }, { limit: 40, signal: ctl.signal });

    expect(pages).toBe(1);
  });
});

describe('RA-103: only tracks are collected', () => {
  it('a podcast episode in a vibe playlist is not collected as a track', async () => {
    const episode = { id: id('E'), uri: `spotify:episode:${id('E')}`, type: 'episode', name: 'Episode' };
    axios.get.mockResolvedValue({ data: { items: [{ item: episode }, { item: track(1) }] } });

    const out = await spotify.getVibePlaylistTracks('tok', ['p1'], { limit: 5 });

    expect(out.map((t) => t.id)).toEqual([id(1)]);
  });

  it('an item with neither a type nor a uri (an older fixture shape) is still collected', async () => {
    axios.get.mockResolvedValue({ data: { items: [{ track: { id: 'bare' } }] } });
    expect((await spotify.getVibePlaylistTracks('tok', ['p1'], { limit: 5 })).map((t) => t.id)).toEqual(['bare']);
  });
});

describe('RA-104: the genre-only pass reaches past the served tracks', () => {
  const genreOnlyFake = () => axios.get.mockImplementation(async (url, cfg = {}) => {
    if (url.endsWith('/recommendations')) throw Object.assign(new Error('gone'), { response: { status: 404 } });
    const { offset = 0, limit } = cfg.params;
    return { data: { tracks: { items: Array.from({ length: limit }, (_, i) => track(offset + i)) } } };
  });

  it('skipped tracks do not count toward the page target: the pass pages on to fresh ones', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'false';
    genreOnlyFake();
    const served = new Set(Array.from({ length: 10 }, (_, i) => id(i)));

    const out = await spotify.fetchVibeDiscovery(
      'tok', { seed_genres: ['electronic'], mood_keywords: [], playlist_queries: [] },
      { limit: 10, skip: (t) => served.has(t.id) },
    );

    expect(out.length).toBeGreaterThan(0);
    expect(out.some((t) => served.has(t.id))).toBe(false);
  });

  it('the skip never reaches a request: no `skip` or offset key beyond the paging one', async () => {
    process.env.VIBE_PLAYLIST_SOURCING = 'false';
    genreOnlyFake();
    await spotify.fetchVibeDiscovery('tok', { seed_genres: ['electronic'], mood_keywords: [], playlist_queries: [] },
      { limit: 10, skip: () => false, signal: new AbortController().signal });
    for (const [, cfg] of axios.get.mock.calls) {
      expect(Object.keys(cfg.params).every((k) => ['q', 'type', 'limit', 'offset', 'seed_genres', 'ids'].includes(k))).toBe(true);
      expect(JSON.stringify(cfg)).not.toMatch(/skip|signal|exclude/);
    }
  });
});
