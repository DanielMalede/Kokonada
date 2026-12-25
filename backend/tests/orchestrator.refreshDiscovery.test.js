'use strict';

// BE-661 — the generation core's one bounded discovery refresh. When selection comes back under MIN_FILL
// with no familiar track in it (an empty library whose whole pool sits in the serve window), the core asks
// the caller's `refreshDiscovery` ONCE for fresh candidates, passing the ledger's serve window, and selects
// again. The condition, the bound and the fail-open behaviour are pinned here with a scripted pipeline;
// discoveryRefresh.integration.test.js proves the same on the real pipeline.

process.env.NODE_ENV = 'test';

jest.mock('../app/services/generation/targetsBuilder', () => ({ buildTargets: jest.fn(async () => ({ bpmCenter: 120 })) }));
jest.mock('../app/services/ledger/serveLedger', () => ({ hardExcluded: jest.fn() }));
jest.mock('../app/services/selection/pipeline', () => ({
  selectPlaylist: jest.fn(),
  MIN_FILL: (k) => Math.min(k, 10),
}));

const ledger = require('../app/services/ledger/serveLedger');
const { selectPlaylist } = require('../app/services/selection/pipeline');
const { generateV2 } = require('../app/services/generation/orchestrator');

// Fixtures carry a title and an `artist` so each has its own identity, computed and never read from a key they carry.
// (A raw Spotify track has `artists[]` and no `artist`, so its real key is `at:|title`: BE-707.)
const disc = (n) => ({ id: `d${n}`, name: `d${n}`, artist: 'a', provider: 'spotify', isDiscovery: true });
const fam = (n) => ({ id: `f${n}`, name: `f${n}`, artist: 'a', provider: 'spotify' });
const sel = (tracks, extra = {}) => ({ tracks, telemetry: { poolSize: 60, afterFilters: tracks.length, relaxLevel: 2, stageMs: { total: 1 }, ...extra }, gradients: null });

const SERVED = new Set(['at:a|d1', 'at:a|d2']);
const base = { userId: 'u1', musicProfile: { library: [] }, moodKey: 'emotion:x', provider: 'spotify', aiParams: {}, targets: { bpmCenter: 120 }, k: 50 };

beforeEach(() => {
  jest.resetAllMocks();
  ledger.hardExcluded.mockResolvedValue(SERVED);
});

describe('generateV2 - bounded discovery refresh (BE-661)', () => {
  it('empty, all-discovery selection: refreshes once with the serve window, then selects again over old + fresh candidates', async () => {
    const refreshDiscovery = jest.fn().mockResolvedValue([disc(3), disc(4)]);
    selectPlaylist.mockResolvedValueOnce(sel([])).mockResolvedValueOnce(sel([disc(3), disc(4)]));

    const out = await generateV2({ ...base, discoveryTracks: [disc(1), disc(2)], refreshDiscovery });

    expect(refreshDiscovery).toHaveBeenCalledTimes(1);
    expect(refreshDiscovery).toHaveBeenCalledWith({ excludeCanonicalKeys: SERVED });
    expect(selectPlaylist).toHaveBeenCalledTimes(2);
    expect(selectPlaylist.mock.calls[1][0].discoveryTracks.map((t) => t.id)).toEqual(['d1', 'd2', 'd3', 'd4']);
    expect(out.merged.map((t) => t.id)).toEqual(['d3', 'd4']);
    expect(out.telemetry.discoveryRefresh).toEqual({ fetched: 2, added: 2 });
  });

  it('under MIN_FILL (9 tracks, all discovery) refreshes; at MIN_FILL (10) it does not', async () => {
    const refreshDiscovery = jest.fn().mockResolvedValue([disc(50)]);
    selectPlaylist.mockResolvedValueOnce(sel(Array.from({ length: 10 }, (_, i) => disc(i + 10))));
    await generateV2({ ...base, discoveryTracks: [], refreshDiscovery });
    expect(refreshDiscovery).not.toHaveBeenCalled();

    selectPlaylist.mockResolvedValueOnce(sel(Array.from({ length: 9 }, (_, i) => disc(i + 10)))).mockResolvedValueOnce(sel([disc(50)]));
    await generateV2({ ...base, discoveryTracks: [], refreshDiscovery });
    expect(refreshDiscovery).toHaveBeenCalledTimes(1);
  });

  it('a selection that holds any familiar track is left alone (its listener has a library to fill from)', async () => {
    const refreshDiscovery = jest.fn();
    selectPlaylist.mockResolvedValueOnce(sel([fam(1), disc(5)]));

    const out = await generateV2({ ...base, discoveryTracks: [], refreshDiscovery });

    expect(refreshDiscovery).not.toHaveBeenCalled();
    expect(out.merged).toHaveLength(2);
    expect(out.telemetry.discoveryRefresh).toBeUndefined();
  });

  it('without a refreshDiscovery port (an older caller) the first selection stands', async () => {
    selectPlaylist.mockResolvedValueOnce(sel([]));

    const out = await generateV2({ ...base, discoveryTracks: [] });

    expect(selectPlaylist).toHaveBeenCalledTimes(1);
    expect(ledger.hardExcluded).not.toHaveBeenCalled();
    expect(out.merged).toEqual([]);
  });

  it('is bounded: a refresh that answers nothing new does not trigger a second selection, and the port is asked once', async () => {
    const refreshDiscovery = jest.fn().mockResolvedValue([disc(1), disc(2)]); // the same two the first fetch gave
    selectPlaylist.mockResolvedValueOnce(sel([]));

    const out = await generateV2({ ...base, discoveryTracks: [disc(1), disc(2)], refreshDiscovery });

    expect(refreshDiscovery).toHaveBeenCalledTimes(1);
    expect(selectPlaylist).toHaveBeenCalledTimes(1);
    expect(out.merged).toEqual([]);
    expect(out.telemetry.discoveryRefresh).toEqual({ fetched: 2, added: 0 });
  });

  it('is bounded: a second selection that is still short is not refreshed again', async () => {
    const refreshDiscovery = jest.fn().mockResolvedValue([disc(3)]);
    selectPlaylist.mockResolvedValueOnce(sel([])).mockResolvedValueOnce(sel([]));

    await generateV2({ ...base, discoveryTracks: [disc(1)], refreshDiscovery });

    expect(refreshDiscovery).toHaveBeenCalledTimes(1);
    expect(selectPlaylist).toHaveBeenCalledTimes(2);
  });

  it('never resurrects: no exclusion is ever lifted, so the serve window holds on the second pass exactly as on the first', async () => {
    const refreshDiscovery = jest.fn().mockResolvedValue([disc(3)]);
    selectPlaylist.mockResolvedValueOnce(sel([])).mockResolvedValueOnce(sel([disc(3)]));

    await generateV2({ ...base, discoveryTracks: [disc(1)], refreshDiscovery });

    expect(selectPlaylist).toHaveBeenCalledTimes(2); // a test with no second pass proves nothing about the second pass (RA-108)
    for (const [args] of selectPlaylist.mock.calls) expect(args.ignoreExclusions ?? null).toBeNull();
  });

  it('fails open: a refresh that throws, or a ledger that cannot be read, leaves the first selection', async () => {
    selectPlaylist.mockResolvedValue(sel([]));
    const throwing = jest.fn().mockRejectedValue(new Error('spotify down'));
    let out = await generateV2({ ...base, discoveryTracks: [], refreshDiscovery: throwing });
    expect(out.merged).toEqual([]);
    expect(selectPlaylist).toHaveBeenCalledTimes(1);

    ledger.hardExcluded.mockRejectedValueOnce(new Error('redis down'));
    const never = jest.fn();
    out = await generateV2({ ...base, discoveryTracks: [], refreshDiscovery: never });
    expect(never).not.toHaveBeenCalled();
    expect(out.merged).toEqual([]);
  });

  it('fails open: a second selection that throws leaves the first', async () => {
    const refreshDiscovery = jest.fn().mockResolvedValue([disc(3)]);
    selectPlaylist.mockResolvedValueOnce(sel([])).mockRejectedValueOnce(new Error('pipeline down'));

    const out = await generateV2({ ...base, discoveryTracks: [], refreshDiscovery });

    expect(selectPlaylist).toHaveBeenCalledTimes(2); // the second pass really ran, and threw (RA-108)
    expect(out.merged).toEqual([]);
  });

  it('keeps the better of the two when the second selection is shorter than the first', async () => {
    const refreshDiscovery = jest.fn().mockResolvedValue([disc(3)]);
    selectPlaylist.mockResolvedValueOnce(sel([disc(7), disc(8)])).mockResolvedValueOnce(sel([disc(3)]));

    const out = await generateV2({ ...base, discoveryTracks: [disc(7), disc(8)], refreshDiscovery });

    expect(out.merged.map((t) => t.id)).toEqual(['d7', 'd8']);
  });
});
