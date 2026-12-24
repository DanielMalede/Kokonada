'use strict';

// RA-31 (resilience audit at 5ff6f0e): nothing on either branch calls setPort.bind({ eraseHrShifts }), so on the merged
// build every withdrawal recorded 'set-hr-shifts' pending. setPort now resolves track 3's set engine itself, the same
// guarded way hrLearningPort resolves learningRepo:
//   - an engine bound by bind() (a test stand-in) runs first;
//   - the engine ITSELF cannot be resolved (the exact specifier, in Node's and in Jest's message format): no live set
//     can hold a shift, so there is nothing to erase;
//   - any other MODULE_NOT_FOUND (a sibling path, a dependency inside the engine) or any other load error: rethrown, owed;
//   - an engine with no eraseHrShifts: owed;
//   - eraseHrShifts present: it runs with the user id as a string.
// Every case mocks the engine with a module factory, so no case depends on whether setEngine.js is on the tree, nor on
// which suite ran before it in the same process.

const SPEC = '../app/services/set/setEngine';
const PORT_SPEC = '../set/setEngine';
// The doubles are virtual only while the real file is absent (#380 alone). With track 3's file on the tree a virtual
// mock never intercepts once an earlier suite in the same jest process loaded the real module: jest-resolve caches
// a module's id by (from, name) for the whole run, and the virtual id (no extension) never equals the cached one.
const VIRTUAL = { virtual: !require('fs').existsSync(require('path').join(__dirname, '../app/services/set/setEngine.js')) };
const ID = 'a1b2c3d4e5f60718293a4b5c';

function notFound(message) {
  const e = new Error(message);
  e.code = 'MODULE_NOT_FOUND';
  return e;
}

function loadPort(engineFactory) {
  let port;
  jest.isolateModules(() => {
    jest.doMock(SPEC, engineFactory, VIRTUAL);
    port = require('../app/services/offers/setPort');
  });
  return port;
}

afterEach(() => { jest.dontMock(SPEC); jest.resetModules(); });

test.each([
  ['Node', `Cannot find module '${PORT_SPEC}'\nRequire stack:\n- /app/services/offers/setPort.js`],
  ['Jest', `Cannot find module '${PORT_SPEC}' from 'app/services/offers/setPort.js'`],
])('the engine itself missing, %s format: nothing to erase', async (_fmt, message) => {
  const port = loadPort(() => { throw notFound(message); });
  await expect(port.eraseHrShifts({ userId: ID })).resolves.toEqual({ erased: 0 });
});

test.each([
  ['a sibling path', `Cannot find module '${PORT_SPEC}Extra' from 'app/services/offers/setPort.js'`],
  ['a dependency inside the engine', "Cannot find module './planRepo' from 'app/services/set/setEngine.js'"],
])('%s missing: rethrown, so the step is owed', async (_label, message) => {
  const port = loadPort(() => { throw notFound(message); });
  await expect(port.eraseHrShifts({ userId: ID })).rejects.toThrow(message);
});

test('any other load error is rethrown', async () => {
  const port = loadPort(() => { throw new TypeError('boom at load'); });
  await expect(port.eraseHrShifts({ userId: ID })).rejects.toThrow('boom at load');
});

test('an engine without eraseHrShifts: owed, never a silent skip', async () => {
  const port = loadPort(() => ({ eraseUser: async () => ({}) }));
  await expect(port.eraseHrShifts({ userId: ID })).rejects.toThrow('eraseHrShifts');
});

test('the engine module\'s own eraseHrShifts runs with no bind(), with the user id as a string', async () => {
  const calls = [];
  const port = loadPort(() => ({ async eraseHrShifts(args) { calls.push(args); return { erased: 1 }; } }));
  const { ObjectId } = require('mongodb');
  const u = new ObjectId();
  await expect(port.eraseHrShifts({ userId: u })).resolves.toEqual({ erased: 1 });
  expect(calls).toEqual([{ userId: String(u) }]);
});

// BE-672 / ARCH-2: a grantId is forwarded as given (track 3 checks it is an id); none is never sent as a key.
test('a grantId is forwarded; without one the engine gets the user id alone', async () => {
  const calls = [];
  const port = loadPort(() => ({ async eraseHrShifts(args) { calls.push(args); return { erased: 0 }; } }));
  const g = 'b1b2c3d4e5f60718293a4b5c';
  await port.eraseHrShifts({ userId: ID, grantId: g });
  await port.eraseHrShifts({ userId: ID });
  await port.eraseHrShifts({ userId: ID, grantId: null });
  expect(calls).toEqual([{ userId: ID, grantId: g }, { userId: ID }, { userId: ID }]);
  expect(Object.keys(calls[1])).toEqual(['userId']);
});

test('a bound engine runs first and the module is not consulted', async () => {
  const port = loadPort(() => { throw new TypeError('must not load'); });
  const calls = [];
  port.bind({ async eraseHrShifts(args) { calls.push(args); return { erased: 2 }; } });
  await expect(port.eraseHrShifts({ userId: ID })).resolves.toEqual({ erased: 2 });
  expect(calls).toEqual([{ userId: ID }]);
});
