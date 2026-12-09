'use strict';

process.env.NODE_ENV = 'test';

// BullMQ is mocked — these tests exercise the seam (lazy construction, graceful
// degradation without Redis), not BullMQ itself.
jest.mock('bullmq', () => {
  class MockQueue {
    constructor(name, opts) {
      MockQueue.instances.push(this);
      this.name = name;
      this.opts = opts;
      this.add = jest.fn().mockResolvedValue({ id: 'job-1' });
      this.close = jest.fn().mockResolvedValue(undefined);
    }
  }
  MockQueue.instances = [];
  class MockWorker {
    constructor(name, processor, opts) {
      MockWorker.instances.push(this);
      this.name = name;
      this.processor = processor;
      this.opts = opts;
    }
  }
  MockWorker.instances = [];
  return { Queue: MockQueue, Worker: MockWorker };
});

jest.mock('ioredis', () => jest.fn());

describe('queues/definitions', () => {
  it('exports the Sprint-1 queue names', () => {
    const { QUEUES } = require('../app/queues/definitions');
    expect(QUEUES.FEATURE_HYDRATION).toBe('feature-hydration');
    expect(QUEUES.EMBEDDING_BUILD).toBe('embedding-build');
    expect(QUEUES.STATE_VECTOR_RECOMPUTE).toBe('state-vector-recompute');
    expect(QUEUES.HEALTH_SAMPLE_RECONCILE).toBe('health-sample-reconcile');
  });
});

describe('queues/queue seam', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.REDIS_URL;
  });

  it('enqueue degrades to a no-op when REDIS_URL is not configured', async () => {
    const { Queue } = require('bullmq');
    const { enqueue } = require('../app/queues/queue');

    const result = await enqueue('feature-hydration', { canonicalKeys: ['a'] });

    expect(result).toEqual({ queued: false, reason: 'redis-unavailable' });
    expect(Queue.instances).toHaveLength(0);
  });

  it('enqueue rejects unknown queue names', async () => {
    const { enqueue } = require('../app/queues/queue');

    await expect(enqueue('not-a-queue', {})).rejects.toThrow(/unknown queue/i);
  });

  it('enqueue lazily constructs one BullMQ queue per name and adds the job', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { Queue } = require('bullmq');
    const { enqueue } = require('../app/queues/queue');

    const first = await enqueue('feature-hydration', { canonicalKeys: ['a'] });
    const second = await enqueue('feature-hydration', { canonicalKeys: ['b'] });

    expect(first).toEqual({ queued: true });
    expect(second).toEqual({ queued: true });
    expect(Queue.instances).toHaveLength(1);
    expect(Queue.instances[0].name).toBe('feature-hydration');
    expect(Queue.instances[0].add).toHaveBeenCalledTimes(2);
    expect(Queue.instances[0].add).toHaveBeenCalledWith(
      'feature-hydration',
      { canonicalKeys: ['a'] },
      expect.any(Object)
    );
  });

  it('scheduleRepeatable adds a repeatable job with the cron pattern', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { Queue } = require('bullmq');
    const { scheduleRepeatable } = require('../app/queues/queue');

    const result = await scheduleRepeatable('state-vector-recompute', '0 4 * * *', {});

    expect(result).toEqual({ scheduled: true });
    const [, , opts] = Queue.instances[0].add.mock.calls[0];
    expect(opts.repeat).toEqual({ pattern: '0 4 * * *' });
  });

  it('registers the global health repair processor', () => {
    const { QUEUES } = require('../app/queues/definitions');
    const { DEFAULT_PROCESSORS } = require('../app/workers');

    expect(DEFAULT_PROCESSORS[QUEUES.HEALTH_SAMPLE_RECONCILE]).toEqual(expect.any(Function));
  });

  it('registers the Spotify token-health processor (BE-053)', () => {
    const { QUEUES } = require('../app/queues/definitions');
    const { DEFAULT_PROCESSORS } = require('../app/workers');

    expect(QUEUES.SPOTIFY_TOKEN_HEALTH).toBe('spotify-token-health');
    expect(DEFAULT_PROCESSORS[QUEUES.SPOTIFY_TOKEN_HEALTH]).toBe(require('../app/workers/spotifyTokenHealth.worker').process);
  });

  it('scheduleRepeatable degrades to a no-op without REDIS_URL', async () => {
    const { scheduleRepeatable } = require('../app/queues/queue');

    const result = await scheduleRepeatable('state-vector-recompute', '0 4 * * *', {});

    expect(result).toEqual({ scheduled: false, reason: 'redis-unavailable' });
  });
});

describe('shadow audit — queue seam under failure', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.REDIS_URL;
  });

  it('a flood of enqueues without REDIS_URL retains nothing (no queue buildup)', async () => {
    const { Queue } = require('bullmq');
    const { enqueue } = require('../app/queues/queue');

    for (let i = 0; i < 1000; i++) {
      await enqueue('feature-hydration', { i });
    }

    expect(Queue.instances).toHaveLength(0);
  });

  it('enqueue resolves {queued:false, reason:redis-error} when the broker rejects — never throws', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { Queue } = require('bullmq');
    const { enqueue } = require('../app/queues/queue');

    await enqueue('feature-hydration', { warm: true });
    Queue.instances[0].add.mockRejectedValueOnce(new Error('Stream isn\'t writeable'));

    await expect(enqueue('feature-hydration', { doomed: true }))
      .resolves.toEqual({ queued: false, reason: 'redis-error' });
  });

  it('scheduleRepeatable also degrades to {scheduled:false, reason:redis-error} on broker failure', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { Queue } = require('bullmq');
    const { enqueue, scheduleRepeatable } = require('../app/queues/queue');

    await enqueue('state-vector-recompute', {});
    Queue.instances[0].add.mockRejectedValueOnce(new Error('connection lost'));

    await expect(scheduleRepeatable('state-vector-recompute', '0 4 * * *', {}))
      .resolves.toEqual({ scheduled: false, reason: 'redis-error' });
  });

  it('producer connections disable the ioredis offline queue (no unbounded command buffering while Redis is down)', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const IORedis = require('ioredis');
    const { enqueue } = require('../app/queues/queue');

    await enqueue('feature-hydration', {});

    expect(IORedis).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ maxRetriesPerRequest: null, enableOfflineQueue: false })
    );
  });
});

// J1 (BE-074). Nothing in the app reads a finished job, and a kept job is a copy of its payload in an
// unencrypted Redis blob for as long as nobody deletes it. Removal is set at both ends: on every job
// a producer adds, and on every worker for a job that carries no option of its own (one queued by
// the code before J1 while a deploy rolls). Real Redis proves the effect in
// rewardJobRetention.redis.test.js; these pin the wiring.
describe('J1 (BE-074) — a finished job is not kept', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.REDIS_URL;
  });

  it('every producer queue deletes a job once it has run, whether it succeeded or failed', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { Queue } = require('bullmq');
    const { enqueue, scheduleRepeatable } = require('../app/queues/queue');

    await enqueue('feature-hydration', {});
    await scheduleRepeatable('session-trim', '30 3 * * *', {});

    expect(Queue.instances).toHaveLength(2);
    for (const queue of Queue.instances) {
      expect(queue.opts.defaultJobOptions).toEqual({ removeOnComplete: true, removeOnFail: true });
    }
  });

  // `true` is right on a job and WRONG on a worker: BullMQ hands a worker's value to its finish
  // script unchanged, and the script reads `keepJobs.count` from it (moveToFinished-14.lua).
  it('every worker deletes a finished job that set nothing itself, as {count: 0} and never as `true`', () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { Worker } = require('bullmq');
    const { startWorkers, DEFAULT_PROCESSORS } = require('../app/workers');

    startWorkers(Object.fromEntries(Object.keys(DEFAULT_PROCESSORS).map((name) => [name, jest.fn()])));

    expect(Worker.instances).toHaveLength(Object.keys(DEFAULT_PROCESSORS).length);
    for (const worker of Worker.instances) {
      expect(worker.opts.removeOnComplete).toEqual({ count: 0 });
      expect(worker.opts.removeOnFail).toEqual({ count: 0 });
    }
  });
});

// J1 (BE-074). BullMQ treats a connection it is handed as SHARED and never closes it, so closing a
// producer queue alone leaves its socket open. A script's exit and a test's teardown need both gone.
describe('queues/queue closeQueues', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.REDIS_URL;
  });

  const trackConnections = () => {
    const IORedis = require('ioredis');
    const opened = [];
    IORedis.mockImplementation(() => {
      const connection = { disconnect: jest.fn() };
      opened.push(connection);
      return connection;
    });
    return opened;
  };

  it('closes every producer queue and disconnects the connection each one was handed', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const opened = trackConnections();
    const { Queue } = require('bullmq');
    const { enqueue, closeQueues } = require('../app/queues/queue');
    await enqueue('feature-hydration', {});
    await enqueue('embedding-build', {});

    await closeQueues();

    expect(Queue.instances).toHaveLength(2);
    for (const queue of Queue.instances) expect(queue.close).toHaveBeenCalledTimes(1);
    expect(opened).toHaveLength(2);
    for (const connection of opened) expect(connection.disconnect).toHaveBeenCalledTimes(1);
  });

  it('disconnects the connection even when closing the queue fails', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const opened = trackConnections();
    const { Queue } = require('bullmq');
    const { enqueue, closeQueues } = require('../app/queues/queue');
    await enqueue('feature-hydration', {});
    Queue.instances[0].close.mockRejectedValueOnce(new Error('Connection is closed.'));

    await expect(closeQueues()).resolves.toBeUndefined();

    expect(opened[0].disconnect).toHaveBeenCalledTimes(1);
  });

  it('a later enqueue opens a fresh queue, and closing twice is harmless', async () => {
    process.env.REDIS_URL = 'redis://example:6379';
    trackConnections();
    const { Queue } = require('bullmq');
    const { enqueue, closeQueues } = require('../app/queues/queue');
    await enqueue('feature-hydration', {});
    await closeQueues();
    await closeQueues();

    await enqueue('feature-hydration', {});

    expect(Queue.instances).toHaveLength(2);
    expect(Queue.instances[1].add).toHaveBeenCalledTimes(1);
    expect(Queue.instances[0].close).toHaveBeenCalledTimes(1);
  });
});

describe('config/redis createConnection', () => {
  beforeEach(() => jest.resetModules());

  it('builds a BullMQ-compatible connection (maxRetriesPerRequest: null)', () => {
    const IORedis = require('ioredis');
    const { createConnection } = require('../app/config/redis');

    createConnection();

    expect(IORedis).toHaveBeenCalledTimes(1);
    const [, opts] = IORedis.mock.calls[0];
    expect(opts.maxRetriesPerRequest).toBeNull();
  });
});

describe('workers/index bootstrap', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.REDIS_URL;
  });

  it('requiring the module constructs no workers (no side effects)', () => {
    const { Worker } = require('bullmq');
    require('../app/workers');

    expect(Worker.instances).toHaveLength(0);
  });

  it('startWorkers returns [] without REDIS_URL', () => {
    const { startWorkers } = require('../app/workers');

    expect(startWorkers({ 'feature-hydration': jest.fn() })).toEqual([]);
  });

  it('startWorkers constructs one Worker per registered processor', () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { Worker } = require('bullmq');
    const { startWorkers } = require('../app/workers');
    const processor = jest.fn();

    const workers = startWorkers({ 'feature-hydration': processor });

    expect(workers).toHaveLength(1);
    expect(Worker.instances[0].name).toBe('feature-hydration');
    expect(Worker.instances[0].processor).toBe(processor);
  });

  it('startWorkers rejects processors for unknown queues', () => {
    process.env.REDIS_URL = 'redis://example:6379';
    const { startWorkers } = require('../app/workers');

    expect(() => startWorkers({ 'not-a-queue': jest.fn() })).toThrow(/unknown queue/i);
  });
});
