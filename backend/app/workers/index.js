'use strict';

const { Worker } = require('bullmq');
const { QUEUES, QUEUE_NAMES } = require('../queues/definitions');
const { createConnection } = require('../config/redis');
const vectorIndex = require('../services/vector/vectorIndex');

// Processor registry — grown phase by phase (embeddings and state-vector
// recompute land later). Injectable so tests and the worker entrypoint can
// pass their own map.
const DEFAULT_PROCESSORS = {
  [QUEUES.FEATURE_HYDRATION]: require('./featureHydration.worker').process,
  [QUEUES.STATE_VECTOR_RECOMPUTE]: require('./stateVector.worker').process,
  [QUEUES.HEALTH_SAMPLE_RECONCILE]: require('./healthSampleReconciliation.worker').process,
  [QUEUES.EMBEDDING_BUILD]: require('./embedding.worker').process,
  [QUEUES.BIOMETRIC_BUFFER]: require('./biometricBuffer.worker').process,
  [QUEUES.RECLASSIFY_UNCLASSIFIED]: require('./reclassify.worker').process,
  [QUEUES.GLOBAL_SEED_INGEST]: require('./globalSeedIngest.worker').process,
  [QUEUES.SESSION_TRIM]: require('./sessionTrim.worker').process,
  [QUEUES.YOUTUBE_RETENTION]: require('./youtubeRetention.worker').process,
  [QUEUES.SPOTIFY_TOKEN_HEALTH]: require('./spotifyTokenHealth.worker').process,
  [QUEUES.DAILY_ANALYSIS]: require('./dailyAnalysis.worker').process,
  [QUEUES.REWARD_INGEST]: require('./rewardIngest.worker').process,
};

// J1 (BE-074): a finished job that set no removal option of its own (one queued before J1, while a
// deploy rolls) is deleted too. `{count: 0}`, NOT `true`: BullMQ passes a worker's value to its
// finish script unchanged and the script reads `keepJobs.count` from it, so `true` there breaks
// every finish (moveToFinished-14.lua; proven on real Redis in rewardJobRetention.redis.test.js).
// A job's own options still win (queues/queue.js sets `true` on every job, the right form there).
const WORKER_REMOVAL = Object.freeze({
  removeOnComplete: Object.freeze({ count: 0 }),
  removeOnFail: Object.freeze({ count: 0 }),
});

function startWorkers(processors = DEFAULT_PROCESSORS) {
  for (const queueName of Object.keys(processors)) {
    if (!QUEUE_NAMES.has(queueName)) {
      throw new Error(`unknown queue "${queueName}"`);
    }
  }
  if (!process.env.REDIS_URL) return [];
  return Object.entries(processors).map(
    ([queueName, processor]) =>
      new Worker(queueName, processor, { connection: createConnection(), ...WORKER_REMOVAL })
  );
}

// BullMQ Workers are EventEmitters: an unhandled 'error' (a transient Redis blip)
// CRASHES the process. Attach handlers so a hiccup or a failed job is logged, never
// fatal. Guarded so injected test fakes need no emitter surface. Shared by both the
// standalone worker entrypoint and the in-process launcher.
function attachWorkerHandlers(workers, logger = console) {
  for (const w of workers) {
    if (typeof w.on === 'function') {
      w.on('error', (err) => logger.error(`[worker] error: ${err?.message ?? err}`));
      w.on('failed', (job, err) => logger.error(`[worker] job ${job?.id ?? '?'} failed: ${err?.message ?? err}`));
    }
  }
  return workers;
}

// FREE-TIER DEPLOYMENT: run the queue consumers INSIDE the web service instead of a
// separate (paid) Railway worker service. Opt-in via RUN_WORKERS_IN_PROCESS=true. Same
// process ⇒ ENCRYPTION_KEY / MONGO_URI parity is automatic (no cross-process key
// mismatch). Defaults OFF, so a future DEDICATED worker service (app/worker.js) never
// double-runs. `start` is injectable for tests. Returns the live workers (for shutdown).
function startInProcessWorkers({
  logger = console,
  enabled = process.env.RUN_WORKERS_IN_PROCESS === 'true',
  start = startWorkers,
  warmup = () => vectorIndex.warmUp(),
} = {}) {
  if (!enabled) return [];
  if (!process.env.REDIS_URL) {
    logger.warn('[worker] RUN_WORKERS_IN_PROCESS is set but REDIS_URL is missing — no in-process workers started');
    return [];
  }
  const workers = start();
  attachWorkerHandlers(workers, logger);
  logger.log(`[worker] in-process mode: consuming ${workers.length} queue(s): ${Object.values(QUEUES).join(', ')}`);
  // BE-381: warm the vector index once at boot so the first user's generation is not the cold query.
  // Fire-and-forget, read-only, no user data; skippable with DISCOVERY_WARMUP_DISABLED=true.
  if (process.env.DISCOVERY_WARMUP_DISABLED !== 'true') {
    try { Promise.resolve(warmup()).catch(() => {}); } catch { /* never blocks or fails boot */ }
  }
  return workers;
}

module.exports = { startWorkers, DEFAULT_PROCESSORS, attachWorkerHandlers, startInProcessWorkers };
