'use strict';

// Owner-approved heart-rate learning plan (2026-12-22, T5): track 3 adds LearningRow kind 'hr' and
// `learningRepo.deleteHr(userId)` (ids only). A health-consent withdrawal erases those rows through
// services/privacy/hrLearningPort.js under the step token 'hr-learning'. Nothing is skipped in silence:
//   - the repo ITSELF cannot be resolved (the exact specifier, in Node's and in Jest's message format): no LearningRow
//     collection can hold an 'hr' row, so nothing is erased;
//   - any other MODULE_NOT_FOUND (a sibling path, a dependency inside the repo) or any other load error: rethrown, owed;
//   - a repo with no deleteHr: owed;
//   - deleteHr present: it runs with the user id as a string.
// RA-32 (resilience audit at 5ff6f0e): every case mocks the repo with a module factory, so no case depends on whether
// learningRepo.js happens to exist on the tree (on the merged tree it does, and a real call would reach mongoose).
// RA-35 (and security S2): a withdrawal of a REPLACED grant passes `before`; it runs only on a deleteHr that declares
// the bound (DELETE_HR_BEFORE, or a second parameter), else it is owed: a bound the repo ignores would over-delete.

const SPEC = '../app/repositories/learningRepo';
const PORT_SPEC = '../../repositories/learningRepo';
// The doubles are virtual only while the real file is absent (#380 alone). With track 3's file on the tree a virtual
// mock never intercepts once an earlier suite in the same jest process loaded the real module: jest-resolve caches
// a module's id by (from, name) for the whole run, and the virtual id (no extension) never equals the cached one.
const VIRTUAL = { virtual: !require('fs').existsSync(require('path').join(__dirname, '../app/repositories/learningRepo.js')) };
const ID = 'a1b2c3d4e5f60718293a4b5c';

function notFound(message) {
  const e = new Error(message);
  e.code = 'MODULE_NOT_FOUND';
  return e;
}

function loadPort(repoFactory) {
  let port;
  jest.isolateModules(() => {
    jest.doMock(SPEC, repoFactory, VIRTUAL);
    port = require('../app/services/privacy/hrLearningPort');
  });
  return port;
}

afterEach(() => { jest.dontMock(SPEC); jest.resetModules(); });

describe('the repo itself missing is absent; anything else missing is owed', () => {
  test.each([
    ['Node', `Cannot find module '${PORT_SPEC}'\nRequire stack:\n- /app/services/privacy/hrLearningPort.js`],
    ['Jest', `Cannot find module '${PORT_SPEC}' from 'app/services/privacy/hrLearningPort.js'`],
  ])('the exact specifier, %s format: nothing to erase', async (_fmt, message) => {
    const port = loadPort(() => { throw notFound(message); });
    await expect(port.eraseHrLearning({ userId: ID })).resolves.toEqual({ deleted: 0 });
  });

  test.each([
    ['a sibling path (Node)', `Cannot find module '${PORT_SPEC}Extra'\nRequire stack:\n- /app/services/privacy/hrLearningPort.js`],
    ['a sibling path (Jest)', `Cannot find module '${PORT_SPEC}Extra' from 'app/services/privacy/hrLearningPort.js'`],
    ['a dependency inside the repo', "Cannot find module './learningRepoExtra' from 'app/repositories/learningRepo.js'"],
    ['a package inside the repo', "Cannot find module 'mongoose-extra'\nRequire stack:\n- /app/repositories/learningRepo.js"],
  ])('%s: rethrown, so the step is owed', async (_label, message) => {
    const port = loadPort(() => { throw notFound(message); });
    await expect(port.eraseHrLearning({ userId: ID })).rejects.toThrow(message.split('\n')[0]);
  });

  test('any other load error is rethrown', async () => {
    const port = loadPort(() => { throw new TypeError('boom at load'); });
    await expect(port.eraseHrLearning({ userId: ID })).rejects.toThrow('boom at load');
  });
});

test('a learningRepo without deleteHr: the erasure is owed (throws), never a silent skip', async () => {
  const port = loadPort(() => ({ deleteAll: async () => ({ deleted: 9 }) }));
  await expect(port.eraseHrLearning({ userId: ID })).rejects.toThrow('deleteHr');
});

test('deleteHr present: called with the user id as a string and no bound, its result returned', async () => {
  const calls = [];
  const port = loadPort(() => ({ async deleteHr(...args) { calls.push(args); return { deleted: 3 }; } }));
  const { ObjectId } = require('mongodb');
  const u = new ObjectId();
  await expect(port.eraseHrLearning({ userId: u })).resolves.toEqual({ deleted: 3 });
  expect(calls).toEqual([[String(u)]]);
});

// Track 3's RA-22: no second argument (or {}) deletes all of the user's hr rows, and an invalid bound throws a coded
// DELETE_HR_BAD_BEFORE. So an unbounded erasure omits the option (never `before: undefined`), and a throw is rethrown.
test.each([['omitted', {}], ['undefined', { before: undefined }], ['null', { before: null }]])(
  'before %s: deleteHr gets the user id alone, never an options object', async (_label, extra) => {
    const calls = [];
    const port = loadPort(() => ({ DELETE_HR_BEFORE: true, async deleteHr(...args) { calls.push(args); return { deleted: 1 }; } }));
    await port.eraseHrLearning({ userId: ID, ...extra });
    expect(calls).toEqual([[ID]]);
  },
);

test('a coded DELETE_HR_BAD_BEFORE from deleteHr is rethrown with its code', async () => {
  const port = loadPort(() => ({
    DELETE_HR_BEFORE: true,
    async deleteHr() { throw Object.assign(new Error('deleteHr: bad before'), { code: 'DELETE_HR_BAD_BEFORE' }); },
  }));
  await expect(port.eraseHrLearning({ userId: ID, before: new Date('2026-12-01T00:00:00Z') }))
    .rejects.toMatchObject({ code: 'DELETE_HR_BAD_BEFORE' });
});

describe('a bounded erasure (a replaced grant withdrawn: `before`)', () => {
  const before = new Date('2026-12-01T00:00:00Z');

  test('a deleteHr that does not declare the bound: owed, and it is never called', async () => {
    const calls = [];
    const port = loadPort(() => ({ async deleteHr(userId) { calls.push(userId); return { deleted: 5 }; } }));
    await expect(port.eraseHrLearning({ userId: ID, before })).rejects.toThrow('before');
    expect(calls).toEqual([]);
  });

  test('a deleteHr with a second parameter: called with { before }', async () => {
    const calls = [];
    const port = loadPort(() => ({ async deleteHr(userId, opts) { calls.push([userId, opts]); return { deleted: 2 }; } }));
    await expect(port.eraseHrLearning({ userId: ID, before })).resolves.toEqual({ deleted: 2 });
    expect(calls).toEqual([[ID, { before }]]);
  });

  test('a repo that declares DELETE_HR_BEFORE (a defaulted options parameter): called with { before }', async () => {
    const calls = [];
    const port = loadPort(() => ({
      DELETE_HR_BEFORE: true,
      async deleteHr(userId, { before: b } = {}) { calls.push([userId, b]); return { deleted: 1 }; },
    }));
    await expect(port.eraseHrLearning({ userId: ID, before })).resolves.toEqual({ deleted: 1 });
    expect(calls).toEqual([[ID, before]]);
  });

  test('an invalid bound is refused, never read as no bound', async () => {
    const port = loadPort(() => ({ DELETE_HR_BEFORE: true, async deleteHr() { return { deleted: 99 }; } }));
    await expect(port.eraseHrLearning({ userId: ID, before: new Date('nope') })).rejects.toThrow('before');
  });
});
