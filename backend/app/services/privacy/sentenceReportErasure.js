'use strict';

// BE-876 (SEC-BP-22; owner ruling 2026-12-22: a withdrawal erases every heart-rate trace). The sentence reports (H-13) whose
// key tells of the heart rate or the strap (models/SentenceReport.js HEALTH_TELLING) go at a withdrawal of health-data
// consent, in every moment of the account; the others keep their own clock. `before` (a withdrawal of a grant a newer one
// replaced): only the reports of the moments made before it, read from the moment's id (an ObjectId minted at set_start).
// T6 · owner (b). Nothing is logged.

const mongoose = require('mongoose');
const SentenceReport = require('../../models/SentenceReport');

async function eraseHealthReports({ userId, before = null }) {
  const q = { userId, sentenceKey: { $in: SentenceReport.HEALTH_TELLING_KEYS } };
  if (before) q.momentId = { $lt: mongoose.Types.ObjectId.createFromTime(Math.floor(new Date(before).getTime() / 1000)) };
  const r = await SentenceReport.deleteMany(q);
  return { deleted: r.deletedCount };
}

// The one list of the keys that tell of the heart rate or the strap: the erasure deletes them at a withdrawal and the report door (H-13)
// refuses to keep them without a current grant (BE-903). Read from the model, never copied.
const HEALTH_TELLING_KEYS = SentenceReport.HEALTH_TELLING_KEYS;

module.exports = { eraseHealthReports, HEALTH_TELLING_KEYS };
