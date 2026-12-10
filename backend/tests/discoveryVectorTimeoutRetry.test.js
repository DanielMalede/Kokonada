// backend/tests/discoveryVectorTimeoutRetry.test.js
// BE-381: a COLD first $vectorSearch that misses its budget must be retried once (longer budget),
// because vector discovery is the only candidate source since OPS-587 (the taste library is empty).
// A rejection (index missing) and an empty result must NOT be retried.
const vectorIndex = require('../app/services/vector/vectorIndex');
const { withVectorBudget, withVectorBudgetTimed } = require('../app/services/discovery/withVectorBudget');

const mockCatalog = new Map();
jest.mock('../app/repositories/trackCatalogRepo', () => ({
  getMany: async (keys) => new Map(keys.filter(k => mockCatalog.has(k)).map(k => [k, mockCatalog.get(k)])),
}));
const svc = require('../app/services/discovery/discoveryVectorService');

const HITS = [
  { recordingKey: 'r1', canonicalKey: 'c1', score: 0.9 },
  { recordingKey: 'r2', canonicalKey: 'c2', score: 0.8 },
];
HITS.forEach(h => mockCatalog.set(h.recordingKey, {
  recordingKey: h.recordingKey, canonicalKey: h.canonicalKey, uri: `spotify:track:${h.recordingKey}`,
  title: `T-${h.recordingKey}`, artist: 'A', genres: [],
}));

// Stateful fake: every call is scripted by `plan[i]` — { delayMs, result | error }. It counts calls
// and remembers each call's options, like the real adapter would see them.
function scriptedIndex(plan) {
  const calls = [];
  return {
    calls,
    queryNear: (vector, opts) => {
      const step = plan[Math.min(calls.length, plan.length - 1)];
      calls.push({ dim: vector.length, opts });
      return new Promise((resolve, reject) => setTimeout(
        () => (step.error ? reject(step.error) : resolve(step.result)), step.delayMs || 0));
    },
  };
}

const FIND = { targetFeatures: { bpm: 90, energy: 0.2, valence: 0.3 }, seedGenres: [], excludeCanonicalKeys: new Set(), k: 5, minCosine: 0 };
const metricLine = (spy) => spy.mock.calls.map(c => String(c[0])).filter(l => l.startsWith('[discovery]'));

describe('discovery vector timeout retry (BE-381)', () => {
  let spy;
  beforeEach(() => {
    spy = jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS = '400';
  });
  afterEach(() => {
    spy.mockRestore(); vectorIndex.use(null);
    delete process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS;
  });

  it('retries once when the first query times out, and delivers the retry\'s candidates', async () => {
    const idx = scriptedIndex([{ delayMs: 300, result: HITS }, { delayMs: 5, result: HITS }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 50 });
    expect(idx.calls).toHaveLength(2);
    expect(out.map(t => t.canonicalKey).sort()).toEqual(['c1', 'c2']);
    const lines = metricLine(spy);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/retried=1/);
    expect(lines[0]).toMatch(/indexReady=true/);
  });

  it('does not retry when the first query answers in time', async () => {
    const idx = scriptedIndex([{ delayMs: 5, result: HITS }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 200 });
    expect(idx.calls).toHaveLength(1);
    expect(out).toHaveLength(2);
    expect(metricLine(spy)[0]).toMatch(/retried=0/);
  });

  it('does not retry on a rejection (index missing)', async () => {
    const idx = scriptedIndex([{ delayMs: 1, error: new Error('index missing') }, { delayMs: 1, result: HITS }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 200 });
    expect(idx.calls).toHaveLength(1);
    expect(out).toEqual([]);
    expect(metricLine(spy)[0]).toMatch(/retried=0/);
  });

  it('does not retry on an empty result', async () => {
    const idx = scriptedIndex([{ delayMs: 1, result: [] }, { delayMs: 1, result: HITS }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 200 });
    expect(idx.calls).toHaveLength(1);
    expect(out).toEqual([]);
    expect(metricLine(spy)[0]).toMatch(/retried=0/);
  });

  it('returns [] and still prints the metric when the retry times out too (at most two calls)', async () => {
    process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS = '60';
    const idx = scriptedIndex([{ delayMs: 500, result: HITS }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 30 });
    expect(idx.calls).toHaveLength(2);
    expect(out).toEqual([]);
    const lines = metricLine(spy);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/retried=1/);
    expect(lines[0]).toMatch(/indexReady=false/);
  });

  it('retries with the SAME query vector and options as the first call', async () => {
    const idx = scriptedIndex([{ delayMs: 200, result: HITS }, { delayMs: 1, result: HITS }]);
    vectorIndex.use(idx);
    await svc.find({ ...FIND, budgetMs: 30 });
    expect(idx.calls[1]).toEqual(idx.calls[0]);
  });

  it('clamps the retry budget to a hard ceiling and falls back to the default on garbage', async () => {
    expect(svc._retryBudgetMs({ DISCOVERY_QUERY_RETRY_BUDGET_MS: '999999' })).toBe(8000);
    expect(svc._retryBudgetMs({ DISCOVERY_QUERY_RETRY_BUDGET_MS: '' })).toBe(6000);
    expect(svc._retryBudgetMs({ DISCOVERY_QUERY_RETRY_BUDGET_MS: 'abc' })).toBe(6000);
    expect(svc._retryBudgetMs({})).toBe(6000);
    expect(svc._retryBudgetMs({ DISCOVERY_QUERY_RETRY_BUDGET_MS: '-5' })).toBe(0); // 0 = retry off
    expect(svc._retryBudgetMs({ DISCOVERY_QUERY_RETRY_BUDGET_MS: '0' })).toBe(0);
    expect(svc._retryBudgetMs({ DISCOVERY_QUERY_RETRY_BUDGET_MS: '1500' })).toBe(1500);
  });

  it('retry budget 0 disables the retry', async () => {
    process.env.DISCOVERY_QUERY_RETRY_BUDGET_MS = '0';
    const idx = scriptedIndex([{ delayMs: 200, result: HITS }, { delayMs: 1, result: HITS }]);
    vectorIndex.use(idx);
    const out = await svc.find({ ...FIND, budgetMs: 30 });
    expect(idx.calls).toHaveLength(1);
    expect(out).toEqual([]);
  });

  it('the metric line carries no query data', async () => {
    vectorIndex.use(scriptedIndex([{ delayMs: 1, result: HITS }]));
    await svc.find({ ...FIND, budgetMs: 200 });
    expect(metricLine(spy)[0]).toMatch(/^\[discovery\] candidates=\d+ hits=\d+ kept=\d+ bandKept=-?\d+ latencyMs=\d+ indexReady=(true|false) retried=[01]$/);
  });
});

describe('withVectorBudgetTimed (BE-381)', () => {
  const slow = (ms, val) => new Promise(r => setTimeout(() => r(val), ms));
  it('tells a timeout from a value and from a rejection', async () => {
    expect(await withVectorBudgetTimed(slow(5, ['a']), 100, [])).toEqual({ value: ['a'], timedOut: false });
    expect(await withVectorBudgetTimed(slow(100, ['a']), 10, [])).toEqual({ value: [], timedOut: true });
    expect(await withVectorBudgetTimed(Promise.reject(new Error('boom')), 100, [])).toEqual({ value: [], timedOut: false });
  });
  it('keeps withVectorBudget\'s behaviour', async () => {
    expect(await withVectorBudget(slow(100, ['a']), 10, [])).toEqual([]);
  });
});
