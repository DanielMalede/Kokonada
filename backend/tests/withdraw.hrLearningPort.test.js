'use strict';

// Owner-approved heart-rate learning plan (2026-12-22, T5): track 3 adds LearningRow kind 'hr' and
// `learningRepo.deleteHr(userId)` (ids only). A health-consent withdrawal erases those rows through
// services/privacy/hrLearningPort.js under the step token 'hr-learning'. Nothing is skipped in silence:
//   - no learningRepo on the build: no LearningRow collection can hold an 'hr' row, so nothing is erased;
//   - a learningRepo with no deleteHr (track 3 before the plan lands): the erasure is OWED, so the port throws
//     and the withdrawal records 'hr-learning' as pending;
//   - a learningRepo that fails to load (a dependency inside it is missing): rethrown, owed;
//   - deleteHr present: it runs with the user id as a string, and its result is returned.

const SPEC = '../app/repositories/learningRepo';

let mocked = false;
function loadPort(repoFactory) {
  let port;
  jest.isolateModules(() => {
    if (repoFactory) { jest.doMock(SPEC, repoFactory, { virtual: true }); mocked = true; }
    port = require('../app/services/privacy/hrLearningPort');
  });
  return port;
}

afterEach(() => {
  if (mocked) jest.dontMock(SPEC);
  mocked = false;
  jest.resetModules();
});

test('no learningRepo on the build: nothing to erase', async () => {
  const port = loadPort(null);
  await expect(port.eraseHrLearning({ userId: 'a'.repeat(24) })).resolves.toEqual({ deleted: 0 });
});

test('a learningRepo without deleteHr: the erasure is owed (throws), never a silent skip', async () => {
  const port = loadPort(() => ({ deleteAll: async () => ({ deleted: 9 }) }));
  await expect(port.eraseHrLearning({ userId: 'a'.repeat(24) })).rejects.toThrow('deleteHr');
});

test('a learningRepo that fails to load is rethrown, never read as absent', async () => {
  const port = loadPort(() => { const e = new Error("Cannot find module 'mongoose-extra'"); e.code = 'MODULE_NOT_FOUND'; throw e; });
  await expect(port.eraseHrLearning({ userId: 'a'.repeat(24) })).rejects.toThrow('mongoose-extra');
});

test('deleteHr present: called with the user id as a string, its result returned', async () => {
  const calls = [];
  const port = loadPort(() => ({ deleteHr: async (id) => { calls.push(id); return { deleted: 3 }; } }));
  const { ObjectId } = require('mongodb');
  const u = new ObjectId();
  await expect(port.eraseHrLearning({ userId: u })).resolves.toEqual({ deleted: 3 });
  expect(calls).toEqual([String(u)]);
});
