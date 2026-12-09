'use strict';

process.env.NODE_ENV = 'test';

// Free-tier deployment: the BullMQ consumers run INSIDE the web service (one Railway
// service, no paid worker service) when RUN_WORKERS_IN_PROCESS=true. These tests pin
// the launcher's flag/REDIS gating and the shared error-handler attachment.

const { startInProcessWorkers, attachWorkerHandlers } = require('../app/workers');

const logger = () => ({ log: jest.fn(), warn: jest.fn(), error: jest.fn() });

describe('startInProcessWorkers', () => {
  const OLD_REDIS = process.env.REDIS_URL;
  const OLD_FLAG = process.env.RUN_WORKERS_IN_PROCESS;
  afterEach(() => {
    if (OLD_REDIS === undefined) delete process.env.REDIS_URL; else process.env.REDIS_URL = OLD_REDIS;
    if (OLD_FLAG === undefined) delete process.env.RUN_WORKERS_IN_PROCESS; else process.env.RUN_WORKERS_IN_PROCESS = OLD_FLAG;
  });

  it('is a no-op when the flag is off (default dedicated-worker mode)', () => {
    const start = jest.fn();
    expect(startInProcessWorkers({ enabled: false, start, logger: logger() })).toEqual([]);
    expect(start).not.toHaveBeenCalled();
  });

  it('warns and starts nothing when enabled but REDIS_URL is missing', () => {
    delete process.env.REDIS_URL;
    const start = jest.fn();
    const lg = logger();
    expect(startInProcessWorkers({ enabled: true, start, logger: lg, warmup: jest.fn() })).toEqual([]);
    expect(start).not.toHaveBeenCalled();
    expect(lg.warn).toHaveBeenCalledWith(expect.stringMatching(/REDIS_URL/));
  });

  it('starts workers + attaches error/failed handlers when enabled and REDIS_URL present', () => {
    process.env.REDIS_URL = 'redis://x:6379';
    const w = { on: jest.fn() };
    const start = jest.fn().mockReturnValue([w]);
    const workers = startInProcessWorkers({ enabled: true, start, logger: logger(), warmup: jest.fn() });
    expect(workers).toEqual([w]);
    expect(w.on.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['error', 'failed']));
  });

  it('reads the RUN_WORKERS_IN_PROCESS env flag by default', () => {
    process.env.REDIS_URL = 'redis://x:6379';
    const start = jest.fn().mockReturnValue([]);
    process.env.RUN_WORKERS_IN_PROCESS = 'false';
    expect(startInProcessWorkers({ start, logger: logger(), warmup: jest.fn() })).toEqual([]);
    expect(start).not.toHaveBeenCalled();
    process.env.RUN_WORKERS_IN_PROCESS = 'true';
    startInProcessWorkers({ start, logger: logger(), warmup: jest.fn() });
    expect(start).toHaveBeenCalledTimes(1);
  });
});

// BE-381: the first vector query after a deploy is the cold one (prod 2026-12-09: 2.5 s budget missed,
// no playlist). Boot fires ONE fire-and-forget read-only warm-up so a user's request is not the cold one.
describe('startInProcessWorkers vector warm-up (BE-381)', () => {
  const OLD_REDIS = process.env.REDIS_URL;
  const OLD_OFF = process.env.DISCOVERY_WARMUP_DISABLED;
  beforeEach(() => { process.env.REDIS_URL = 'redis://x:6379'; delete process.env.DISCOVERY_WARMUP_DISABLED; });
  afterEach(() => {
    if (OLD_REDIS === undefined) delete process.env.REDIS_URL; else process.env.REDIS_URL = OLD_REDIS;
    if (OLD_OFF === undefined) delete process.env.DISCOVERY_WARMUP_DISABLED; else process.env.DISCOVERY_WARMUP_DISABLED = OLD_OFF;
  });
  const start = () => jest.fn().mockReturnValue([]);

  it('fires the warm-up exactly once at boot without waiting for it', () => {
    let release;
    const warmup = jest.fn(() => new Promise((r) => { release = r; }));
    const workers = startInProcessWorkers({ enabled: true, start: start(), logger: logger(), warmup });
    expect(workers).toEqual([]); // returned while the warm-up is still pending
    expect(warmup).toHaveBeenCalledTimes(1);
    release();
  });

  it('never lets a rejecting or throwing warm-up escape', async () => {
    const lg = logger();
    expect(() => startInProcessWorkers({ enabled: true, start: start(), logger: lg, warmup: () => Promise.reject(new Error('atlas down')) })).not.toThrow();
    expect(() => startInProcessWorkers({ enabled: true, start: start(), logger: lg, warmup: () => { throw new Error('sync boom'); } })).not.toThrow();
    await new Promise((r) => setImmediate(r)); // an escaped rejection would crash the test run here
  });

  it('is skipped by DISCOVERY_WARMUP_DISABLED=true', () => {
    process.env.DISCOVERY_WARMUP_DISABLED = 'true';
    const warmup = jest.fn();
    startInProcessWorkers({ enabled: true, start: start(), logger: logger(), warmup });
    expect(warmup).not.toHaveBeenCalled();
  });

  it('does not run when workers are not started (flag off)', () => {
    const warmup = jest.fn();
    startInProcessWorkers({ enabled: false, start: start(), logger: logger(), warmup });
    expect(warmup).not.toHaveBeenCalled();
  });
});

describe('vectorIndex.warmUp (BE-381)', () => {
  const vectorIndex = require('../app/services/vector/vectorIndex');
  const embeddingSpace = require('../app/services/vector/embeddingSpace');
  afterEach(() => { vectorIndex.use(null); delete process.env.EMBEDDING_V2_READ; delete process.env.EMBEDDING_V2_WRITE; });

  it('issues ONE read-only query with a fixed unit vector of the live space dim and discovery\'s default k (30 x 6)', async () => {
    const calls = [];
    vectorIndex.use({ queryNear: async (v, o) => { calls.push({ v, o }); return []; }, upsertMany: jest.fn() });
    await vectorIndex.warmUp();
    expect(calls).toHaveLength(1);
    const { dim } = embeddingSpace.spaceFor(embeddingSpace.readVersion());
    expect(calls[0].v).toHaveLength(dim);
    expect(Math.hypot(...calls[0].v)).toBeCloseTo(1, 10);
    expect(calls[0].o).toMatchObject({ k: 180, version: embeddingSpace.readVersion() });
  });

  it('follows the live space (v2 flag -> 135-dim)', async () => {
    process.env.EMBEDDING_V2_READ = 'true';
    process.env.EMBEDDING_V2_WRITE = 'true'; // keeps the stale-read warning out of the log
    const calls = [];
    vectorIndex.use({ queryNear: async (v, o) => { calls.push({ v, o }); return []; } });
    await vectorIndex.warmUp();
    expect(calls[0].o.version).toBe('v2');
    expect(calls[0].v).toHaveLength(embeddingSpace.spaceFor('v2').dim);
  });

  it('never throws, whatever the adapter does', async () => {
    vectorIndex.use({ queryNear: async () => { throw new Error('atlas down'); } });
    await expect(vectorIndex.warmUp()).resolves.toBeUndefined();
    vectorIndex.use({ queryNear: () => { throw new Error('sync'); } });
    await expect(vectorIndex.warmUp()).resolves.toBeUndefined();
  });
});

describe('attachWorkerHandlers', () => {
  it('attaches error + failed to each worker that supports .on', () => {
    const w1 = { on: jest.fn() };
    const w2 = { on: jest.fn() };
    attachWorkerHandlers([w1, w2], logger());
    for (const w of [w1, w2]) {
      expect(w.on.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['error', 'failed']));
    }
  });

  it('skips fakes without .on and never throws', () => {
    expect(() => attachWorkerHandlers([{}, null].filter(Boolean), logger())).not.toThrow();
  });

  it('the attached error handler LOGS a transient failure instead of crashing', () => {
    const w = { on: jest.fn() };
    const lg = logger();
    attachWorkerHandlers([w], lg);
    const errHandler = w.on.mock.calls.find((c) => c[0] === 'error')[1];
    expect(() => errHandler(new Error('redis blip'))).not.toThrow();
    expect(lg.error).toHaveBeenCalledWith(expect.stringMatching(/redis blip/));
  });
});
