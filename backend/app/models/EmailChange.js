'use strict';

const mongoose = require('mongoose');
const { encryptedString, bindEncryptedAadOnUpdate } = require('./encryptedField');

// D-13 (track 6): one email change of an account (H-39…H-41). Both addresses are encrypted at rest under the
// account (ADR-0005 pattern; T7), the undo token is opaque and only its SHA-256 is stored. A row is made pending
// by the request (H-39: `confirmedAt` null, `undoUntil` the code's life) and confirmed by the code (H-40: the undo
// window, 7 days, P-26); `undoneAt` marks the single use of the undo (H-41). `confirmedAt` is the one field the
// pending step adds to D-13.
const emailChangeSchema = new mongoose.Schema({
  userId:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  oldEmail:      encryptedString({ required: true }),
  newEmail:      encryptedString({ required: true }),
  undoTokenHash: { type: String, default: null },
  createdAt:     { type: Date, required: true },
  confirmedAt:   { type: Date, default: null },
  undoUntil:     { type: Date, required: true },
  undoneAt:      { type: Date, default: null },
}, { timestamps: false });

bindEncryptedAadOnUpdate(emailChangeSchema);

// T5 (owner (b) at deploy): the lookups, and the purge a day after the undo window closed.
emailChangeSchema.index({ userId: 1, createdAt: -1 });
emailChangeSchema.index({ undoTokenHash: 1 }, { sparse: true });
emailChangeSchema.index({ undoUntil: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model('EmailChange', emailChangeSchema);
