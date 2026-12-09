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

module.exports = { withVectorBudget, withVectorBudgetTimed };
