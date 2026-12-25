'use strict';

const mongoose = require('mongoose');

// BE-843 · H-13 · "לדווח על המשפט הזה" (prototype :963): a person reports the sentence a moment's receipt opens with.
// The sentence is named by its key (the receipt head, a closed list) and its moment, never by its text, and the reason
// is a closed word: no free text and no words of the person are kept. One report per (account, moment, sentence).
// Deleted with its moment (H-08, momentRepo.deleteMoment) and with the account; in the export (H-49). Expires
// SENTENCE_REPORT_DAYS after it was made.

const DAY_MS = 86400000;
const SENTENCE_REPORT_DAYS = 90;
const SENTENCE_KEYS = Object.freeze(['rcpt.head.auto', 'rcpt.head.autoNone', 'rcpt.head.bleWarm', 'rcpt.head.stay', 'rcpt.head.down', 'rcpt.head.up']);
const REPORT_REASONS = Object.freeze(['offensive', 'untrue', 'other']);
const REPORT_LANGS = Object.freeze(['he', 'en']);

const sentenceReportSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  momentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  sentenceKey: { type: String, enum: SENTENCE_KEYS, required: true },
  reason: { type: String, enum: REPORT_REASONS, required: true },
  lang: { type: String, enum: [...REPORT_LANGS, null], default: null },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date },
}, { strict: 'throw' });

sentenceReportSchema.pre('validate', function setExpiry() {
  this.expiresAt = new Date(new Date(this.createdAt).getTime() + SENTENCE_REPORT_DAYS * DAY_MS);
});

// T5 · owner (b) at deploy.
sentenceReportSchema.index({ userId: 1, momentId: 1, sentenceKey: 1 }, { unique: true });
sentenceReportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('SentenceReport', sentenceReportSchema);
module.exports.SENTENCE_KEYS = SENTENCE_KEYS;
module.exports.REPORT_REASONS = REPORT_REASONS;
module.exports.REPORT_LANGS = REPORT_LANGS;
module.exports.SENTENCE_REPORT_DAYS = SENTENCE_REPORT_DAYS;
