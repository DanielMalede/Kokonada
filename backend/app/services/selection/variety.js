'use strict';

// "כמה גיוון" (docs/contracts P-33, README OPEN-32): the one number the listener's choice changes, the MMR lambda
// of the picks (value = λ·score − (1−λ)·maxSimilarity). Lower means more varied. The mood is never touched: the
// biosonic band, the cosine floor, the hard filters and the LLM prompt are the same at every step.
//
// `middle` is today's fixed 0.7, and so is "no variety" (null: a request_playlist has no plan), which is why the
// v2 path stays byte for byte what it was. Calibrated by tests/variety.golden.test.js: tune the table, not the test.

const { isVocab, VOCAB } = require('../../contracts/wire');

const DEFAULT_LAMBDA = 0.7;

const LAMBDA_BY_STEP = Object.freeze({
  very_close: 0.95,
  close: 0.85,
  middle: DEFAULT_LAMBDA,
  varied: 0.6,
  very_varied: 0.3,
});

/** null (or undefined) is today's 0.7. A value outside the five steps throws: it is never coerced to a step. */
function lambdaFor(variety) {
  if (variety == null) return DEFAULT_LAMBDA;
  if (!isVocab('variety', variety)) throw new Error('variety: not one of the five steps');
  return LAMBDA_BY_STEP[variety];
}

/** The serving path never throws for a preference: an unknown value is the default lambda. */
function lambdaOrDefault(variety) {
  try { return lambdaFor(variety); } catch { return DEFAULT_LAMBDA; }
}

module.exports = { lambdaFor, lambdaOrDefault, DEFAULT_LAMBDA, LAMBDA_BY_STEP, STEPS: VOCAB.variety };
