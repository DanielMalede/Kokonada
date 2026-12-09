'use strict';

// Standalone BullMQ worker process. The web dyno (app/index.js) must NEVER run
// workers — Railway runs this as a SEPARATE service (`npm run worker`). Without a
// consumer process the three queues are produced-to but never drained.
//
// override:true mirrors app/index.js so a local .env wins over inherited shell
// vars; in real deployments there is no .env file and platform env vars still win.
require('dotenv').config({ override: true });

const connectDB = require('./config/db');
const { startWorkers, attachWorkerHandlers } = require('./workers');
const { QUEUES } = require('./queues/definitions');

const HEX64 = /^[0-9a-fA-F]{64}$/;

// Build a single-shot, idempotent shutdown handler bound to the live workers.
// Injectable exit/logger keep it unit-testable without killing the test runner.
function makeShutdown(workers, { logger = console, exit = (code) => process.exit(code) } = {}) {
  let closing = false;
  return async function shutdown(signal) {
    if (closing) return; // a second SIGTERM/SIGINT must not double-close
    closing = true;
    logger.log(`[worker] ${signal} received — closing ${workers.length} worker(s)...`);
    try {
      await Promise.all(workers.map((w) => w.close()));
      logger.log('[worker] all workers closed cleanly');
    } catch (err) {
      logger.error(`[worker] error during shutdown: ${err.message}`);
    }
    exit(0);
  };
}

// Deps are injected so the process wiring is exercised in tests without booting
// real Mongo/BullMQ. Returns { workers, shutdown } on success; on a missing
// REDIS_URL it fails LOUDLY via onFatal (default: exit non-zero) so a
// misconfigured Railway worker service crashes instead of idling silently.
async function runWorker({
  connectDB: connect = connectDB,
  startWorkers: start = startWorkers,
  // Lazily defaulted (see the call site): requiring ./queues/queue eagerly would pull a
  // BullMQ producer into every consumer of this module. Injectable for the same reason
  // connectDB/startWorkers are - it is the only step here that opens a Redis socket.
  scheduleRepeatable: schedule = null,
  onFatal = (code) => process.exit(code),
  exit = (code) => process.exit(code),
  logger = console,
} = {}) {
  if (!process.env.REDIS_URL) {
    logger.error(
      '[worker] FATAL: REDIS_URL is not set — no workers started. This process ' +
        'exists only to consume BullMQ queues and is useless without Redis. ' +
        'Set REDIS_URL on the worker service. Exiting non-zero.'
    );
    return onFatal(1);
  }

  // The worker DECRYPTS biometrics in-scope (baseline compute). A missing/malformed
  // ENCRYPTION_KEY silently degrades decryption to NaN → the job caches an EMPTY
  // baseline yet reports success (a green-looking worker producing garbage). Fail
  // loudly. It must also be byte-identical to the web service's key, else the
  // AAD-bound baseline cache the worker writes is undecryptable on the web side —
  // that mismatch can only be caught operationally (see the worker env checklist). (QA4)
  if (!HEX64.test(process.env.ENCRYPTION_KEY || '')) {
    logger.error(
      '[worker] FATAL: ENCRYPTION_KEY must be 64 hex chars (32 bytes) and byte-identical ' +
        'to the web service. Without it, biometric baselines decrypt to NaN silently. Exiting non-zero.'
    );
    return onFatal(1);
  }

  // Wave-0 egress containment: the worker decrypts biometrics and can enqueue LLM work, so it
  // must also refuse to boot in production without a vetted provider — fail-fast parity with
  // app/index.js, never a silent fall-through toward an unvetted endpoint.
  try {
    require('./config/llmProvider').assertVettedLlmProvider();
  } catch (err) {
    logger.error(`[worker] FATAL: ${err.message} Exiting non-zero.`);
    return onFatal(1);
  }

  // SEC366-1: error monitoring on the standalone worker too (app/index.js initialises it for the web
  // process). Without it every worker-side captureException and the token-health run event (OPS-703) are
  // no-ops. No Express app here; a no-op when SENTRY_DSN is not set.
  require('./config/sentry').initSentry(null);

  await connect();
  // J2 (round 1, L3): the app's cache client too, as app/index.js connects it. The daily sweep of deleted
  // accounts' data reads Redis through it, and without it would refuse every night on a standalone worker.
  // connectRedis never throws: a cache that cannot be reached logs a warning and the workers still start.
  await require('./config/redis').connectRedis();

  const workers = start();
  attachWorkerHandlers(workers, logger); // log worker/job errors instead of crashing
  logger.log(
    `[worker] consuming ${workers.length} queue(s): ${Object.values(QUEUES).join(', ')}`
  );

  // Register the flag-gated recurring GLOBAL_SEED_INGEST schedule on the DEDICATED worker path too:
  // app/index.js only registers repeatables on the in-process path, so a standalone worker service
  // would otherwise never enqueue the recurring job. DARK by default (GLOBAL_SEED_INGEST_ENABLED).
  if (process.env.GLOBAL_SEED_INGEST_ENABLED === 'true') {
    const scheduleFn = schedule || require('./queues/queue').scheduleRepeatable;
    await scheduleFn(QUEUES.GLOBAL_SEED_INGEST, process.env.GLOBAL_SEED_CRON || '0 3 * * *', {})
      .then((r) => logger.log(`[globalSeedIngest] repeatable scheduled: ${JSON.stringify(r)}`))
      .catch((e) => logger.error(`[globalSeedIngest] schedule failed: ${e.message}`));
  }

  const shutdown = makeShutdown(workers, { logger, exit });
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return { workers, shutdown };
}

// Only auto-run when invoked directly (`node app/worker.js`), never on require.
if (require.main === module) {
  runWorker().catch((err) => {
    console.error('[worker] fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = { runWorker, makeShutdown };
