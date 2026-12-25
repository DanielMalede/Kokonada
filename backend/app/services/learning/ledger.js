'use strict';

// The learning ledger (ADR-0019, DEC-213). Writes rows at a set's end (its plan and its steer presses) and when
// its end-of-set answer is given; forgets exactly (a moment, a facet, everything); folds the live rows for
// "מה Kokonada למדה" and for the next set's start.
//
// What this reads is closed: a moment's taps, context, styles, time, direction, its `steer` rows (src:'user'),
// and its answer's `fit` and `too_soft`/`too_lively`. Anything else handed in — an HR change row, an offer answer,
// a skip, "לא הסגנון", "ואיך עכשיו?" — is ignored here, and the schema has no slot for it anyway.
// BE-583 (owner 2026-12-22): the one heart-rate input is the set's follow value at its end (`hr`, from
// hrResponse.setValue), written as `hr` rows (30 days) and folded apart from the rest into `hrBias`.

const P = require('../set/params');
const facets = require('./facets');
const hrResponse = require('./hrResponse');
const { fold } = require('./fold');
const repo = require('../../repositories/learningRepo');

const DAY_MS = 86400000;
const DIR_VALUE = Object.freeze({ down: -1, up: 1, stay: 0 });
const FIT_VALUE = Object.freeze({ yes: 1, partial: 0, no: -1 });
const STEER_FULL = P.STEER_MAX_CUM / P.STEER_STEP; // presses that make a full ±1

const clamp1 = (v) => Math.max(-1, Math.min(1, v));

function momentFacts(moment) {
  const plan = moment.plan || {};
  const taps = typeof moment.tapsList === 'function' ? moment.tapsList() : moment.taps;
  return {
    userId: moment.userId,
    momentId: moment._id,
    createdAt: new Date(moment.createdAt),
    plan,
    conds: facets.condsOf({ taps, contextKey: moment.contextKey, styles: plan.styles || [], createdAt: moment.createdAt }),
  };
}

// One window for everyone (owner ruling 2026-12-22): the server holds no age, so no 16–17 special case.
function expiryFor(facts) {
  return new Date(facts.createdAt.getTime() + P.LEARN_RETENTION_DAYS * DAY_MS);
}

// BE-583: an `hr` row keeps HR_ROW_RETENTION_DAYS (30) from the moment.
function hrExpiryFor(facts) {
  return new Date(facts.createdAt.getTime() + P.HR_ROW_RETENTION_DAYS * DAY_MS);
}

function rowsFor(facts, expiresAt, kind, target, value, weight, asked = null) {
  return facts.conds.map((c) => ({
    userId: facts.userId,
    momentId: facts.momentId,
    facetKey: `${c}.${target}`,
    value: clamp1(value),
    weight,
    kind,
    asked: kind === 'answer' ? asked : null,
    createdAt: facts.createdAt,
    expiresAt,
  }));
}

/**
 * At set_end (S-07): the plan's direction and the user's steer presses, one row per condition. `rows` are the
 * moment's change rows; only `src:'user'` steer rows are read. Nothing is written for a noLearn set.
 * BE-583: `hr` is the set's heart-rate follow in [-1, 1] (null when it has none, or when the caller may not use it:
 * the switch is off or the set's grant is no longer current). For a down/up set with no context or `resting` it
 * writes one `hr` row per condition, valued the direction's sign × hr (the body went the chosen way: the plan
 * row's sign; it resisted: the other), weight LEARN_WEIGHTS.hr.
 */
async function writeSetEnd({ moment, rows = [], hr = null }) {
  const facts = momentFacts(moment);
  if (facts.plan.noLearn) return { written: 0 };
  const expiresAt = expiryFor(facts);
  const out = [];
  if (Object.prototype.hasOwnProperty.call(DIR_VALUE, facts.plan.dir)) {
    out.push(...rowsFor(facts, expiresAt, 'plan', 'energy', DIR_VALUE[facts.plan.dir], P.LEARN_WEIGHTS.plan));
  }
  const steers = rows.filter((r) => r && r.src === 'user' && r.kind === 'steer' && (r.d === 1 || r.d === -1));
  if (steers.length) {
    const net = steers.reduce((s, r) => s + r.d, 0);
    if (net !== 0) out.push(...rowsFor(facts, expiresAt, 'steer', 'energy', net / STEER_FULL, P.LEARN_WEIGHTS.steer));
  }
  if (typeof hr === 'number' && Number.isFinite(hr) && hr >= -1 && hr <= 1
    && hrResponse.admits({ dir: facts.plan.dir, contextKey: moment.contextKey ?? null })) {
    out.push(...rowsFor(facts, hrExpiryFor(facts), 'hr', 'energy', DIR_VALUE[facts.plan.dir] * hr + 0, P.LEARN_WEIGHTS.hr));
  }
  // RA-8: idempotent. A retried set_end replaces this moment's set-end rows instead of adding a second copy.
  await repo.deleteSetEnd(facts.userId, facts.momentId);
  return { written: await repo.insertRows(out) };
}

/**
 * At an end-of-set answer (H-07): `fit` and `too_soft`/`too_lively` only. Never `not_style` (Spotify III.13),
 * never `howNow`. `asked` per the answer's mode. Nothing for a noLearn set, and nothing once the moment's window
 * has passed (owner ruling 2026-12-22, round 2): the answer stays on the moment for display and teaches nothing.
 */
async function writeAnswer({ moment, answers, now = new Date() }) {
  const facts = momentFacts(moment);
  if (facts.plan.noLearn || !answers) return { written: 0 };
  const expiresAt = expiryFor(facts);
  if (expiresAt.getTime() <= new Date(now).getTime()) return { written: 0 };
  const asked = answers.mode === 'asked';
  const weight = asked ? P.LEARN_WEIGHTS.answerAsked : P.LEARN_WEIGHTS.answerVolunteered;
  const out = [];
  if (Object.prototype.hasOwnProperty.call(FIT_VALUE, answers.fit)) {
    out.push(...rowsFor(facts, expiresAt, 'answer', 'fit', FIT_VALUE[answers.fit], weight, asked));
  }
  const reasons = Array.isArray(answers.reasons) ? answers.reasons : [];
  const energy = (reasons.includes('too_soft') ? 1 : 0) + (reasons.includes('too_lively') ? -1 : 0);
  if (energy !== 0) out.push(...rowsFor(facts, expiresAt, 'answer', 'energy', energy, weight, asked));
  return { written: await repo.insertRows(out) };
}

const forgetMoment = ({ userId, momentId }) => repo.deleteByMoment(userId, momentId);
/** RA-19: a set end whose grant moved during its write takes its own `hr` rows back. */
const forgetHrOfMoment = ({ userId, momentId }) => repo.deleteHrOfMoment(userId, momentId);
const forgetFacet = ({ userId, facetKey }) => repo.deleteByFacet(userId, facetKey);
const reset = ({ userId }) => repo.deleteAll(userId);

/**
 * H-09: the folded facets with at least LEARN_MIN_N contributing moments, as copy keys. BE-583 (owner D): `fromHeart`
 * says a live `hr` row informs the facet, so the app can say part of it came from the heart rate.
 */
async function learned({ userId, now = new Date() }) {
  const rows = await repo.liveRows(userId, now);
  const folded = fold(rows, now);
  const nowMs = new Date(now).getTime();
  const heart = new Set(rows.filter((r) => r.kind === 'hr' && new Date(r.expiresAt).getTime() > nowMs).map((r) => r.facetKey));
  const out = [];
  for (const [facetKey, f] of Object.entries(folded)) {
    if (f.fromMoments < P.LEARN_MIN_N) continue;
    out.push({ facetKey, copyKey: facets.copyKeyOf(facetKey, f.value), fromMoments: f.fromMoments, fromAnswers: f.fromAnswers, fromHeart: heart.has(facetKey) });
  }
  return { facets: out, resetAt: null };
}

// The weighted mean of the `.energy` facets of `conds` in a fold, in [-1, 1]; 0 when none.
function energyMean(folded, conds) {
  let sum = 0;
  let weight = 0;
  for (const c of conds || []) {
    const f = folded[`${c}.energy`];
    if (!f) continue;
    sum += f.value * f.weight;
    weight += f.weight;
  }
  return weight === 0 ? 0 : clamp1(sum / weight);
}

const r3 = (n) => Math.round(n * 1000) / 1000 + 0;

/**
 * The song-energy offsets for a new set's start, from the `.energy` facets of its conditions: `bias` from the
 * plan, steer and answer rows, capped at LEARN_BIAS_MAX (as before BE-583); `hrBias` from the `hr` rows alone, and
 * only when `hr` is true (the switch is on and the set is built under a current grant), capped at
 * LEARN_HR_BIAS_MAX and never taking |bias + hrBias| past LEARN_BIAS_MAX (owner C2).
 */
async function energyBias({ userId, conds, now = new Date(), hr = false }) {
  const rows = await repo.liveRows(userId, now);
  const bias = r3(energyMean(fold(rows.filter((r) => r.kind !== 'hr'), now), conds) * P.LEARN_BIAS_MAX);
  if (hr !== true) return { bias, hrBias: 0 };
  const raw = r3(energyMean(fold(rows.filter((r) => r.kind === 'hr'), now), conds) * P.LEARN_HR_BIAS_MAX);
  const hrBias = r3(Math.max(-P.LEARN_BIAS_MAX - bias, Math.min(P.LEARN_BIAS_MAX - bias, raw)));
  return { bias, hrBias };
}

/** P-12/P-13: is the fit question asked of this set? Stable answers → one set in three; before → always. */
async function drawFitAsk({ userId, noLearn, rng = Math.random, now = new Date() }) {
  if (noLearn) return false;
  const rows = (await repo.liveRows(userId, now)).filter((r) => r.kind === 'answer' && r.asked === true && r.facetKey.endsWith('.fit'));
  // one outcome per moment (every condition of a moment carries the same fit value)
  const byMoment = new Map();
  for (const r of rows) if (!byMoment.has(String(r.momentId))) byMoment.set(String(r.momentId), { at: r.createdAt, o: (r.value + 1) / 2 });
  const outcomes = [...byMoment.values()].sort((a, b) => new Date(a.at) - new Date(b.at)).map((x) => x.o);
  if (outcomes.length < P.FIT_STABLE_MIN_ASKED) return true;
  const last = outcomes.slice(-P.FIT_STABLE_WINDOW);
  const p = last.reduce((s, o) => s + o, 0) / last.length;
  const brier = last.reduce((s, o) => s + (p - o) ** 2, 0) / last.length;
  if (brier > P.FIT_STABLE_BRIER) return true;
  return rng() < P.FIT_ASK_RATE_STABLE;
}

module.exports = { writeSetEnd, writeAnswer, forgetMoment, forgetHrOfMoment, forgetFacet, reset, learned, energyBias, drawFitAsk };
