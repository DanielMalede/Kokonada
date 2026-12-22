'use strict';

// RA-19 and RA-23 (#379 round 2), structural: the operator's GDPR deletion script and the in-app cascade both close
// track 3's write doors before their first delete, and the in-app cascade renews the tombstone after its deletes so
// it still stands when the caller deletes the User document.

const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const firstDelete = (src) => Math.min(...['.deleteMany(', '.deleteOne(', '.findByIdAndDelete(']
  .map((m) => src.indexOf(m)).filter((i) => i >= 0));

describe('scripts/gdpr-delete.js (RA-19)', () => {
  const src = read('scripts/gdpr-delete.js');

  test('connects Redis, then writes the erasing tombstone before its first delete', () => {
    const mark = src.indexOf('markErasing(');
    expect(mark).toBeGreaterThan(-1);
    expect(src.indexOf('await connectRedis()')).toBeGreaterThan(-1);
    expect(src.indexOf('await connectRedis()')).toBeLessThan(mark);
    expect(mark).toBeLessThan(firstDelete(src));
  });

  test('ends the live set (setEngine.eraseUser) before the Moment delete', () => {
    const erase = src.indexOf('eraseUser(');
    expect(erase).toBeGreaterThan(-1);
    expect(erase).toBeLessThan(src.indexOf('Moment.deleteMany('));
  });
});

describe('services/privacy/erasure.js (RA-23)', () => {
  const src = read('app/services/privacy/erasure.js');

  test('the tombstone is written before the deletes and written again after them', () => {
    const marks = [...src.matchAll(/await markErasingLogged\(userId\)/g)].map((m) => m.index);
    expect(src).toMatch(/require\('\.\.\/set\/erasing'\)\.markErasing\(userId\)/);
    const deletes = src.indexOf('await Promise.all([');
    expect(marks.length).toBeGreaterThanOrEqual(2);
    expect(marks[0]).toBeLessThan(deletes);
    expect(marks[marks.length - 1]).toBeGreaterThan(src.indexOf('ConsentRecord.deleteMany('));
  });
});
