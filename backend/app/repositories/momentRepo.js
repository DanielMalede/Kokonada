'use strict';

// The Moment split's door to Mongo (D-01, D-03, D-04; ADR-0020). Track 4 writes its src:'hr' rows only through
// appendRow, erases them only through eraseHrRows, and mirrors its offer counters through mirrorOffers
// (docs/contracts/README.md § Interfaces a track ships for another).

const mongoose = require('mongoose');
const Moment = require('../models/Moment');
const MomentRow = require('../models/MomentRow');
const MomentTracks = require('../models/MomentTracks'); const SentenceReport = require('../models/SentenceReport'); // BE-843
const { admitHealthProcessing } = require('../services/privacy/healthConsentGate');
const { assertNotErasing, recheckAfterWrite } = require('../services/set/erasing');
const { keyedPseudonym } = require('../utils/encryption');

const isId = (v) => mongoose.isValidObjectId(v) && String(new mongoose.Types.ObjectId(String(v))) === String(v);

/**
 * S-03: the Moment of a set, keyed by its setId. Idempotent: a second call returns the first document. Scoped to
 * the owner (SEC-379-10): a setId that is another user's moment yields { moment: null }, never their document.
 */
// The write doors (create*, appendRow, saveTracks, setAnswers) refuse while the account is being erased (RA-4).
async function createSetMoment({ setId, userId, plan, taps, contextKey, provider, tz = null, createdAt = new Date() }) {
  await assertNotErasing(userId);
  const existing = await Moment.findOne({ _id: setId, userId });
  if (existing) return { moment: existing, created: false };
  try {
    const moment = await Moment.create({
      _id: setId, userId, kind: 'set', createdAt, status: 'playing', taps, contextKey: contextKey ?? null,
      plan: { ...plan, consentGrantId: plan.consentGrantId ?? null, builtAt: new Date(plan.builtAt) },
      provider: provider === 'spotify' ? 'spotify' : null, tz,
    });
    await recheckAfterWrite(userId, () => Moment.deleteOne({ _id: moment._id, userId }));
    return { moment, created: true };
  } catch (err) {
    if (err && err.code === 11000) return { moment: await Moment.findOne({ _id: setId, userId }), created: false };
    throw err;
  }
}

/** H-04: a note saved without music; idempotent by the phone's clientId. */
async function createNote({ userId, clientId, clientAt, taps, contextKey, tz = null }) {
  await assertNotErasing(userId);
  const found = await Moment.findOne({ userId, clientId });
  if (found) return { moment: found, created: false };
  const now = Date.now();
  const at = new Date(clientAt).getTime();
  const DAY = 86400000;
  const createdAt = new Date(Number.isFinite(at) ? Math.min(now + DAY, Math.max(now - DAY, at)) : now);
  try {
    const moment = await Moment.create({ userId, kind: 'note', clientId, createdAt, endedAt: createdAt, status: 'ended', taps, contextKey: contextKey ?? null, tz });
    await recheckAfterWrite(userId, () => Moment.deleteOne({ _id: moment._id, userId }));
    return { moment, created: true };
  } catch (err) {
    if (err && err.code === 11000) return { moment: await Moment.findOne({ userId, clientId }), created: false };
    throw err;
  }
}

async function findOwned(userId, momentId) {
  if (!isId(momentId)) return null;
  return Moment.findOne({ _id: momentId, userId });
}

/**
 * BE-828 (H-61): the account's own note by the client id it saved it under. The filter is the account's, so another
 * account's moment with the same id is never read: a miss and a stranger's id are the same null.
 */
async function findByClientId(userId, clientId) {
  if (typeof clientId !== 'string') return null;
  return Moment.findOne({ userId, clientId });
}

/** Ends the moment once: a retried end (RA-8) keeps the first end time. */
async function endMoment(userId, momentId, endedAt = new Date()) {
  const m = await Moment.findOneAndUpdate({ _id: momentId, userId, status: { $ne: 'ended' } }, { $set: { status: 'ended', endedAt } }, { new: true });
  return m || Moment.findOne({ _id: momentId, userId });
}

/**
 * The change rows of a moment, oldest first, decrypted. Hydrated, never .lean(): bodyState and d are ciphertext
 * at rest and only the model's getters decrypt them (SEC-379-6). `hr_live` is not a change: hrSourcesOf reads it.
 */
async function rowsOf(userId, momentId) {
  const docs = await MomentRow.find({ userId, momentId, kind: { $ne: MomentRow.HR_LIVE } }).sort({ at: 1, _id: 1 });
  return docs.map((r) => ({
    _id: r._id, userId: r.userId, momentId: r.momentId, src: r.src, kind: r.kind,
    d: r.d ?? null, bodyState: r.bodyState ?? null, at: r.at, atTrack: r.atTrack,
    ...(r.changed === true ? { changed: true } : {}), // BE-889
  }));
}

/**
 * MB-603: the device each moment's heart rate came from, as a Map of momentId to `hrSource` (its newest `hr_live` row);
 * a moment with none is absent. One owner-scoped query for a whole page, on { userId, momentId, at }. The caller holds
 * the current-grant check (momentsController).
 */
async function hrSourcesOf(userId, momentIds) {
  if (!momentIds.length) return new Map();
  const docs = await MomentRow.find({ userId, momentId: { $in: momentIds }, src: 'hr', kind: MomentRow.HR_LIVE }).sort({ at: 1, _id: 1 });
  return new Map(docs.map((r) => [String(r.momentId), r.source]));
}

// RA-304: the _id of the one row a `key` names in a moment. Keyed (HMAC), so an id at rest never tells what the row's
// encrypted fields hold (the key of an `hr_live` row names its device).
const rowIdOf = (userId, momentId, key) => Buffer
  .from(keyedPseudonym('kokonada:moment-row-id:v1', `${userId}|${momentId}|${key}`), 'base64url').subarray(0, 12).toString('hex');

/**
 * One row of "מה השתנה בדרך". A src:'hr' row needs a current grant, re-read at write; without one nothing is
 * written ({ ok:false, code:'CONSENT_WITHDRAWN' }). The moment must be the user's. RA-304: with a `key`, a second write
 * of the same key changes nothing and answers ok with the first row's id. It is an insert that finds the row there,
 * never an upsert, after the same checks: a repeat after a withdrawal writes nothing. BE-889: `changed` is kept only when true.
 */
async function appendRow({ userId, momentId, src, kind, d = null, atTrack, bodyState = null, source = null, at = new Date(), key = null, changed = undefined }) {
  await assertNotErasing(userId);
  if (!isId(momentId) || !(await Moment.exists({ _id: momentId, userId }))) return { ok: false, code: 'NOT_FOUND' };
  if (src === 'hr' && !(await admitHealthProcessing(userId))) return { ok: false, code: 'CONSENT_WITHDRAWN' };
  const _id = key ? rowIdOf(userId, momentId, key) : null;
  let row;
  try {
    row = await MomentRow.create({ ...(_id ? { _id } : {}), userId, momentId, src, kind, d, bodyState, source, at, atTrack, ...(changed === true ? { changed } : {}) });
  } catch (err) {
    if (_id && err && err.code === 11000) return { ok: true, rowId: _id, duplicate: true };
    throw err;
  }
  await recheckAfterWrite(userId, () => MomentRow.deleteOne({ _id: row._id, userId }));
  return { ok: true, rowId: String(row._id) };
}

/** RA-305: takes back the one heart-rate row a `key` names (the set refused the change it told of). */
async function dropHrRow({ userId, momentId, key }) {
  const r = await MomentRow.deleteOne({ _id: rowIdOf(userId, momentId, key), userId, momentId, src: 'hr' });
  return { deleted: r.deletedCount };
}

/** BE-417: takes back the user's own steer rows that have not landed (`atTrack` past `after`) and point the way `d`. */
async function dropWaitingSteers({ userId, momentId, d, after }) {
  const ids = (await rowsOf(userId, momentId)).filter((r) => r.src === 'user' && r.kind === 'steer' && r.d === d && r.atTrack > after).map((r) => r._id);
  if (!ids.length) return { deleted: 0 };
  const r = await MomentRow.deleteMany({ _id: { $in: ids }, userId, momentId, src: 'user' });
  return { deleted: r.deletedCount };
}

/** MB-763: the songs came after the press did, so its oldest `count` rows that way that do not say so yet now say it. */
async function markSteersChanged({ userId, momentId, d, count }) {
  const ids = (await rowsOf(userId, momentId)).filter((r) => r.src === 'user' && r.kind === 'steer' && r.d === d && !r.changed).slice(0, count).map((r) => r._id);
  if (ids.length) await MomentRow.updateMany({ _id: { $in: ids }, userId, momentId, src: 'user' }, { $set: { changed: true } });
}

/**
 * BE-869: the changes these `keys` name changed the songs (with `d`, only those that point that way). It writes on a row that
 * is there and never makes one, so a row a withdrawal erased stays erased.
 */
async function markHrChanged({ userId, momentId, keys, d = null }) {
  const named = new Set(keys.map((key) => rowIdOf(userId, momentId, key)));
  const ids = (await rowsOf(userId, momentId))
    .filter((r) => r.src === 'hr' && named.has(String(r._id)) && MomentRow.SAYS_CHANGED.includes(r.kind) && (d === null || r.d === d)).map((r) => r._id);
  if (ids.length) await MomentRow.updateMany({ _id: { $in: ids }, userId, momentId, src: 'hr' }, { $set: { changed: true } });
}

/** A withdrawal erases the src:'hr' rows in every moment (ADR-0020); `before` bounds it (D-08 rule). */
async function eraseHrRows({ userId, before = null }) {
  const filter = { userId, src: 'hr' };
  if (before) filter.at = { $lt: new Date(before) };
  const r = await MomentRow.deleteMany(filter);
  return { deleted: r.deletedCount };
}

/**
 * D-07: the offer counters, mirrored durably at every `shown` and `answer`. Scoped to the owner (SEC-379-3): a
 * momentId alone never reaches another user's moment. The first argument must be `{ userId, momentId }`.
 */
async function mirrorOffers(owner, { shownCount, declinedDirs, lastShownAtTrack } = {}) {
  if (!owner || typeof owner !== 'object' || !('userId' in owner) || !('momentId' in owner)) {
    throw new TypeError('mirrorOffers({ userId, momentId }, counters)');
  }
  const { userId, momentId } = owner;
  const set = {};
  if (shownCount !== undefined) set['offers.shownCount'] = shownCount;
  if (declinedDirs !== undefined) set['offers.declinedDirs'] = declinedDirs;
  if (lastShownAtTrack !== undefined) set['offers.lastShownAtTrack'] = lastShownAtTrack;
  if (!Object.keys(set).length || !isId(momentId) || !isId(userId)) return { matched: 0 };
  const r = await Moment.updateOne({ _id: momentId, userId }, { $set: set }, { runValidators: true });
  return { matched: r.matchedCount };
}

/** D-04: the tracks that played (at most 50), as IDs only, written once per moment, and only for the owner's own moment. */
async function saveTracks({ userId, momentId, provider, tracks }) {
  if (provider !== 'spotify' || !Array.isArray(tracks) || tracks.length === 0) return null;
  await assertNotErasing(userId);
  if (!isId(momentId) || !(await Moment.exists({ _id: momentId, userId }))) return null;
  // IDs only (owner ruling 2026-12-22, round 2): the title, artist and length the set engine holds are dropped here.
  // RA-8: only a non-empty string is an id; anything else (an object would read "[object Object]") is left out.
  const clean = tracks.slice(0, 50).filter((t) => t && typeof t.id === 'string' && t.id).map((t) => ({ id: t.id }));
  if (clean.length === 0) return null;
  try {
    const doc = await MomentTracks.create({ userId, momentId, provider, tracks: clean });
    await recheckAfterWrite(userId, () => MomentTracks.deleteOne({ _id: doc._id, userId }));
    return doc;
  } catch (err) {
    if (err && err.code === 11000) return MomentTracks.findOne({ userId, momentId });
    throw err;
  }
}

/**
 * BE-417: the songs that were heard, in order, in place of the built ones. Only on the row saveTracks wrote (never an
 * insert: an erased row stays erased), and its age and its expiry stay.
 */
async function replaceTracks({ userId, momentId, tracks }) {
  const clean = (tracks || []).filter((t) => t && typeof t.id === 'string' && t.id).slice(0, 50).map((t) => ({ id: t.id }));
  if (!clean.length) return { matched: 0 };
  const r = await MomentTracks.updateOne({ userId, momentId }, { $set: { tracks: clean } }, { runValidators: true });
  return { matched: r.matchedCount };
}

/** BE-878: the moment's songs, deleted (its Spotify link went while they were written). */
async function dropTracks({ userId, momentId }) {
  const r = await MomentTracks.deleteMany({ userId, momentId });
  return { deleted: r.deletedCount };
}

const tracksOf = (userId, momentId) => MomentTracks.findOne({ userId, momentId, expiresAt: { $gt: new Date() } }).lean();

async function setAnswers(userId, momentId, { fit, reasons, howNow, mode }) {
  await assertNotErasing(userId);
  const m = await findOwned(userId, momentId);
  if (!m) return null;
  m.set('answers.fit', fit);
  m.set('answers.reasons', reasons);
  m.set('answers.howNow', howNow ?? null);
  m.set('answers.mode', mode);
  m.set('answers.answeredAt', new Date());
  await m.save();
  return m;
}

/** H-08: the moment, its rows, its tracks and its sentence reports. A moment that is not there is already deleted. */
async function deleteMoment(userId, momentId) {
  if (!isId(momentId)) return { deleted: 0 };
  const r = await Moment.deleteOne({ _id: momentId, userId });
  await MomentRow.deleteMany({ userId, momentId });
  await MomentTracks.deleteMany({ userId, momentId });
  await SentenceReport.deleteMany({ userId, momentId });
  return { deleted: r.deletedCount };
}

/** H-05: newest first, before `before`. */
async function list(userId, { before = null, limit = 20 } = {}) {
  const filter = { userId };
  if (before) filter.createdAt = { $lt: new Date(before) };
  return Moment.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit);
}

module.exports = {
  createSetMoment, createNote, findOwned, findByClientId, endMoment, rowsOf, hrSourcesOf, appendRow, dropHrRow, eraseHrRows, mirrorOffers,
  saveTracks, replaceTracks, dropTracks, dropWaitingSteers, markSteersChanged, markHrChanged, tracksOf, setAnswers, deleteMoment, list, isId,
};
