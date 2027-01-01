'use strict';

const mongoose = require('mongoose');

// D-14 (track 6): the receipt of an account deletion (H-47). No user id, no email: it answers only "pending" or
// "done" (H-48, spec r11). The receipt itself is opaque and only its SHA-256 is stored.
const deletionReceiptSchema = new mongoose.Schema({
  receiptHash: { type: String, required: true },
  state:       { type: String, enum: ['pending', 'done'], required: true },
  createdAt:   { type: Date, required: true },
  expiresAt:   { type: Date, required: true },
}, { timestamps: false });

// T5 (owner (b) at deploy): one row per receipt, purged at expiry (30 days).
deletionReceiptSchema.index({ receiptHash: 1 }, { unique: true });
deletionReceiptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('DeletionReceipt', deletionReceiptSchema);
