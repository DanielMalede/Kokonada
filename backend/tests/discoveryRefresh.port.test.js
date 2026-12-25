'use strict';

// BE-661 — the refresh port the handler hands to the generation core: it asks the SAME discovery port
// the first fetch used, with the health-free query that fetch used, inside what is left of the AI step's
// budget, and never throws a stall into the generation.

process.env.NODE_ENV = 'test';

const { makeRefreshDiscovery, MIN_REFRESH_BUDGET_MS } = require('../app/services/discovery/discoveryRefresh');

const QUERY = Object.freeze({ seed_genres: ['electronic'], mood_keywords: ['upbeat'], playlist_queries: ['beast mode'] });
const PARAMS = { target_bpm: 120 };
const EXCLUDE = new Set(['at:a|d1']);

afterEach(() => { jest.useRealTimers(); });

describe('makeRefreshDiscovery', () => {
  it('calls the discovery port as (params, query, { excludeCanonicalKeys }) and returns its tracks', async () => {
    const fetchTracks = jest.fn().mockResolvedValue([{ id: 'x' }]);
    const refresh = makeRefreshDiscovery({ fetchTracks, params: PARAMS, query: QUERY, deadlineAt: Date.now() + 60_000 });

    expect(await refresh({ excludeCanonicalKeys: EXCLUDE })).toEqual([{ id: 'x' }]);
    expect(fetchTracks).toHaveBeenCalledTimes(1);
    expect(fetchTracks).toHaveBeenCalledWith(PARAMS, QUERY, { excludeCanonicalKeys: EXCLUDE, signal: expect.any(AbortSignal) });
    expect(fetchTracks.mock.calls[0][1]).toBe(QUERY); // the very query the first fetch sent: nothing is added to it
  });

  it('fails closed without a query: no request is made (a port that gets no query sends nothing)', async () => {
    const fetchTracks = jest.fn();
    const refresh = makeRefreshDiscovery({ fetchTracks, params: PARAMS, query: undefined, deadlineAt: Date.now() + 60_000 });

    expect(await refresh({ excludeCanonicalKeys: EXCLUDE })).toEqual([]);
    expect(fetchTracks).not.toHaveBeenCalled();
  });

  it('makes no request when less than the minimum budget is left, and exactly the minimum is enough', async () => {
    const fetchTracks = jest.fn().mockResolvedValue([{ id: 'x' }]);
    const tooLate = makeRefreshDiscovery({ fetchTracks, params: PARAMS, query: QUERY, deadlineAt: 1_000 + MIN_REFRESH_BUDGET_MS - 1, now: () => 1_000 });
    expect(await tooLate({ excludeCanonicalKeys: EXCLUDE })).toEqual([]);
    expect(fetchTracks).not.toHaveBeenCalled();

    const justEnough = makeRefreshDiscovery({ fetchTracks, params: PARAMS, query: QUERY, deadlineAt: 1_000 + MIN_REFRESH_BUDGET_MS, now: () => 1_000 });
    expect(await justEnough({ excludeCanonicalKeys: EXCLUDE })).toEqual([{ id: 'x' }]);
  });

  it('a stalled fetch is cut at the remaining budget, not left to the 30 s wall clock', async () => {
    jest.useFakeTimers();
    const fetchTracks = jest.fn(() => new Promise(() => {})); // never settles
    const refresh = makeRefreshDiscovery({ fetchTracks, params: PARAMS, query: QUERY, deadlineAt: Date.now() + 5_000 });

    const settled = refresh({ excludeCanonicalKeys: EXCLUDE }).then(() => 'resolved', (e) => e.code);
    await jest.advanceTimersByTimeAsync(4_999);
    let early = true;
    settled.then(() => { early = false; });
    await Promise.resolve();
    expect(early).toBe(true); // still waiting just before the budget
    await jest.advanceTimersByTimeAsync(2);

    expect(await settled).toBe('gen_budget');
  });

  it('RA-22: onCut fires at the cut, whatever the window, and only then (not on success, not on the port\'s own failure); whether it was a stall is the caller\'s policy (RA-101)', async () => {
    jest.useFakeTimers();
    const onCut = jest.fn();
    const stalled = makeRefreshDiscovery({ fetchTracks: jest.fn(() => new Promise(() => {})), params: PARAMS, query: QUERY, deadlineAt: Date.now() + 3_000, onCut });
    const settled = stalled({ excludeCanonicalKeys: EXCLUDE }).then(() => 'resolved', (e) => e.code);
    await jest.advanceTimersByTimeAsync(3_001);
    expect(await settled).toBe('gen_budget');
    expect(onCut).toHaveBeenCalledTimes(1);

    const ok = makeRefreshDiscovery({ fetchTracks: jest.fn().mockResolvedValue([]), params: PARAMS, query: QUERY, deadlineAt: Date.now() + 10_000, onCut });
    await ok({ excludeCanonicalKeys: EXCLUDE });
    const boom = makeRefreshDiscovery({ fetchTracks: jest.fn().mockRejectedValue(new Error('down')), params: PARAMS, query: QUERY, deadlineAt: Date.now() + 10_000, onCut });
    await expect(boom({ excludeCanonicalKeys: EXCLUDE })).rejects.toThrow('down');
    await jest.advanceTimersByTimeAsync(20_000);
    expect(onCut).toHaveBeenCalledTimes(1);
  });

  it('RA-105: a superseded run asks nothing, before or after the fetch', async () => {
    const fetchTracks = jest.fn().mockResolvedValue([{ id: 'x' }]);
    const before = makeRefreshDiscovery({ fetchTracks, params: PARAMS, query: QUERY, deadlineAt: Date.now() + 60_000, isStale: () => true });
    expect(await before({ excludeCanonicalKeys: EXCLUDE })).toEqual([]);
    expect(fetchTracks).not.toHaveBeenCalled();

    let stale = false;
    const during = makeRefreshDiscovery({
      fetchTracks: jest.fn(async () => { stale = true; return [{ id: 'x' }]; }),
      params: PARAMS, query: QUERY, deadlineAt: Date.now() + 60_000, isStale: () => stale,
    });
    expect(await during({ excludeCanonicalKeys: EXCLUDE })).toEqual([]);
  });

  it('a rejecting port rejects the refresh (the generation core swallows it); a non-array answer is no tracks', async () => {
    const boom = makeRefreshDiscovery({ fetchTracks: jest.fn().mockRejectedValue(new Error('down')), params: PARAMS, query: QUERY, deadlineAt: Date.now() + 60_000 });
    await expect(boom({ excludeCanonicalKeys: EXCLUDE })).rejects.toThrow('down');

    const odd = makeRefreshDiscovery({ fetchTracks: jest.fn().mockResolvedValue(null), params: PARAMS, query: QUERY, deadlineAt: Date.now() + 60_000 });
    expect(await odd({ excludeCanonicalKeys: EXCLUDE })).toEqual([]);
  });
});
