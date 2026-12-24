'use strict';

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// BE-750 (RA-206): the stall switch must see ONE request, not the whole Spotify pass. A pass of healthy requests that
// add up to more than the 8 s call timeout is not a request that has been silent for 8 s. Pinned at the axios level:
// a stateful fake of the endpoints a discovery pass uses, each answering after 2 s, on fake timers; the probe the
// adapter is handed is stamped around every request and only around requests.

jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }), findById: jest.fn() }));

const axios = require('axios');
const spotify = require('../app/services/spotify');

const idOf = (n) => `T${String(n).padStart(21, '0')}`;
const trackOf = (n) => ({ id: idOf(n), uri: `spotify:track:${idOf(n)}`, name: `T${n}`, type: 'track', artists: [{ id: `a${n}`, name: 'A' }] });
const REQUEST_MS = 2_000;

let events;
let seq;
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  spotify._resetProcessState();
  events = [];
  seq = 0;
  axios.get.mockImplementation(async (url, cfg = {}) => {
    events.push({ e: 'request', at: Date.now() });
    await new Promise((r) => setTimeout(r, REQUEST_MS));
    if (url.endsWith('/search') && cfg.params?.type === 'playlist') return { data: { playlists: { items: [{ id: `pl${cfg.params.q}`, owner: { id: 'someone' } }] } } };
    if (url.endsWith('/search')) return { data: { tracks: { items: Array.from({ length: 10 }, () => trackOf(++seq)) } } };
    if (/\/playlists\/[^/]+\/items$/.test(url)) return { data: { items: Array.from({ length: 10 }, () => ({ item: trackOf(++seq) })) } };
    throw Object.assign(new Error('Request failed with status code 404'), { response: { status: 404, data: {}, headers: {} } }); // /recommendations
  });
});
afterEach(() => { jest.useRealTimers(); });

const QUERY = { seed_genres: ['pop'], mood_keywords: [], playlist_queries: ['a', 'b', 'c'] };

async function runPass(probe) {
  const p = spotify.fetchVibeDiscovery('at-secret', QUERY, { limit: 50, probe });
  let done = false;
  p.then(() => { done = true; }, () => { done = true; });
  for (let i = 0; i < 200 && !done; i += 1) await jest.advanceTimersByTimeAsync(500);
  return p;
}

describe('RA-206 · the discovery pass stamps each request, not the pass', () => {
  test('every request is bracketed by start and end, nothing is stamped between requests, and no stamp is older than one request', async () => {
    const t0 = Date.now();
    let startedAt = null;
    let oldest = 0;
    const probe = {
      start: () => { events.push({ e: 'start' }); startedAt = Date.now(); },
      end: () => { events.push({ e: 'end' }); oldest = Math.max(oldest, Date.now() - startedAt); startedAt = null; },
    };
    const out = await runPass(probe);
    expect(out.length).toBeGreaterThan(0);
    const requests = events.filter((x) => x.e === 'request').length;
    expect(requests).toBeGreaterThanOrEqual(5);
    // the shape is start, request, end, start, request, end, ...
    expect(events.map((x) => x.e)).toEqual(Array.from({ length: requests }, () => ['start', 'request', 'end']).flat());
    expect(startedAt).toBeNull(); // nothing left stamped when the pass is over
    // healthy answers added up past the 8 s call timeout, yet no single stamp was ever older than one request
    expect(Date.now() - t0).toBeGreaterThan(8_000);
    expect(oldest).toBeLessThanOrEqual(REQUEST_MS);
  });

  test('a request that fails is still ended (the stamp never stays set)', async () => {
    axios.get.mockImplementation(async () => { throw Object.assign(new Error('Request failed with status code 500'), { response: { status: 500, data: {}, headers: {} } }); });
    const calls = [];
    const probe = { start: () => calls.push('start'), end: () => calls.push('end') };
    await runPass(probe).catch(() => {});
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.filter((c) => c === 'start')).toHaveLength(calls.filter((c) => c === 'end').length);
    expect(calls[calls.length - 1]).toBe('end');
  });

  test('no probe is the same pass: the same requests, no stamp', async () => {
    const out = await runPass(undefined);
    expect(out.length).toBeGreaterThan(0);
  });
});
