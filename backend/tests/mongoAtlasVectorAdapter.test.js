// backend/tests/mongoAtlasVectorAdapter.test.js
const { rawCosineFromAtlasScore } = require('../app/services/vector/mongoAtlasVectorAdapter');

describe('rawCosineFromAtlasScore', () => {
  it('inverts Atlas cosine normalization (1+cos)/2 back to raw cosine', () => {
    expect(rawCosineFromAtlasScore(1)).toBe(1);
    expect(rawCosineFromAtlasScore(0.5)).toBe(0);
    expect(rawCosineFromAtlasScore(0.75)).toBe(0.5);
  });
});

// BE-381 RA-4: an abandoned (timed-out) $vectorSearch must not hold a pool connection forever.
describe('queryNear maxTimeMS', () => {
  const TrackEmbedding = require('../app/models/TrackEmbedding');
  const adapter = require('../app/services/vector/mongoAtlasVectorAdapter');
  const discovery = require('../app/services/discovery/discoveryVectorService');
  let spy;
  beforeEach(() => { spy = jest.spyOn(TrackEmbedding, 'aggregate').mockResolvedValue([]); });
  afterEach(() => spy.mockRestore());

  it('passes a server-side time cap on the aggregate', async () => {
    await adapter.queryNear([0.1, 0.2], { k: 5 });
    const options = spy.mock.calls[0][1];
    expect(options).toEqual(expect.objectContaining({ maxTimeMS: expect.any(Number) }));
  });

  it('the cap outlasts discovery\'s longest retry budget, so it never cuts off a query the retry still waits for', async () => {
    await adapter.queryNear([0.1, 0.2], { k: 5 });
    const retryCeiling = discovery._retryBudgetMs({ DISCOVERY_QUERY_RETRY_BUDGET_MS: '999999' });
    const { maxTimeMS } = spy.mock.calls[0][1];
    expect(maxTimeMS).toBeGreaterThan(retryCeiling);
    expect(maxTimeMS).toBeLessThanOrEqual(retryCeiling + 5000); // bounded: an abandoned query is not left running for minutes
  });
});
