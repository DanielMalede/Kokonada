'use strict';

// DEC-207 / OPEN-05: before any tap, body data only sets the pebble colour and a body word, labelled an estimate.
// The word is a pure server function of the live heart rate, the personal resting heart rate and the context.
// Never an emotion or stress word, never a taxonomy id, never from Garmin Connect.

const { VOCAB } = require('../app/contracts/wire');
const {
  bodyStateOf, bodyStatePayload, BODY_BANDS, DEFAULT_RESTING_BPM, MOVING_CONTEXTS,
} = require('../app/services/body/bodyState');

const AT = '2026-12-17T10:00:00.000Z';

describe('bodyStateOf', () => {
  test('every heart rate, resting rate and context gives one of the five closed words', () => {
    const contexts = [null, ...VOCAB.contextKey, 'winding down', 'garbage'];
    for (let bpm = 30; bpm <= 220; bpm += 3) {
      for (const resting of [null, 45, 60, 75]) {
        for (const contextKey of contexts) {
          const w = bodyStateOf({ bpm, restingBpm: resting, contextKey });
          expect(VOCAB.bodyState).toContain(w);
        }
      }
    }
  });

  test('the word follows the distance from the personal resting rate, band by band', () => {
    const r = 60;
    expect(bodyStateOf({ bpm: r + BODY_BANDS.slowedBelow - 1, restingBpm: r })).toBe('slowed');
    expect(bodyStateOf({ bpm: r, restingBpm: r })).toBe('quiet');
    expect(bodyStateOf({ bpm: r + BODY_BANDS.quietUpTo + 1, restingBpm: r })).toBe('steady');
    expect(bodyStateOf({ bpm: r + BODY_BANDS.steadyUpTo + 1, restingBpm: r })).toBe('brisk');
    expect(bodyStateOf({ bpm: r + BODY_BANDS.briskUpTo + 1, restingBpm: r })).toBe('active');
  });

  test('a moving context never reads "quiet": near resting it is "steady"', () => {
    for (const ctx of MOVING_CONTEXTS) {
      expect(bodyStateOf({ bpm: 62, restingBpm: 60, contextKey: ctx })).toBe('steady');
    }
    expect(bodyStateOf({ bpm: 62, restingBpm: 60, contextKey: 'resting' })).toBe('quiet');
  });

  test('without a personal resting rate the default stands in', () => {
    expect(bodyStateOf({ bpm: DEFAULT_RESTING_BPM, restingBpm: null })).toBe('quiet');
  });

  test('an unreadable heart rate gives null, never a guess', () => {
    for (const bpm of [null, undefined, NaN, -1, 0, 500, '70']) expect(bodyStateOf({ bpm, restingBpm: 60 })).toBeNull();
  });
});

describe('bodyStatePayload (S-15)', () => {
  const fresh = { source: 'ble_strap', bpm: 80, sampleAt: AT };
  const now = Date.parse(AT) + 1000;

  test('a fresh strap sample with a current grant gives the closed word, labelled an estimate, and no bpm', () => {
    const p = bodyStatePayload({ sample: fresh, restingBpm: 60, contextKey: null, grantCurrent: true, now });
    expect(p).toEqual({ v: 3, bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: AT });
    expect(JSON.stringify(p)).not.toMatch(/bpm|80|stress|emotion|anx|calm|state_id|domain|confidence/i);
  });

  test('no grant → null word', () => {
    expect(bodyStatePayload({ sample: fresh, restingBpm: 60, grantCurrent: false, now }).bodyState).toBeNull();
  });

  test('a stale sample (past the source freshness) → null word', () => {
    const p = bodyStatePayload({ sample: fresh, restingBpm: 60, grantCurrent: true, now: Date.parse(AT) + 3600_000 });
    expect(p.bodyState).toBeNull();
  });

  test('Garmin Connect or any other source never gives a word', () => {
    for (const source of ['garmin', 'garmin_connect', 'apple_health', 'suunto', undefined]) {
      const p = bodyStatePayload({ sample: { ...fresh, source }, restingBpm: 60, grantCurrent: true, now });
      expect(p.bodyState).toBeNull();
      expect(p.source).toBeNull();
    }
  });
});
