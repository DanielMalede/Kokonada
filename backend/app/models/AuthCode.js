'use strict';

const mongoose = require('mongoose');

// D-12 (track 6): one row per 6-digit code sent by email. The email is a keyed hash (services/auth/codes.js
// emailHash), the code is a keyed hash salted with the row's own id, and the field is never named `code`
// (utils/redact.js passes a field of that name through to logs). `attempts` counts wrong tries of this code.
// `action` binds a step-up code to the one action it approves.
const authCodeSchema = new mongoose.Schema({
  emailHash:   { type: String, required: true },
  purpose:     { type: String, enum: ['signup', 'reset', 'email_change', 'step_up'], required: true },
  action:      { type: String, enum: ['export', 'delete', 'password', 'email', 'google_link', 'google_unlink', null], default: null },
  userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  codeHash:    { type: String, required: true },
  attempts:    { type: Number, default: 0, min: 0 },
  createdAt:   { type: Date, required: true },
  expiresAt:   { type: Date, required: true },
  consumedAt:  { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  // RA-8: the send's place in its (emailHash, purpose) chain: 1 + the highest gen seen. A unique index on the chain
  // lets exactly one of N parallel sends take a place, so the cooldown and the send caps hold under concurrency.
  gen:         { type: Number, min: 1 },
}, { timestamps: false });

// T5 (owner (b) at deploy): the per-(email, purpose) window lookup, and the purge. The send and wrong-try limits
// (P-25) are counted from these rows, in MongoDB, so a row is kept for the longest window (the step-up day) and
// purged a day after it was made; a code stops working at `expiresAt` (10 min) whatever its row's age.
// (D-12 put the counters in Redis and the purge at expiresAt; Redis fails open in this app, so the counters live
// here instead.)
authCodeSchema.index({ emailHash: 1, purpose: 1, createdAt: -1 });
authCodeSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });
// T5 (owner (b) at deploy): RA-8's chain. Partial, so a row without a `gen` never takes part; the collection is new in
// this release, so the build on production is of an empty collection.
authCodeSchema.index({ emailHash: 1, purpose: 1, gen: 1 }, { unique: true, partialFilterExpression: { gen: { $type: 'number' } } });

module.exports = mongoose.model('AuthCode', authCodeSchema);
