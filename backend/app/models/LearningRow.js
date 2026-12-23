'use strict';

const mongoose = require('mongoose');
const P = require('../services/set/params');

// D-05 · the learning ledger (ADR-0019): one row per facet a moment informs. The model is a pure fold of the
// live rows. No field and no facet slot for a heart rate, an offer or its answer, a skip, "לא הסגנון",
// "ואיך עכשיו?", a track or an artist, or journal words. Each row expires on its own clock: createdAt (= the
// moment's) + LEARN_RETENTION_DAYS (90), one window for everyone.
// BE-583 (owner 2026-12-22; DEC-213 as refined): the one heart-rate-derived row is kind `hr`, one per condition per
// set: a value in [-1, 1] saying whether the body followed the set's chosen direction, never a bpm or a window. It
// is kept HR_ROW_RETENTION_DAYS (30) at most (refused here past it), and a withdrawal erases it (learningRepo.deleteHr).
// SEC-379-5: `facetKey` is stored as a keyed pseudonym of "<userId>:<facet>" (HMAC under an HKDF subkey, base64url),
// never in clear: the facet names a mood quadrant, a context and an hour. Only learningRepo writes and reads it, and
// it enforces the facet grammar (services/learning/facets.js) before it pseudonymizes; a clear key is refused here.
const FACET_TAG_RE = /^[A-Za-z0-9_-]{43}$/;

const learningRowSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  momentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  facetKey: { type: String, required: true, match: FACET_TAG_RE },
  value: { type: Number, required: true, min: -1, max: 1 },
  weight: {
    type: Number,
    required: true,
    validate: { validator: (v) => v > 0 && v <= 1, message: 'weight in (0,1]' },
  },
  kind: { type: String, enum: ['plan', 'steer', 'answer', 'hr'], required: true },
  asked: {
    type: Boolean,
    default: null,
    validate: { validator(v) { return v == null || this.kind === 'answer'; }, message: 'asked only on answer rows' },
  },
  createdAt: { type: Date, required: true },
  expiresAt: {
    type: Date,
    required: true,
    validate: {
      validator(v) {
        if (this.kind !== 'hr') return true;
        return v instanceof Date && this.createdAt instanceof Date && v.getTime() - this.createdAt.getTime() <= P.HR_ROW_RETENTION_DAYS * 86400000;
      },
      message: 'hr rows are kept 30 days at most',
    },
  },
}, { strict: 'throw' });

// T5 · owner (b) at deploy.
learningRowSchema.index({ userId: 1, facetKey: 1 });
learningRowSchema.index({ userId: 1, momentId: 1 });
learningRowSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('LearningRow', learningRowSchema);
