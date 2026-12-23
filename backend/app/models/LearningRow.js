'use strict';

const mongoose = require('mongoose');

// D-05 · the learning ledger (ADR-0019): one row per facet a moment informs. The model is a pure fold of the
// live rows. No field and no facet slot for a heart rate or anything derived from it, an offer or its answer,
// a skip, "לא הסגנון", "ואיך עכשיו?", a track or an artist, or journal words. Each row expires on its own
// clock: createdAt (= the moment's) + 365 days, or + 90 days for a row written while the user was 16–17.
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
  kind: { type: String, enum: ['plan', 'steer', 'answer'], required: true },
  asked: {
    type: Boolean,
    default: null,
    validate: { validator(v) { return v == null || this.kind === 'answer'; }, message: 'asked only on answer rows' },
  },
  createdAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
}, { strict: 'throw' });

// T5 · owner (b) at deploy.
learningRowSchema.index({ userId: 1, facetKey: 1 });
learningRowSchema.index({ userId: 1, momentId: 1 });
learningRowSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('LearningRow', learningRowSchema);
