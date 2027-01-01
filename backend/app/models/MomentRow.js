'use strict';

const mongoose = require('mongoose');
const { encryptedString, encryptedNumber, bindEncryptedAadOnUpdate } = require('./encryptedField');
const { VOCAB } = require('../contracts/wire');
const P = require('../services/set/params');

// D-03 · one row of "מה השתנה בדרך", tagged by source so a withdrawal filters by the tag, never by text.
// src:'user' is only ever a steer and lives as long as the moment; src:'hr' is one of the HR kinds and expires
// HR_ROW_RETENTION_DAYS after the row (P-16), and is erased in every moment at a withdrawal (ADR-0020).
// Track 3 writes the user rows; track 4 writes the HR rows through momentRepo.appendRow.
// MB-603: `hr_live` carries which device the set's heart rate came from (`source`). It is this store's own kind, never
// on the wire as a row: momentRepo.hrSourcesOf reads it, rowsOf leaves it out.
// SEC-379-6: what the body said (bodyState), the device (source) and which way the row moved the line (d) are encrypted at rest, AAD-bound
// to the owner (ADR-0005); src and kind stay plain, so a withdrawal still filters by the tag. Read rows hydrated
// (momentRepo.rowsOf), never with .lean(), so the getters decrypt.

const DAY_MS = 86400000;
const HR_LIVE = 'hr_live';

function castError(msg) {
  const err = new Error(msg);
  err.name = 'CastError';
  return err;
}

// An encrypted field over a closed set: the value is checked BEFORE it is encrypted (a validator would only ever see
// the ciphertext), then the shared setter binds it to the owner. Null stays null.
function encryptedClosed(base, allowed, label) {
  const field = base({ default: null });
  const encSet = field.set;
  field.set = function set(v) {
    if (v == null) return null;
    if (!allowed.includes(v)) throw castError(`${label}: not in its closed set`);
    return encSet.call(this, String(v));
  };
  return field;
}

// The kinds that move the songs, so the only ones that can say they changed.
const SAYS_CHANGED = Object.freeze(['steer', 'offer_accepted', 'start_offer_accepted']);

const momentRowSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  momentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  src: { type: String, enum: ['user', 'hr'], required: true },
  kind: {
    type: String,
    required: true,
    enum: [...VOCAB.momentRowKind, HR_LIVE],
    validate: {
      validator(v) {
        return this.src === 'user' ? VOCAB.momentRowKindUser.includes(v) : v === HR_LIVE || VOCAB.momentRowKindHr.includes(v);
      },
      message: 'kind does not match src',
    },
  },
  d: encryptedClosed(encryptedNumber, [-1, 1], 'd'),
  bodyState: {
    ...encryptedClosed(encryptedString, VOCAB.bodyState, 'bodyState'),
    validate: { validator(v) { return v == null || this.kind === 'body_state'; }, message: 'bodyState only on body_state' },
  },
  source: encryptedClosed(encryptedString, VOCAB.hrSource, 'source'),
  at: { type: Date, required: true, default: Date.now },
  atTrack: { type: Number, min: 0, required: true },
  // BE-417 / MB-763, BE-869: the steer, or the accepted offer, changed the songs that follow. Only ever true (BE-889): a false
  // on the person's own press could hint at an earlier offer that had taken the room, so it is not kept.
  changed: { type: Boolean, default: undefined, validate: { validator(v) { return v == null || (v === true && SAYS_CHANGED.includes(this.kind)); }, message: 'changed is true, on a change, or absent' } },
  expiresAt: { type: Date, default: undefined },
}, { strict: 'throw', toJSON: { getters: true }, toObject: { getters: true } });

momentRowSchema.pre('validate', function setExpiry() {
  if (this.src === 'hr') this.expiresAt = new Date(new Date(this.at).getTime() + P.HR_ROW_RETENTION_DAYS * DAY_MS);
  else this.expiresAt = undefined;
  if ((this.source != null) !== (this.kind === HR_LIVE)) this.invalidate('source', 'source on hr_live, and only there');
});

// T5 · owner (b) at deploy.
momentRowSchema.index({ userId: 1, momentId: 1, at: 1 });
momentRowSchema.index({ userId: 1, src: 1 });
momentRowSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, partialFilterExpression: { src: 'hr' } });

momentRowSchema.plugin(bindEncryptedAadOnUpdate);

momentRowSchema.statics.HR_LIVE = HR_LIVE;
momentRowSchema.statics.SAYS_CHANGED = SAYS_CHANGED;

module.exports = mongoose.model('MomentRow', momentRowSchema);
