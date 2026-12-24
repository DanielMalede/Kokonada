'use strict';

// NextPlan (D-06) reads and writes. Validation answers in the new-route codes (H-02); a value outside a closed
// vocabulary is refused, never coerced.

const NextPlan = require('../models/NextPlan');
const { isVocab } = require('../contracts/wire');
const { assertNotErasing, recheckAfterWrite } = require('../services/set/erasing');

class PlanError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

const DEFAULT_VARIETY = 'middle';

const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);

function view(doc) {
  return {
    planVersion: doc.planVersion,
    persistent: {
      setLenMin: doc.persistent.setLenMin,
      dir: doc.persistent.dir,
      variety: doc.persistent.variety ?? DEFAULT_VARIETY, // a draft stored before the field existed reads middle
      styles: [...(doc.persistent.styles || [])],
      excludeStyles: [...(doc.persistent.excludeStyles || [])],
    },
    oneShot: {
      styles: doc.oneShot?.styles == null ? null : [...doc.oneShot.styles],
      noLearn: !!doc.oneShot?.noLearn,
    },
  };
}

// Every door below writes (getOrCreate upserts): none runs while the account is being erased (RA-4).
async function getOrCreate(userId) {
  await assertNotErasing(userId);
  const doc = await NextPlan.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
  await recheckAfterWrite(userId, () => NextPlan.deleteOne({ userId }));
  return view(doc);
}

const PERSISTENT_KEYS = ['setLenMin', 'dir', 'variety', 'styles', 'excludeStyles'];
const ONESHOT_KEYS = ['styles', 'noLearn'];

function onlyKeys(obj, keys) {
  return obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every((k) => keys.includes(k));
}

function styleArray(v, nullable) {
  if (nullable && v === null) return null;
  if (!Array.isArray(v) || !v.every((s) => isVocab('styleKey', s))) throw new PlanError('BAD_REQUEST');
  if (new Set(v).size !== v.length) throw new PlanError('BAD_REQUEST');
  if (v.length > 3) throw new PlanError('TOO_MANY_STYLES');
  return [...v];
}

/** Validates an H-02 body (the GET shape without planVersion). */
function validate(body) {
  if (!onlyKeys(body, ['persistent', 'oneShot']) || !body.persistent || !body.oneShot) throw new PlanError('BAD_REQUEST');
  const { persistent: p, oneShot: o } = body;
  if (!onlyKeys(p, PERSISTENT_KEYS) || !onlyKeys(o, ONESHOT_KEYS)) throw new PlanError('BAD_REQUEST');
  if (!isVocab('setLenMin', p.setLenMin) || !isVocab('planDir', p.dir)) throw new PlanError('BAD_REQUEST');
  // Optional: an older app sends no variety and the stored one stays. Present means one of the five, never null.
  if (Object.prototype.hasOwnProperty.call(p, 'variety') && !isVocab('variety', p.variety)) throw new PlanError('BAD_REQUEST');
  if (typeof o.noLearn !== 'boolean') throw new PlanError('BAD_REQUEST');
  const styles = styleArray(p.styles, false);
  const excludeStyles = styleArray(p.excludeStyles, false);
  const oneShotStyles = styleArray(o.styles, true);
  if (styles.some((s) => excludeStyles.includes(s))) throw new PlanError('STYLE_OVERLAP');
  if (oneShotStyles && oneShotStyles.some((s) => excludeStyles.includes(s))) throw new PlanError('STYLE_OVERLAP');
  return {
    persistent: { setLenMin: p.setLenMin, dir: p.dir, ...(p.variety === undefined ? {} : { variety: p.variety }), styles, excludeStyles },
    oneShot: { styles: oneShotStyles, noLearn: o.noLearn },
  };
}

/** H-02: replace the draft when `ifMatch` is the current planVersion. Never touches a playing set. */
async function put(userId, ifMatch, body) {
  const clean = validate(body);
  await assertNotErasing(userId);
  if (!Number.isInteger(ifMatch)) throw new PlanError('PLAN_VERSION_CONFLICT', 409);
  await getOrCreate(userId);
  // Dotted paths, not the whole `persistent` object: a PUT without `variety` (an older app) must leave the stored one.
  const $set = { oneShot: clean.oneShot };
  for (const [key, value] of Object.entries(clean.persistent)) $set[`persistent.${key}`] = value;
  const doc = await NextPlan.findOneAndUpdate(
    { userId, planVersion: ifMatch },
    { $set, $inc: { planVersion: 1 } },
    { new: true, runValidators: true },
  ).lean();
  if (!doc) throw new PlanError('PLAN_VERSION_CONFLICT', 409);
  return view(doc);
}

/**
 * S-03: compare-and-clear the one-shot fields against what the playing snapshot was built from
 * (`built = { styles, noLearn }`). A field changed since that build is left as it is now.
 */
async function consumeOneShot(userId, built) {
  await assertNotErasing(userId);
  const consumed = { styles: false, noLearn: false };
  if (Array.isArray(built?.styles)) {
    const cur = await NextPlan.findOne({ userId }).lean();
    if (cur && sameList(cur.oneShot?.styles, built.styles)) {
      const r = await NextPlan.updateOne(
        { userId, planVersion: cur.planVersion, 'oneShot.styles': cur.oneShot.styles },
        { $set: { 'oneShot.styles': null }, $inc: { planVersion: 1 } },
      );
      consumed.styles = r.modifiedCount === 1;
    }
  }
  if (built?.noLearn === true) {
    const r = await NextPlan.updateOne(
      { userId, 'oneShot.noLearn': true },
      { $set: { 'oneShot.noLearn': false }, $inc: { planVersion: 1 } },
    );
    consumed.noLearn = r.modifiedCount === 1;
  }
  const after = await getOrCreate(userId);
  return { consumed, planVersion: after.planVersion };
}

module.exports = { getOrCreate, put, consumeOneShot, validate, PlanError };
