'use strict';

const QUEUES = Object.freeze({
  FEATURE_HYDRATION: 'feature-hydration',
  EMBEDDING_BUILD: 'embedding-build',
  STATE_VECTOR_RECOMPUTE: 'state-vector-recompute',
  // Global, identity-free repair pass for authoritative health rows whose projections were not
  // completed before a crash or transient dependency failure.
  HEALTH_SAMPLE_RECONCILE: 'health-sample-reconcile',
  // Precompiles a live-biometric playlist buffer on a confirmed HR band transition,
  // so flipping to Live mode plays instantly (Part 3 shadow-worker buffer).
  BIOMETRIC_BUFFER: 'biometric-buffer',
  // Periodically drains the unclassified-track pool (Groq-outage safety floor): re-evaluates
  // due rows and promotes music into the profile or hard-deletes non-music.
  RECLASSIFY_UNCLASSIFIED: 'reclassify-unclassified',
  // Periodically ingests a bounded batch of CC0 AcousticBrainz records into the provider-agnostic
  // global discovery corpus (flag-gated OFF by default — see GLOBAL_SEED_INGEST_ENABLED).
  GLOBAL_SEED_INGEST: 'global-seed-ingest',
  // Periodically redacts the encrypted sensitive fields (contextPrompt, biometric HR snapshot)
  // on aged PlaylistSessions, keeping the non-sensitive history feed (T3.1 bounded retention).
  SESSION_TRIM: 'session-trim',
  // Enforces the YouTube 30-day data-retention ToS: refreshes connected users' library rows,
  // purges disconnected/stale youtube_music rows (Spotify + mbid corpus untouched). (T3.5)
  YOUTUBE_RETENTION: 'youtube-retention',
  // BE-053 (CMP-139): the daily Spotify token-health run — refreshes linked users' tokens, marks a
  // suspected revocation, and confirms (unlinks and purges) one Spotify still refuses after the
  // re-check. The payload is `{}`: no user id rides on the job.
  SPOTIFY_TOKEN_HEALTH: 'spotify-token-health',
  // Nightly per-user consolidation (W4-012, A6): baseline refresh, cosinor snapshot, sleep-debt
  // update, CUSUM change-point detection — persisted to MorningState.
  DAILY_ANALYSIS: 'daily-analysis',
  // W4-011: writes the two ADR-0012 learned artifacts from a finished play. The JUDGEMENT is not
  // done here - the job payload carries a bucket address, a bounded reward and a CC0-only Beta
  // delta, never heart-rate samples (a BullMQ payload is an unencrypted Redis blob; S0.2.2).
  // J1 (BE-074): the payload is still health-derived, so a job is deleted once it has run, and
  // account deletion and a health-consent withdrawal remove the user's waiting jobs
  // (queues/userJobPurge.js, which registers this queue).
  REWARD_INGEST: 'reward-ingest',
});

const QUEUE_NAMES = new Set(Object.values(QUEUES));

module.exports = { QUEUES, QUEUE_NAMES };
