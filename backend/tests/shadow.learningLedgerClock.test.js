'use strict';

// RA-3 (resilience-auditor on #379 at 69b5039): these suites build the REAL TTL indexes on a real mongod, whose TTL
// monitor deletes a row once its expiresAt has passed. A moment dated on a fixed calendar day expires on a fixed
// calendar day too (2026-12-17 + 90 days = 2027-03-17), and from then on the monitor can remove rows in the middle
// of a run: a date bomb. Every date these suites store is taken from the clock instead.

const fs = require('fs');
const path = require('path');

const SUITES = ['learning.ledger.test.js', 'moment.schema.test.js'];
const FIXED_DATE = /new Date\(\s*['"`]\d{4}-\d{2}-\d{2}/g;

describe.each(SUITES)('%s', (file) => {
  const src = fs.readFileSync(path.join(__dirname, file), 'utf8');

  it('stores no date fixed on the calendar', () => {
    expect(src.match(FIXED_DATE) || []).toEqual([]);
  });
});

it('the guard sees a fixed date where one is written', () => {
  expect("const T0 = new Date('2026-12-17T08:30:00Z');".match(FIXED_DATE)).toHaveLength(1);
  expect('const T0 = new Date(Date.now() - 3600e3);'.match(FIXED_DATE)).toBeNull();
});
