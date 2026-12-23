'use strict';

// The owner-approved heart-rate learning plan (2026-12-22, T5): track 3 adds LearningRow kind 'hr' and
// `learningRepo.deleteHr(userId)` (ids only). A health-consent withdrawal erases those rows through this port, under
// the step token 'hr-learning' (consent.js). Nothing is ever skipped in silence:
//   - no learningRepo on the build: no LearningRow collection can hold an 'hr' row, so there is nothing to erase;
//   - a learningRepo with no deleteHr (track 3 before the plan lands): the erasure is owed, so this throws and the
//     withdrawal records it as pending;
//   - a learningRepo that is there but fails to load: rethrown (owed), never read as absent.
// Loaded on first use, never at require time (the learning repo's closure reaches the privacy services). Never logs.

const REPO_SPECIFIER = '../../repositories/learningRepo';

function isRepoItselfMissing(err) {
  if (!err || err.code !== 'MODULE_NOT_FOUND') return false;
  const first = String(err.message).split(/\r?\n/, 1)[0];
  // Node: `Cannot find module '<specifier>'`; Jest's resolver adds ` from '<requiring file>'`.
  return first === `Cannot find module '${REPO_SPECIFIER}'` || first.startsWith(`Cannot find module '${REPO_SPECIFIER}' from '`);
}

function load() {
  try {
    return require('../../repositories/learningRepo');
  } catch (err) {
    if (isRepoItselfMissing(err)) return null;
    throw err;
  }
}

// RA-35 / security S2: a withdrawal of a REPLACED grant erases only that era, `before` the newer grant (createdAt <
// before). It runs only on a deleteHr that declares the bound (the repo exports DELETE_HR_BEFORE: true, or deleteHr
// takes a second parameter): a one-parameter deleteHr would ignore it and erase the newer era too, so the step is
// owed instead. A bound that is not a valid date is refused, never read as no bound.
async function eraseHrLearning({ userId, before = null }) {
  const repo = load();
  if (!repo) return { deleted: 0 };
  if (typeof repo.deleteHr !== 'function') throw new Error('learningRepo has no deleteHr: the heart-rate learning erasure is owed');
  if (before === null || before === undefined) return repo.deleteHr(String(userId));
  const bound = new Date(before);
  if (!Number.isFinite(bound.getTime())) throw new Error('hr-learning: an invalid before bound');
  if (repo.DELETE_HR_BEFORE !== true && repo.deleteHr.length < 2) {
    throw new Error('learningRepo.deleteHr does not take a before bound: the replaced era\'s heart-rate learning erasure is owed');
  }
  return repo.deleteHr(String(userId), { before: bound });
}

module.exports = { eraseHrLearning };
