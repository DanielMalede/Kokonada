'use strict';

// Provider track data windows (HX-2), in one place so the model's TTL, the job's cutoff and the
// ledger's read window cannot drift apart. 30 days is the promise (YouTube API Policy III.E.4.c;
// Spotify Developer Terms IV.3.1.a); the daily job cuts at 29 so a once-a-day run never overshoots
// it, and the TTL at 30 is only the backstop.

const PROVIDER_CONTENT_MAX_DAYS = 29;
const SERVE_EVENT_TTL_DAYS = 30;
const SERVE_EVENT_TTL_SECONDS = SERVE_EVENT_TTL_DAYS * 24 * 3600; // 2592000

const UNCLASSIFIED_TTL_SECONDS = PROVIDER_CONTENT_MAX_DAYS * 24 * 3600; // 2505600

// BE-843 / BE-887 (P-44, parameters.md): a sentence report (H-13, models/SentenceReport.js) is kept this long from the
// report. T5: the value is the one first shipped.
const SENTENCE_REPORT_DAYS = 90;

// A PlaylistSession still holding ANY of the five provider fields. Kept HERE, beside the windows and
// free of any model import, because the read-only production verifier needs it: requiring a model
// registers it, and a connected Mongoose then builds its indexes on the production database (M1).
const HOLDS_PROVIDER_CONTENT = Object.freeze({
  $or: [
    { 'trackIds.0': { $exists: true } },
    { 'trackKeys.0': { $exists: true } },
    { 'trackSummary.0': { $exists: true } },
    { 'targetGenres.0': { $exists: true } },
    { externalPlaylistId: { $ne: null } },
  ],
});

module.exports = {
  PROVIDER_CONTENT_MAX_DAYS, SERVE_EVENT_TTL_DAYS, SERVE_EVENT_TTL_SECONDS, UNCLASSIFIED_TTL_SECONDS, HOLDS_PROVIDER_CONTENT, SENTENCE_REPORT_DAYS,
};
