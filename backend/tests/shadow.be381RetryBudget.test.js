// backend/tests/shadow.be381RetryBudget.test.js
'use strict';
// PR #367 (BE-381) resilience pins: the retry's own budget (RA-1), the boot wiring of the
// warm-up (RA-2), the boot-time rejection guard (RA-3), and a first query that answers after
// its budget (RA-4). Loopback only: injected fakes, no network, no database.
const fc = require('fast-check');
const vectorIndex = require('../app/services/vector/vectorIndex');

const mockCatalog = new Map();
jest.mock('../app/repositories/trackCatalogRepo', () => ({
  getMany: async (keys) => new Map(keys.filter((k) => mockCatalog.has(k)).map((k) => [k, mockCatalog.get(k)])),
}));
const svc = require('../app/services/discovery/discoveryVectorService');
const { startInProcessWorkers } = require('../app/workers');

const HITS = [
  { recordingKey: 'r1', canonicalKey: 'c1', score: 0.9 },
  { recordingKey: 'r2', canonicalKey: 'c2', score: 0.8 },
];
for (const h of HITS) {
  mockCatalog.set(h.recordingKey, {
    recordingKey: h.recordingKey, canonicalKey: h.canonicalKey, uri: `spotify:track:${h.recordingKey}`,
    title: `T-${h.recordingKey}`, artist: 'A', genres: [],
  });
}

// Stateful fake: call i follows plan[i] (the last step repeats); timers are unref'd so an
// abandoned query never holds the run open.
function scriptedIndex(plan) {
  const calls = [];
  return {
    calls,
    queryNear: (vector, opts) => {
      const step = plan[Math.min(calls.length, plan.length - 1)];
      calls.push({ dim: vector.length, opts });
      return new Promise((resolve) => {
        const t = setTimeout(() => resolve(step.result), step.delayMs);
        t.unref?.();
      });
    },
  };
}

const FIND = { targetFeatures: { bpm: 90, energy: 0.2, valence: 0.3 }, seedGenres: [], excludeCanonicalKeys: new Set(), k: 5, minCosine: 0 };
const flush = () => new Promise((r) => setImmediate(r));
const logger = () => ({ log: jest.fn(), warn: jest.fn(), error: jest.fn() });

describe('BE-381 retry budget', () => {
  let spy;
  beforeEach(() => {
    spy = jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS = '600';
  });
  afterEach(() => {
    spy.mockRestore();
    vectorIndex.use(null);
    delete process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS;
  });

  it('RA-1: the retry waits for DISCOVERY_QUERY_RETRY_BUDGET_MS, not DISCOVERY_QUERY_BUDGET_MS', async () => {
    // first never answers in time; the retry answers at 250 ms: past the first budget (50), inside the retry budget (600)
    const idx = scriptedIndex([{ delayMs: 5000, result: HITS }, { delayMs: 250, result: HITS }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 50 });
    expect(idx.calls).toHaveLength(2);
    expect(out.map((t) => t.canonicalKey).sort()).toEqual(['c1', 'c2']);
  });

  it('the parsed retry budget is always finite and inside [0, 8000], whatever the env holds', () => {
    fc.assert(fc.property(
      fc.oneof(fc.string(), fc.double().map(String), fc.integer().map(String), fc.constant(undefined)),
      (raw) => {
        const n = svc._retryBudgetMs(raw === undefined ? {} : { DISCOVERY_QUERY_RETRY_BUDGET_MS: raw });
        return Number.isFinite(n) && n >= 0 && n <= 8000;
      },
    ));
  });
});

describe('BE-381 a late first answer (RA-4, RED at eb6e041)', () => {
  let spy;
  beforeEach(() => {
    spy = jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS = '600';
  });
  afterEach(() => {
    spy.mockRestore();
    vectorIndex.use(null);
    delete process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS;
  });

  it('RA-4: a first query that answers after its budget but before the retry is used, not discarded', async () => {
    // first answers at 150 ms (budget 50 missed); the retry would not answer inside its 600 ms
    const idx = scriptedIndex([{ delayMs: 150, result: HITS }, { delayMs: 5000, result: [] }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 50 });
    expect(out.map((t) => t.canonicalKey).sort()).toEqual(['c1', 'c2']);
  });
});

describe('BE-381 boot wiring', () => {
  const KEYS = ['REDIS_URL', 'DISCOVERY_WARMUP_DISABLED'];
  const saved = {};
  beforeEach(() => {
    for (const k of KEYS) saved[k] = process.env[k];
    process.env.REDIS_URL = 'redis://x:6379'; // as inProcessWorkers.test.js: read for the guard only, `start` is injected
    delete process.env.DISCOVERY_WARMUP_DISABLED;
  });
  afterEach(() => {
    for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
    vectorIndex.use(null);
  });

  it('RA-2: the default warm-up reaches the live vector index once, k=1', async () => {
    const calls = [];
    vectorIndex.use({ queryNear: async (v, o) => { calls.push(o); return []; }, upsertMany: jest.fn() });
    startInProcessWorkers({ enabled: true, start: jest.fn().mockReturnValue([]), logger: logger() });
    await flush();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ k: 1 });
  });

  it('RA-3: a rejecting warm-up never becomes an unhandledRejection at boot', async () => {
    const unhandled = [];
    const onUnhandled = (reason) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      startInProcessWorkers({
        enabled: true, start: jest.fn().mockReturnValue([]), logger: logger(),
        warmup: () => Promise.reject(new Error('atlas down')),
      });
      await flush();
      await flush();
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
    expect(unhandled).toEqual([]);
  });
});
