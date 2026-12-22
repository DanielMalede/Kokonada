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

async function eraseHrLearning({ userId }) {
  const repo = load();
  if (!repo) return { deleted: 0 };
  if (typeof repo.deleteHr !== 'function') throw new Error('learningRepo has no deleteHr: the heart-rate learning erasure is owed');
  return repo.deleteHr(String(userId));
}

module.exports = { eraseHrLearning };
