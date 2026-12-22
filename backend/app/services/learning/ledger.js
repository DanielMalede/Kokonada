'use strict';

// The learning ledger (ADR-0019, DEC-213). Writes rows at a set's end (its plan and its steer presses) and when
// its end-of-set answer is given; forgets exactly (a moment, a facet, everything); folds the live rows for
// "מה Kokonada למדה" and for the next set's start.
//
// What this reads is closed: a moment's taps, context, styles, time, direction, its `steer` rows (src:'user'),
// and its answer's `fit` and `too_soft`/`too_lively`. Anything else handed in — an HR row, an offer answer, a
// skip, "לא הסגנון", "ואיך עכשיו?" — is ignored here, and the schema has no slot for it anyway.

const P = require('../set/params');
const facets = require('./facets');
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
 */
async function writeSetEnd({ moment, rows = [] }) {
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
const forgetFacet = ({ userId, facetKey }) => repo.deleteByFacet(userId, facetKey);
const reset = ({ userId }) => repo.deleteAll(userId);

/** H-09: the folded facets with at least LEARN_MIN_N contributing moments, as copy keys. */
async function learned({ userId, now = new Date() }) {
  const folded = fold(await repo.liveRows(userId, now), now);
  const out = [];
  for (const [facetKey, f] of Object.entries(folded)) {
    if (f.fromMoments < P.LEARN_MIN_N) continue;
    out.push({ facetKey, copyKey: facets.copyKeyOf(facetKey, f.value), fromMoments: f.fromMoments, fromAnswers: f.fromAnswers });
  }
  return { facets: out, resetAt: null };
}

/** The song-energy bias for a new set's start, from the `.energy` facets of its conditions; capped. */
async function energyBias({ userId, conds, now = new Date() }) {
  const folded = fold(await repo.liveRows(userId, now), now);
  let sum = 0;
  let weight = 0;
  for (const c of conds || []) {
    const f = folded[`${c}.energy`];
    if (!f) continue;
    sum += f.value * f.weight;
    weight += f.weight;
  }
  if (weight === 0) return 0;
  return Math.round(clamp1(sum / weight) * P.LEARN_BIAS_MAX * 1000) / 1000;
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

module.exports = { writeSetEnd, writeAnswer, forgetMoment, forgetFacet, reset, learned, energyBias, drawFitAsk };
