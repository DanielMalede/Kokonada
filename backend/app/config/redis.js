const IORedis = require('ioredis');

let client;

// P-47 (BE-915): how long the shared client waits for the answer to one command. A Redis that is connected and silent answered nothing and
// failed nothing, so a deletion or a withdrawal waited with it; now the command fails and its caller goes on as in any outage. For the
// shared client alone, which sends only short commands (tests/redis.sharedClient.structural.test.js): the queues' workers and the
// subscribers wait by design and have their own connections (createConnection). A command that timed out may still have run.
// Two seconds and not more: a withdrawal asks about 16 times in a row, and the phone waits 60 s for it.
const REDIS_COMMAND_TIMEOUT_MS = 2000;

async function connectRedis() {
  client = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
    commandTimeout: REDIS_COMMAND_TIMEOUT_MS,
  });

  client.on('error', () => {}); // suppress noisy reconnect logs in dev
  client.on('ready', () => console.log('Redis connected'));

  try {
    await client.connect();
  } catch {
    console.warn('Redis unavailable — LLM caching disabled, continuing without it');
    client = null;
  }
  return client;
}

function getRedis() {
  return client; // callers must handle null (cache miss) gracefully
}

// BullMQ needs dedicated connections with maxRetriesPerRequest: null (blocking
// commands) — the shared getRedis() client must never be reused for queues.
// Producers pass { enableOfflineQueue: false } to fail fast instead of buffering.
function createConnection(overrides = {}) {
  return new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: null,
    ...overrides,
  });
}

/** True for the error of a command the shared client stopped waiting for (ioredis gives it no class and no code). */
const isCommandTimeout = (err) => err instanceof Error && err.message === 'Command timed out';

module.exports = { connectRedis, getRedis, createConnection, isCommandTimeout, REDIS_COMMAND_TIMEOUT_MS };