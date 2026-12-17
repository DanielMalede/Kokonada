'use strict';

// The learning ledger's only door to Mongo (D-05). Every erasure is exact: by moment, by facet, or all of a
// user's rows. All three are user-initiated (H-08, H-10, H-11).

const LearningRow = require('../models/LearningRow');

async function insertRows(rows) {
  if (!rows.length) return 0;
  // LearningRow has no encrypted field, so a batched insert is safe here (T7 applies to encrypted models only).
  const out = await LearningRow.insertMany(rows, { ordered: true });
  return out.length;
}

const liveRows = (userId, now = new Date()) => LearningRow.find({ userId, expiresAt: { $gt: now } }).lean();

async function deleteByMoment(userId, momentId) {
  const r = await LearningRow.deleteMany({ userId, momentId });
  return { deleted: r.deletedCount };
}

async function deleteByFacet(userId, facetKey) {
  const r = await LearningRow.deleteMany({ userId, facetKey });
  return { deleted: r.deletedCount };
}

/** A changed end-of-set answer replaces the moment's answer rows (H-07). */
async function deleteAnswers(userId, momentId) {
  const r = await LearningRow.deleteMany({ userId, momentId, kind: 'answer' });
  return { deleted: r.deletedCount };
}

async function deleteAll(userId) {
  const r = await LearningRow.deleteMany({ userId });
  return { deleted: r.deletedCount };
}

module.exports = { insertRows, liveRows, deleteByMoment, deleteByFacet, deleteAnswers, deleteAll };
