'use strict';

// The PlanSnapshot (D-02): frozen at set_start, read by the receipt, "נשארו N דק׳" and the learning. Built only
// from the NextPlan draft, the taps, the context and (optionally) a learned bias computed from the ledger —
// never from a heart rate, a body word, an offer or a regulator output (DEC-208). The builder takes named
// inputs and reads nothing else, so any extra field a caller passes is dropped by construction.

const P = require('./params');
const line = require('./line');
const { isVocab } = require('../../contracts/wire');

const PLAN_KEYS = Object.freeze([
  'v', 'setLenMin', 'dir', 'variety', 'line', 'styles', 'excludeStyles', 'noLearn', 'fitAskDrawn',
  'consentGrantId', 'lang', 'source', 'builtAt',
]);
const DEFAULT_VARIETY = 'middle';
const LANGS = Object.freeze(['he', 'en']);

function deepFreeze(o) {
  if (o && typeof o === 'object' && !(o instanceof Date)) {
    Object.values(o).forEach(deepFreeze);
    Object.freeze(o);
  }
  return o;
}

function refuse(what) {
  const err = new Error(`planSnapshot: ${what}`);
  err.code = 'BAD_PAYLOAD';
  return err;
}

function styleList(list, what) {
  const arr = Array.isArray(list) ? list : [];
  if (arr.length > 3 || !arr.every((s) => isVocab('styleKey', s))) throw refuse(what);
  return [...arr];
}

function idOrNull(v) {
  return v == null ? null : String(v);
}

function finish({ setLenMin, dir, variety, lineObj, styles, excludeStyles, noLearn, fitAskDrawn, consentGrantId, lang, source, now }) {
  if (!isVocab('setLenMin', setLenMin)) throw refuse('setLenMin');
  if (!isVocab('planDir', dir)) throw refuse('dir');
  if (!isVocab('variety', variety)) throw refuse('variety');
  if (!LANGS.includes(lang)) throw refuse('lang');
  if (styles.some((s) => excludeStyles.includes(s))) throw refuse('style overlap');
  return deepFreeze({
    v: 1,
    setLenMin,
    dir,
    variety,
    line: { start: lineObj.start, end: lineObj.end, shape: lineObj.shape },
    styles,
    excludeStyles,
    noLearn: !!noLearn,
    fitAskDrawn: !noLearn && !!fitAskDrawn,
    consentGrantId: idOrNull(consentGrantId),
    lang,
    source,
    builtAt: new Date(now ?? Date.now()).toISOString(),
  });
}

/**
 * From the draft. `learnedBias` is a song-energy offset folded from the learning ledger (ADR-0019), capped at
 * LEARN_BIAS_MAX; it moves the start (and the end with it), nothing else.
 */
function buildPlanSnapshot({ nextPlan, taps, contextKey = null, lang = 'he', consentGrantId = null, fitAskDrawn = false, learnedBias = 0, now }) {
  if (contextKey != null && !isVocab('contextKey', contextKey)) throw refuse('contextKey');
  const persistent = nextPlan?.persistent ?? {};
  const oneShot = nextPlan?.oneShot ?? {};
  const bias = Number.isFinite(learnedBias) ? Math.max(-P.LEARN_BIAS_MAX, Math.min(P.LEARN_BIAS_MAX, learnedBias)) : 0;
  const dir = persistent.dir ?? 'auto';
  if (!isVocab('planDir', dir)) throw refuse('dir');
  const variety = persistent.variety === undefined ? DEFAULT_VARIETY : persistent.variety; // a draft stored before the field reads middle
  const lineObj = line.planLine(line.startEnergy(taps, contextKey) + bias, dir);
  const styles = oneShot.styles != null ? styleList(oneShot.styles, 'oneShot.styles') : styleList(persistent.styles, 'styles');
  return finish({
    setLenMin: persistent.setLenMin ?? 40,
    dir,
    variety,
    lineObj,
    styles,
    excludeStyles: styleList(persistent.excludeStyles, 'excludeStyles'),
    noLearn: oneShot.noLearn === true,
    fitAskDrawn,
    consentGrantId,
    lang,
    source: { kind: 'next', fromMomentId: null },
    now,
  });
}

/** "עוד N דק׳ כאלה" / "לנגן את הסט האחרון": a copy of a moment's plan; consumes nothing of the draft. */
function buildRepeatSnapshot({ plan, momentId, lang = 'he', consentGrantId = null, fitAskDrawn = false, now }) {
  if (!plan || !plan.line) throw refuse('no plan to repeat');
  return finish({
    setLenMin: plan.setLenMin,
    dir: plan.dir,
    variety: plan.variety ?? DEFAULT_VARIETY, // a moment from before the field has none
    lineObj: plan.line,
    styles: styleList(plan.styles, 'styles'),
    excludeStyles: styleList(plan.excludeStyles, 'excludeStyles'),
    noLearn: false,
    fitAskDrawn,
    consentGrantId,
    lang,
    source: { kind: 'repeat', fromMomentId: idOrNull(momentId) },
    now,
  });
}

/** What the phone sees (S-02): no consentGrantId, no source, no builtAt. */
function publicPlan(snap) {
  if (!snap) return null;
  return {
    v: snap.v,
    setLenMin: snap.setLenMin,
    dir: snap.dir,
    variety: snap.variety ?? DEFAULT_VARIETY,
    line: { ...snap.line },
    styles: [...snap.styles],
    excludeStyles: [...snap.excludeStyles],
    noLearn: snap.noLearn,
    fitAskDrawn: snap.fitAskDrawn,
    lang: snap.lang,
  };
}

module.exports = { buildPlanSnapshot, buildRepeatSnapshot, publicPlan, deepFreeze, PLAN_KEYS };
