'use strict';

// SEC366-1 (the security-auditor on #366 at d8e8805, S2): app/worker.js never called initSentry, so on a
// standalone worker service (`npm run worker`) the OPS-703 run event, and every worker-side captureException,
// was a no-op. runWorker now initialises Sentry after its environment checks.
//
// The REAL Sentry SDK through the app's own initSentry; only its transport is swapped for an in-memory one,
// as tests/harness/sentryWire.harness.js does. What runWorker starts is injected or mocked: no Mongo, no
// BullMQ worker, no Redis socket.

process.env.NODE_ENV = 'test';

const envelopes = [];
jest.mock('@sentry/node', () => {
  const real = jest.requireActual('@sentry/node');
  return {
    ...real,
    init: (options) => real.init({
      ...options,
      transport: () => ({
        send: async (envelope) => { envelopes.push(envelope); return {}; },
        flush: async () => true,
      }),
    }),
  };
});
jest.mock('../app/config/redis', () => ({
  connectRedis: jest.fn(async () => null),
  getRedis: jest.fn(() => null),
  createConnection: jest.fn(),
}));

const Sentry = require('@sentry/node');
const sentryConfig = require('../app/config/sentry');
const { runWorker } = require('../app/worker');

const KEYS = ['SENTRY_DSN', 'REDIS_URL', 'ENCRYPTION_KEY', 'GLOBAL_SEED_INGEST_ENABLED'];
const saved = {};
const silent = () => ({ log: jest.fn(), error: jest.fn(), warn: jest.fn() });
let listeners;

beforeEach(() => {
  for (const k of KEYS) saved[k] = process.env[k];
  process.env.REDIS_URL = 'redis://127.0.0.1:6399';
  process.env.ENCRYPTION_KEY = 'a'.repeat(64);
  delete process.env.GLOBAL_SEED_INGEST_ENABLED;
  listeners = { SIGTERM: process.listeners('SIGTERM'), SIGINT: process.listeners('SIGINT') };
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(async () => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  for (const sig of ['SIGTERM', 'SIGINT']) {
    for (const l of process.listeners(sig)) if (!listeners[sig].includes(l)) process.removeListener(sig, l);
  }
  jest.restoreAllMocks();
});
afterAll(async () => { await Sentry.close(2000); });

async function start() {
  return runWorker({
    connectDB: jest.fn(async () => {}),
    startWorkers: jest.fn(() => []),
    onFatal: jest.fn(),
    exit: jest.fn(),
    logger: silent(),
  });
}

it('without SENTRY_DSN, runWorker leaves Sentry off and still starts', async () => {
  delete process.env.SENTRY_DSN;
  const r = await start();
  expect(r.workers).toEqual([]);
  expect(sentryConfig.getSentry()).toBeNull();
});

it('with SENTRY_DSN, runWorker initialises Sentry, so a worker-side event reaches the transport', async () => {
  process.env.SENTRY_DSN = 'https://public@o0.ingest.sentry.io/0'; // never contacted: the transport is swapped
  await start();

  expect(sentryConfig.getSentry()).not.toBeNull();
  sentryConfig.captureMessage('[spotifyRevocation] run needs attention', { level: 'warning', tags: { job: 'spotify-token-health' } });
  await Sentry.flush(2000);
  const events = envelopes.flatMap(([, items]) => items).filter(([h]) => h.type === 'event').map(([, p]) => p);
  expect(events).toHaveLength(1);
  expect(events[0].message).toBe('[spotifyRevocation] run needs attention');
  expect(events[0].tags).toMatchObject({ job: 'spotify-token-health' });
});

it('a failed environment check exits before Sentry is initialised', async () => {
  process.env.SENTRY_DSN = 'https://public@o0.ingest.sentry.io/0';
  delete process.env.REDIS_URL;
  const onFatal = jest.fn();
  const init = jest.spyOn(sentryConfig, 'initSentry');
  await runWorker({ connectDB: jest.fn(), startWorkers: jest.fn(() => []), onFatal, exit: jest.fn(), logger: silent() });
  expect(onFatal).toHaveBeenCalledWith(1);
  expect(init).not.toHaveBeenCalled();
});
