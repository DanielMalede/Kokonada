'use strict';

const mongoose = require('mongoose');
const { SENTENCE_REPORT_DAYS } = require('../config/retention');

// BE-843 · H-13 · "לדווח על המשפט הזה" (prototype :963): a person reports the sentence a moment's receipt opens with.
// The sentence is named by its key (the receipt head, a closed list) and its moment, never by its text, and the reason
// is a closed word: no free text and no words of the person are kept. One report per (account, moment, sentence).
// Deleted with its moment (H-08, momentRepo.deleteMoment) and with the account; in the export (H-49). Expires
// SENTENCE_REPORT_DAYS (config/retention.js, P-44) after it was made. A report whose key tells of the heart rate or the strap
// (HEALTH_TELLING) is a heart-rate trace: a withdrawal of health-data consent deletes it (BE-876, owner ruling 2026-12-22).

const DAY_MS = 86400000;
const SENTENCE_KEYS = Object.freeze(['rcpt.head.auto', 'rcpt.head.autoNone', 'rcpt.head.bleWarm', 'rcpt.head.stay', 'rcpt.head.down', 'rcpt.head.up']);
const REPORT_REASONS = Object.freeze(['offensive', 'untrue', 'other']);
const REPORT_LANGS = Object.freeze(['he', 'en']);
// BE-876: one decision per reportable key, whether its sentence speaks of the heart rate or the strap. A new key needs its
// own (sentenceReport.withdrawal.integration.test.js fails without one).
const HEALTH_TELLING = Object.freeze({
  'rcpt.head.auto': false, // where you marked
  'rcpt.head.autoNone': false, // the context and the defaults
  'rcpt.head.bleWarm': true, // the strap is settling; no heart-rate offers until then
  'rcpt.head.stay': false, // the energy holds
  'rcpt.head.down': false, // the energy comes down
  'rcpt.head.up': false, // the energy lifts
});
const HEALTH_TELLING_KEYS = Object.freeze(SENTENCE_KEYS.filter((k) => HEALTH_TELLING[k] === true));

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
module.exports.HEALTH_TELLING = HEALTH_TELLING;
module.exports.HEALTH_TELLING_KEYS = HEALTH_TELLING_KEYS;
