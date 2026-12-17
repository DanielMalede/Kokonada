'use strict';

const mongoose = require('mongoose');
const { VOCAB } = require('../contracts/wire');
const P = require('../services/set/params');

// D-03 · one row of "מה השתנה בדרך", tagged by source so a withdrawal filters by the tag, never by text.
// src:'user' is only ever a steer and lives as long as the moment; src:'hr' is one of the HR kinds and expires
// HR_ROW_RETENTION_DAYS after the row (P-16), and is erased in every moment at a withdrawal (ADR-0020).
// Track 3 writes the user rows; track 4 writes the HR rows through momentRepo.appendRow.

const DAY_MS = 86400000;

const momentRowSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  momentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  src: { type: String, enum: ['user', 'hr'], required: true },
  kind: {
    type: String,
    required: true,
    enum: VOCAB.momentRowKind,
    validate: {
      validator(v) {
        return this.src === 'user' ? VOCAB.momentRowKindUser.includes(v) : VOCAB.momentRowKindHr.includes(v);
      },
      message: 'kind does not match src',
    },
  },
  d: { type: Number, enum: [-1, 1, null], default: null },
  bodyState: {
    type: String,
    enum: [...VOCAB.bodyState, null],
    default: null,
    validate: { validator(v) { return v == null || this.kind === 'body_state'; }, message: 'bodyState only on body_state' },
  },
  at: { type: Date, required: true, default: Date.now },
  atTrack: { type: Number, min: 0, required: true },
  expiresAt: { type: Date, default: undefined },
}, { strict: 'throw' });

momentRowSchema.pre('validate', function setExpiry() {
  if (this.src === 'hr') this.expiresAt = new Date(new Date(this.at).getTime() + P.HR_ROW_RETENTION_DAYS * DAY_MS);
  else this.expiresAt = undefined;
});

// T5 · owner (b) at deploy.
momentRowSchema.index({ userId: 1, momentId: 1, at: 1 });
momentRowSchema.index({ userId: 1, src: 1 });
momentRowSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, partialFilterExpression: { src: 'hr' } });

module.exports = mongoose.model('MomentRow', momentRowSchema);
