'use strict';

// Seam SM-5 — the two feature flags (parameters.md P-30, P-31). Both default OFF; each is on only when
// its env var is exactly "true". They are read at call time, so a test (or a redeploy) sees the change.

const fs = require('fs');
const path = require('path');

const features = require('../app/config/features');

const FLAGS = [
  ['HR_OFFERS_ENABLED', 'hrOffersEnabled'],
  ['EMAIL_ACCOUNTS_ENABLED', 'emailAccountsEnabled'],
  // BE-583: the kill switch of heart-rate learning in v3 (owner 2026-12-22), off until switched on.
  ['HR_LEARNING_ENABLED', 'hrLearningEnabled'],
];

describe('SM-5 config/features.js', () => {
  const saved = {};
  beforeEach(() => { for (const [env] of FLAGS) { saved[env] = process.env[env]; delete process.env[env]; } });
  afterEach(() => {
    for (const [env] of FLAGS) {
      if (saved[env] === undefined) delete process.env[env]; else process.env[env] = saved[env];
    }
  });

  describe.each(FLAGS)('%s', (env, fn) => {
    it('is off when unset', () => {
      expect(features[fn]()).toBe(false);
    });

    it('is on only for exactly "true"', () => {
      process.env[env] = 'true';
      expect(features[fn]()).toBe(true);
    });

    it.each(['false', '', '1', 'TRUE', 'True', 'yes', ' true', 'true '])('stays off for %p', (v) => {
      process.env[env] = v;
      expect(features[fn]()).toBe(false);
    });

    it('is read at call time, not frozen at require time', () => {
      expect(features[fn]()).toBe(false);
      process.env[env] = 'true';
      expect(features[fn]()).toBe(true);
      process.env[env] = 'false';
      expect(features[fn]()).toBe(false);
    });
  });

  it('exports the flag names as frozen constants', () => {
    expect(features.FLAG_NAMES).toEqual(['HR_OFFERS_ENABLED', 'EMAIL_ACCOUNTS_ENABLED', 'HR_LEARNING_ENABLED']);
    expect(Object.isFrozen(features.FLAG_NAMES)).toBe(true);
    expect(Object.isFrozen(features)).toBe(true);
  });

  it('backend/.env.example lists every flag, set to false', () => {
    const example = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8');
    for (const [env] of FLAGS) {
      const lines = example.split(/\r?\n/).filter((l) => l.startsWith(`${env}=`));
      expect([env, lines]).toEqual([env, [`${env}=false`]]);
    }
  });
});
