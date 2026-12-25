'use strict';

/**
 * R-17 (DEC-213, ADR-0019): the old reward lane is retired; the per-moment ledger (services/learning/ledger.js) is
 * what the app learns from. Nothing enqueues a reward job any more: the socket's playback_event and track_skipped
 * doors are no-ops. A job still waiting in the queue from before the deploy is drained here without a write, so
 * rewardevents, trackposteriors and personalweights receive nothing. The worker stays registered for one release
 * so those jobs complete rather than fail and retry; the stores themselves are dropped later (OPEN-04).
 */
async function process() {
  return { bucket: false, posterior: false, novelty: false, weights: false };
}

module.exports = { process };
