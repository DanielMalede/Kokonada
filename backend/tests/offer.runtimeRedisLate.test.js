'use strict';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

// RA-212: when Redis was configured but not yet connected the first time the offer engine was built, the engine
// stayed on the in-process store and bus for the life of the process: every instance kept its own offers, and a
// withdrawal published on Redis never reached it. Now an engine built in memory while REDIS_URL is set is built
// again on Redis once the client is there; with no REDIS_URL the in-process engine stays (one process, no Redis).

let mockClient = null;
const mockSubs = [];
jest.mock('../app/config/redis', () => ({
  getRedis: () => mockClient,
  createConnection: () => {
    const sub = { on() {}, subscribe: async () => {}, disconnect() {} };
    mockSubs.push(sub);
    return sub;
  },
}));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const runtime = require('../app/services/offers');

afterEach(() => { runtime.shutdownOfferRuntime(); mockClient = null; mockSubs.length = 0; delete process.env.REDIS_URL; });

test('Redis configured but not up at first use: the engine is built again on Redis once it is', () => {
  process.env.REDIS_URL = 'redis://127.0.0.1:1/0';
  const first = runtime.getOfferEngine();
  expect(runtime.getOfferEngine()).toBe(first); // still no client: the same in-process engine
  expect(mockSubs).toHaveLength(0);
  mockClient = { publish: async () => 1, eval: async () => null, get: async () => null };
  const second = runtime.getOfferEngine();
  expect(second).not.toBe(first);
  expect(mockSubs).toHaveLength(1); // the Redis bus's subscriber
  expect(runtime.getOfferEngine()).toBe(second); // and it stays
});

test('no REDIS_URL: the in-process engine stays for the life of the process', () => {
  const first = runtime.getOfferEngine();
  mockClient = null;
  expect(runtime.getOfferEngine()).toBe(first);
});

test('an engine a test injected is never rebuilt, whatever Redis does', () => {
  process.env.REDIS_URL = 'redis://127.0.0.1:1/0';
  const custom = { injected: true };
  runtime.useOfferEngine(custom);
  mockClient = { publish: async () => 1, eval: async () => null, get: async () => null };
  expect(runtime.getOfferEngine()).toBe(custom);
  expect(mockSubs).toHaveLength(0);
});
