'use strict';

// H-04…H-08 · the moments. Every read and write is scoped to the caller's own moments; another user's moment is
// "not found". No journal words are read from any body (DEC-215): the handlers read named fields only.

const momentRepo = require('../repositories/momentRepo');
const learningRepo = require('../repositories/learningRepo');
const ledger = require('../services/learning/ledger');
const engine = require('../services/set/setEngine');
const { publicPlan } = require('../services/set/planSnapshot');
const { idempotent, dropMomentRecords } = require('../services/set/idem');
const { isVocab } = require('../contracts/wire');
const { getConsentStatusWithGrant, HEALTH_CONSENT_PURPOSE } = require('../services/privacy/consentState');
const { zoneOf } = require('../utils/timeZone');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const bad = (res) => res.status(400).json({ code: 'BAD_REQUEST' });
const notFound = (res) => res.status(404).json({ code: 'NOT_FOUND' });
const uid = (req) => String(req.user._id);
const isAxis = (n) => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1;

function tapsOf(v) {
  if (!Array.isArray(v) || v.length < 1 || v.length > 3) return null;
  return v.every((t) => t && isAxis(t.x) && isAxis(t.y)) ? v.map((t) => ({ x: t.x, y: t.y })) : null;
}

function planObj(m) {
  if (!m.plan) return null;
  return m.plan.toObject ? m.plan.toObject() : m.plan;
}

// The heart-rate facts of the caller's moments (MB-603), only under each set's own grant (SEC-BP-8): `admitted` false
// shows none. `readRows`, when given, is read inside the same check. Kept to these six lines so the lines the privacy
// declarations cite below stay where they are; the rule itself is heartUnderOwnGrant, at the end of this file.
async function heartOf(userId, moments, readRows = null) {
  return heartUnderOwnGrant(userId, moments, readRows);
}

function summary(m, sources) {
  const hrSource = sources.get(String(m._id)) ?? null;
  const plan = planObj(m);
  return {
    momentId: String(m._id),
    kind: m.kind,
    createdAt: m.createdAt,
    endedAt: m.endedAt ?? null,
    taps: m.tapsList(),
    contextKey: m.contextKey ?? null,
    plan: plan ? { setLenMin: plan.setLenMin, dir: plan.dir, styles: [...plan.styles] } : null,
    answers: { fit: m.answers?.fit ?? null, reasons: [...(m.answers?.reasons ?? [])], howNow: m.howNowValue() },
    tz: m.tz ?? null,
    hrSource,
    hrUsed: hrSource !== null,
  };
}

// H-04
async function createNote(req, res, next) {
  try {
    const { clientId, clientAt, contextKey = null } = req.body || {};
    const taps = tapsOf(req.body?.taps);
    if (typeof clientId !== 'string' || !UUID_RE.test(clientId) || !taps) return bad(res);
    if (contextKey !== null && !isVocab('contextKey', contextKey)) return bad(res);
    if (typeof clientAt !== 'string' || Number.isNaN(Date.parse(clientAt))) return bad(res);
    const { moment, created } = await momentRepo.createNote({ userId: uid(req), clientId, clientAt, taps, contextKey, tz: zoneOf(req.body.tz) });
    return res.status(created ? 201 : 200).json({ momentId: String(moment._id) });
  } catch (err) {
    return next(err);
  }
}

// H-05
async function list(req, res, next) {
  try {
    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) return bad(res);
    let before = null;
    if (req.query.before !== undefined) {
      if (typeof req.query.before !== 'string' || Number.isNaN(Date.parse(req.query.before))) return bad(res);
      before = new Date(req.query.before);
    }
    const items = await momentRepo.list(uid(req), { before, limit });
    const next = items.length === limit ? new Date(items[items.length - 1].createdAt).toISOString() : null;
    const { sources } = await heartOf(uid(req), items);
    return res.json({ items: items.map((m) => summary(m, sources)), next });
  } catch (err) {
    return next(err);
  }
}

// H-06
async function getOne(req, res, next) {
  try {
    const m = await momentRepo.findOwned(uid(req), req.params.momentId);
    if (!m) return notFound(res);
    const { admitted, sources, rows: all } = await heartOf(uid(req), [m], () => momentRepo.rowsOf(uid(req), m._id));
    const rows = all.filter((r) => r.src === 'user' || admitted);
    const t = m.kind === 'set' ? await momentRepo.tracksOf(uid(req), m._id) : null;
    const plan = planObj(m);
    return res.json({
      ...summary(m, sources),
      plan: plan ? publicPlan(plan) : null,
      trail: rows.map((r) => ({ src: r.src, kind: r.kind, d: r.d, bodyState: r.bodyState ?? null, atTrack: r.atTrack, at: r.at, ...(r.changed === undefined ? {} : { changed: r.changed }) })),
      // IDs only (owner ruling 2026-12-22, round 2): the app fetches each title and artist from Spotify by ID.
      tracks: t ? t.tracks.map((x) => ({ id: x.id })) : null,
      tracksExpired: m.kind === 'set' && !t,
    });
  } catch (err) {
    return next(err);
  }
}

const answersOf = (m) => ({
  fit: m.answers?.fit ?? null, reasons: [...(m.answers?.reasons ?? [])], howNow: m.howNowValue(), mode: m.answers?.mode ?? null,
});

// H-07. The idempotency record keeps only { status, momentId } (SEC-379-2): a repeat re-reads the stored answers
// from the moment, so neither the answers nor "how now" ever sit in the live store.
const putAnswers = idempotent('moment_answers', async (req) => {
  const { fit, reasons = [], howNow = null, mode } = req.body || {};
  const fail = { status: 400, body: { code: 'BAD_REQUEST' } };
  if (!isVocab('fit', fit) || (mode !== 'asked' && mode !== 'volunteered')) return fail;
  if (!Array.isArray(reasons) || reasons.length > 3 || !reasons.every((r) => isVocab('reason', r)) || new Set(reasons).size !== reasons.length) return fail;
  if (howNow !== null && !(howNow && isAxis(howNow.x) && isAxis(howNow.y))) return fail;
  const userId = uid(req);
  const m = await momentRepo.findOwned(userId, req.params.momentId);
  if (!m) return { status: 404, body: { code: 'NOT_FOUND' } };
  const plan = planObj(m);
  if (plan && plan.noLearn && mode === 'asked') return { status: 409, body: { code: 'NO_LEARN_SET' } };
  const answers = { fit, reasons: [...reasons], howNow: howNow ? { x: howNow.x, y: howNow.y } : null, mode };
  const saved = await momentRepo.setAnswers(userId, m._id, answers);
  // The display copy (Moment.answers) and the learning rows are two records with two clocks (architect F2).
  await learningRepo.deleteAnswers(userId, m._id);
  await ledger.writeAnswer({ moment: saved, answers });
  return { status: 200, body: { momentId: String(m._id), answers } };
}, {
  record: (out) => ({ status: out.status, momentId: out.body.momentId }),
  replay: async (req, first) => {
    const m = await momentRepo.findOwned(uid(req), first.momentId);
    if (!m) return { status: 404, body: { code: 'NOT_FOUND' } };
    return { status: first.status, body: { momentId: String(m._id), answers: answersOf(m) } };
  },
});

/** "forget" of H-08 and H-61: absent is true; anything but 'true' or 'false' is no answer (null). */
const forgetOf = (q) => (q === undefined ? true : (q === 'true' ? true : (q === 'false' ? false : null)));

/**
 * The one erasure both doors run (H-08, H-61): a playing set stops first, writing no learning for a moment that is
 * going away; then what it taught (forget), the moment with its rows and tracks, and its idempotency records.
 */
async function erase(userId, m, forget) {
  await engine.stopForDeletion({ userId, setId: String(m._id) });
  if (forget) await learningRepo.deleteByMoment(userId, m._id);
  await momentRepo.deleteMoment(userId, m._id);
  // Its idempotency records go with it (SEC-379-2): a repeat must not answer for a moment that is gone.
  await dropMomentRecords(userId, m._id);
}

// H-08
async function remove(req, res, next) {
  try {
    const userId = uid(req);
    const forget = forgetOf(req.query.forget);
    if (forget === null) return bad(res);
    const m = await momentRepo.findOwned(userId, req.params.momentId);
    if (!m) return res.status(204).end(); // a deletion that finds nothing is complete (spec r7)
    await erase(userId, m, forget);
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

// SEC-BP-8: the id of the caller's current health grant, or null (none, withdrawn, stale, or the read failed: closed).
async function currentGrant(userId) {
  try {
    return (await getConsentStatusWithGrant(userId, HEALTH_CONSENT_PURPOSE)).grantId ?? null;
  } catch {
    return null;
  }
}

// SEC-BP-8: a set's heart-rate facts are shown only while the grant it was built under (plan.consentGrantId) is the
// current one, as H-03 does (BE-731), not under any current grant; and the grant is read again after the reads, so a
// withdrawal or a new grant in between shows none. `admitted` is the one moment's verdict (H-06).
async function heartUnderOwnGrant(userId, moments, readRows) {
  const grantId = await currentGrant(userId);
  const own = (m) => {
    const built = m.kind === 'set' ? planObj(m)?.consentGrantId : null;
    return !!grantId && built != null && String(built) === grantId;
  };
  const ids = moments.filter(own).map((m) => m._id);
  let sources = ids.length ? await momentRepo.hrSourcesOf(userId, ids) : new Map();
  const rows = readRows ? await readRows() : null;
  const still = !!grantId && (await currentGrant(userId)) === grantId;
  if (!still) sources = new Map();
  return { admitted: still && moments.length === 1 && own(moments[0]), sources, rows };
}

// H-61 (BE-828): the same deletion for a note the phone knows only by the clientId it saved it under. Always 204 for
// a well-formed id: an unknown id, a repeat and another account's id are one answer, so it never says who has an id.
async function removeByClient(req, res, next) {
  try {
    const userId = uid(req);
    const { clientId } = req.params;
    const forget = forgetOf(req.query.forget);
    if (typeof clientId !== 'string' || !UUID_RE.test(clientId) || forget === null) return bad(res);
    const m = await momentRepo.findByClientId(userId, clientId);
    if (m) await erase(userId, m, forget);
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

module.exports = { createNote, list, getOne, putAnswers, remove, removeByClient };
