'use strict';

process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// RA-27 (resilience audit of #380 at 8b29441): userLogId's key-fault fallback. Without a usable ENCRYPTION_KEY the
// pseudonym cannot be derived; the line must still print and name nobody (`u-unavailable`), never the raw id and never
// a throw that would lose the accountability record. The documented user field of every line that uses it is
// `u-(?:[A-Za-z0-9_-]{22}|unavailable|none)`.

const ID = 'a1b2c3d4e5f60718293a4b5c';
const SHAPE = /^u-(?:[A-Za-z0-9_-]{22}|unavailable|none)$/;

const saved = process.env.ENCRYPTION_KEY;
afterEach(() => {
  if (saved === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = saved;
  jest.resetModules();
});

function logIdWithKey(key) {
  if (key === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = key;
  let mod;
  jest.isolateModules(() => { mod = require('../app/services/privacy/logId'); });
  return mod.userLogId;
}

test.each([
  ['no key at all', undefined],
  ['an empty key', ''],
  ['a key that is not 32 bytes of hex', 'not-a-key'],
])('%s: u-unavailable, never the id, never a throw', (_label, key) => {
  const userLogId = logIdWithKey(key);
  let out;
  expect(() => { out = userLogId(ID); }).not.toThrow();
  expect(out).toBe('u-unavailable');
  expect(out).toMatch(SHAPE);
  expect(out).not.toContain(ID);
});

test('with a usable key the same id reads as a 22-character pseudonym in the documented shape', () => {
  const userLogId = logIdWithKey('b'.repeat(64));
  const out = userLogId(ID);
  expect(out).toMatch(SHAPE);
  expect(out).toMatch(/^u-[A-Za-z0-9_-]{22}$/);
  expect(userLogId(null)).toMatch(SHAPE);
});
