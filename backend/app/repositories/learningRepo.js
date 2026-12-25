'use strict';

// The learning ledger's only door to Mongo (D-05). Every erasure is exact: by moment, by facet, or all of a
// user's rows. All three are user-initiated (H-08, H-10, H-11).
//
// SEC-379-5: a facet key ("tap.neg_low.energy") says which mood quadrant, context and hour a user's music moved with,
// so it is never stored in clear. This door stores a keyed pseudonym of "<userId>:<facet>" (utils/encryption.js
// keyedPseudonym: HMAC-SHA256 under an HKDF subkey of the primary key), deterministic per user, so the ledger still
// groups, folds and forgets by key; two users' same facet are stored apart. Reads map a tag back through the closed
// facet grammar (facets.ALL_FACET_KEYS). Rotating ENCRYPTION_KEY changes every tag: rows written before a rotation
// no longer map back and count for nothing until they expire (TASKS row BE-496).

const mongoose = require('mongoose');
const LearningRow = require('../models/LearningRow');
const { keyedPseudonym } = require('../utils/encryption');
const facets = require('../services/learning/facets');
const { assertNotErasing, recheckAfterWrite } = require('../services/set/erasing');

const TAG_INFO = 'kokonada:learning-facet:v1';

// SEC-379-R3-5: every delete takes ids only. Mongoose drops an undefined filter value, so `{ userId: undefined }` would
// be `{}`: everyone's learning. An id that is not a 24-hex ObjectId (string or ObjectId) deletes nothing.
const ID_RE = /^[0-9a-fA-F]{24}$/;
const isId = (v) => (typeof v === 'string' || v instanceof mongoose.Types.ObjectId) && ID_RE.test(String(v));
const NONE = Object.freeze({ deleted: 0 });

const tagOf = (userId, facetKey) => keyedPseudonym(TAG_INFO, `${String(userId)}:${facetKey}`);

// The last user's tag → facet table (an export maps every row of one user). Keyed by the user and by a probe tag, so
// a changed key never serves a stale table.
let cached = { id: null, probe: null, map: null };
function tagMap(userId) {
  const id = String(userId);
  const probe = tagOf(id, '');
  if (cached.id === id && cached.probe === probe) return cached.map;
  const map = new Map();
  for (const k of facets.ALL_FACET_KEYS) map.set(tagOf(id, k), k);
  cached = { id, probe, map };
  return map;
}

/** The facet a stored tag names for this user, or null. */
function facetKeyOf(userId, tag) {
  return tagMap(userId).get(tag) ?? null;
}

// Rows with their facet named again; a tag that maps to no facet is left out (it can teach nothing).
function named(userId, rows) {
  const m = tagMap(userId);
  const out = [];
  for (const r of rows) {
    const facetKey = m.get(r.facetKey);
    if (facetKey) out.push({ ...r, facetKey });
  }
  return out;
}

async function insertRows(rows) {
  if (!rows.length) return 0;
  // No learning is written back while the account is being erased (RA-4).
  for (const id of new Set(rows.map((r) => String(r.userId)))) await assertNotErasing(id);
  const stored = rows.map((r) => {
    if (!facets.isFacetKey(r.facetKey)) throw new TypeError('learningRepo: not a facet key');
    return { ...r, facetKey: tagOf(r.userId, r.facetKey) };
  });
  // LearningRow has no encrypted field, so a batched insert is safe here (T7 applies to encrypted models only).
  const out = await LearningRow.insertMany(stored, { ordered: true });
  for (const id of new Set(rows.map((r) => String(r.userId)))) {
    await recheckAfterWrite(id, () => LearningRow.deleteMany({ _id: { $in: out.map((d) => d._id) } }));
  }
  return out.length;
}

const liveRows = async (userId, now = new Date()) => named(userId, await LearningRow.find({ userId, expiresAt: { $gt: now } }).lean());

/** Every row of the user (expired ones too), facets named, narrowed by `filter` (momentId, kind). */
const rowsOf = async (userId, filter = {}) => named(userId, await LearningRow.find({ ...filter, userId }).lean());

async function deleteByMoment(userId, momentId) {
  if (!isId(userId) || !isId(momentId)) return { ...NONE };
  const r = await LearningRow.deleteMany({ userId, momentId });
  return { deleted: r.deletedCount };
}

async function deleteByFacet(userId, facetKey) {
  if (!isId(userId) || !facets.isFacetKey(facetKey)) return { ...NONE };
  const r = await LearningRow.deleteMany({ userId, facetKey: tagOf(userId, facetKey) });
  return { deleted: r.deletedCount };
}

/** A changed end-of-set answer replaces the moment's answer rows (H-07). */
async function deleteAnswers(userId, momentId) {
  if (!isId(userId) || !isId(momentId)) return { ...NONE };
  const r = await LearningRow.deleteMany({ userId, momentId, kind: 'answer' });
  return { deleted: r.deletedCount };
}

/** The rows a set's end wrote (its plan, its steer presses and its hr rows), replaced when the set's end is written again (RA-8). */
async function deleteSetEnd(userId, momentId) {
  if (!isId(userId) || !isId(momentId)) return { ...NONE };
  const r = await LearningRow.deleteMany({ userId, momentId, kind: { $in: ['plan', 'steer', 'hr'] } });
  return { deleted: r.deletedCount };
}

/**
 * BE-583: a health-consent withdrawal erases every heart-rate trace (owner 2026-12-22): the user's `hr` rows go; what
 * the user's own taps, presses and answers taught stays. Called by the withdrawal's `hr-learning` step (track 4).
 * `options.before` (a valid Date): only the `hr` rows created before it go, for a withdrawal of a grant a newer one
 * already replaced (track 4's eraseBefore). Anything else given as `before` deletes nothing and throws a coded error
 * (DELETE_HR_BAD_BEFORE, RA-22), so an erasure step handed a bad date fails loudly instead of passing as done.
 * Declared with two parameters so a caller can tell the form is supported (`deleteHr.length >= 2`).
 */
async function deleteHr(userId, options) {
  if (!isId(userId)) return { ...NONE };
  const filter = { userId, kind: 'hr' };
  if (options != null && Object.prototype.hasOwnProperty.call(options, 'before')) {
    const { before } = options;
    if (!(before instanceof Date) || !Number.isFinite(before.getTime())) {
      const err = new TypeError('learningRepo.deleteHr: `before` must be a valid Date');
      err.code = 'DELETE_HR_BAD_BEFORE';
      throw err;
    }
    filter.createdAt = { $lt: before };
  }
  const r = await LearningRow.deleteMany(filter);
  return { deleted: r.deletedCount };
}

/**
 * RA-19 (SEC-379-T3-5): one moment's `hr` rows, for a set end whose health grant moved while its rows were written.
 * Ids only; anything else deletes nothing.
 */
async function deleteHrOfMoment(userId, momentId) {
  if (!isId(userId) || !isId(momentId)) return { ...NONE };
  const r = await LearningRow.deleteMany({ userId, momentId, kind: 'hr' });
  return { deleted: r.deletedCount };
}

async function deleteAll(userId) {
  if (!isId(userId)) return { ...NONE };
  const r = await LearningRow.deleteMany({ userId });
  return { deleted: r.deletedCount };
}

module.exports = { insertRows, liveRows, rowsOf, facetKeyOf, deleteByMoment, deleteByFacet, deleteAnswers, deleteSetEnd, deleteHr, deleteHrOfMoment, deleteAll };
