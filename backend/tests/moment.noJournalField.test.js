'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// R-24 (DEC-215): journal words never leave the phone, so no store of the set or the ledger has a place for them, and
// a Moment refuses one outright (strict: throw) instead of dropping it silently.

const FREE_TEXT = /prompt|journal|note|comment|words?$|(^|\.)text|freetext/i; // "contextKey" is a closed key, not text

test.each(['Moment', 'MomentRow', 'MomentTracks', 'LearningRow', 'NextPlan'])('%s has no free-text path', (name) => {
  // eslint-disable-next-line import/no-dynamic-require
  const Model = require(`../app/models/${name}`);
  expect(Object.keys(Model.schema.paths).filter((p) => FREE_TEXT.test(p))).toEqual([]);
});

test('a Moment with a note field is refused, not silently stripped', () => {
  const Moment = require('../app/models/Moment');
  expect(() => new Moment({ userId: '64b000000000000000000001', kind: 'set', textPrompt: 'after the hospital' })).toThrow();
});
