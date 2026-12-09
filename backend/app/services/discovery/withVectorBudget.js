// backend/app/services/discovery/withVectorBudget.js
'use strict';

// Bound a vector query by a wall-clock budget that YIELDS to delivery: on timeout OR
// rejection, resolve the fallback (never throw, never block the generation wall-clock).
// `timedOut` is true ONLY when the budget fired first, so a caller can tell "the index was too
// slow" (worth one retry: a cold first $vectorSearch) from "the index answered / refused" (not).
function withVectorBudgetTimed(promise, ms, fallback) {
  let timer;
  const budget = new Promise(resolve => {
    timer = setTimeout(() => resolve({ value: fallback, timedOut: true }), ms);
  });
  return Promise.race([
    Promise.resolve(promise).then(
      value => ({ value, timedOut: false }),
      () => ({ value: fallback, timedOut: false }),
    ),
    budget,
  ]).finally(() => clearTimeout(timer));
}

function withVectorBudget(promise, ms, fallback) {
  return withVectorBudgetTimed(promise, ms, fallback).then(r => r.value);
}

// BE-381: race several in-flight queries and resolve with the first NON-EMPTY array. A rejection
// or an empty/non-array result of one racer never wins while another can still answer; once every
// racer has settled without a non-empty result, resolve `fallback`. Never rejects. The racers'
// rejections are always handled here, so an abandoned one can never become an unhandled rejection.
function firstNonEmpty(promises, fallback) {
  return new Promise(resolve => {
    let pending = promises.length;
    if (!pending) { resolve(fallback); return; }
    const settle = () => { pending -= 1; if (pending === 0) resolve(fallback); };
    for (const p of promises) {
      Promise.resolve(p).then(v => { if (Array.isArray(v) && v.length) resolve(v); else settle(); }, settle);
    }
  });
}

module.exports = { withVectorBudget, withVectorBudgetTimed, firstNonEmpty };
