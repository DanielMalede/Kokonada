'use strict';

// Seam SM-5 — the frozen wire v3 vocabularies (docs/contracts/README.md § Vocabularies).
// A value outside a list is refused, never coerced.

const wire = require('../app/contracts/wire');

const EXPECTED = {
  planDir: ['auto', 'stay', 'down', 'up'],
  setLenMin: [20, 40, 60],
  steerDir: ['softer', 'livelier'],
  offerDir: ['softer', 'livelier', 'slower_rise'],
  offerKind: ['mid', 'start'],
  offerSurface: ['card', 'notif', 'lock'],
  contextKey: ['resting', 'walking', 'running', 'workout', 'commuting'],
  styleKey: ['pop', 'rock', 'indie', 'elec', 'hiphop', 'rnb', 'jazz', 'class', 'amb', 'folk', 'isr', 'mizr', 'latin', 'metal', 'world'],
  fit: ['yes', 'partial', 'no'],
  reason: ['too_soft', 'too_lively', 'not_style'],
  bodyState: ['quiet', 'active', 'slowed', 'brisk', 'steady'],
  hrSource: ['ble_strap', 'health_connect'],
  baselineCompare: ['near', 'slightly_above', 'above', 'below'],
  playback: ['playing', 'paused', 'ext_paused'],
  boundaryCause: ['natural', 'skip', 'previous'],
  setEndReasonPhone: ['completed', 'user_stopped', 'pause_timeout'],
  setEndReasonServer: ['other_phone', 'session_revoked', 'account_deleted'],
  setEndReason: ['completed', 'user_stopped', 'pause_timeout', 'other_phone', 'session_revoked', 'account_deleted'],
  momentRowKindUser: ['steer'],
  momentRowKindHr: ['offer_accepted', 'offer_declined', 'offer_unanswered', 'start_offer_accepted', 'start_offer_declined', 'source_lost', 'strap_settled', 'body_state'],
  momentRowKind: ['steer', 'offer_accepted', 'offer_declined', 'offer_unanswered', 'start_offer_accepted', 'start_offer_declined', 'source_lost', 'strap_settled', 'body_state'],
  outboxKind: ['consent_withdraw', 'moment_delete', 'account_delete'],
  tokenTyp: ['access', 'connect', 'oauth_state', 'reset', 'stepup', 'offer', 'erase'],
  variety: ['very_close', 'close', 'middle', 'varied', 'very_varied'],
};

describe('SM-5 contracts/wire.js', () => {
  it('declares wire v3', () => {
    expect(wire.WIRE_VERSION).toBe(3);
  });

  it('carries exactly the contract vocabularies, in contract order', () => {
    expect(Object.keys(wire.VOCAB).sort()).toEqual(Object.keys(EXPECTED).sort());
    for (const [name, values] of Object.entries(EXPECTED)) {
      expect([name, [...wire.VOCAB[name]]]).toEqual([name, values]);
    }
  });

  it('`winding down` is not a context (OPEN-25)', () => {
    expect(wire.VOCAB.contextKey).not.toContain('winding down');
    expect(wire.VOCAB.contextKey).not.toContain('winding_down');
  });

  it('is frozen all the way down: no list and no export can be changed at runtime', () => {
    expect(Object.isFrozen(wire)).toBe(true);
    expect(Object.isFrozen(wire.VOCAB)).toBe(true);
    for (const name of Object.keys(wire.VOCAB)) {
      expect([name, Object.isFrozen(wire.VOCAB[name])]).toEqual([name, true]);
    }
    expect(() => { 'use strict'; wire.VOCAB.planDir.push('sideways'); }).toThrow(TypeError);
    expect(() => { 'use strict'; wire.VOCAB.fit = []; }).toThrow(TypeError);
    expect(wire.VOCAB.planDir).toEqual(EXPECTED.planDir);
  });

  describe('isVocab refuses, never coerces', () => {
    it('accepts every listed value', () => {
      for (const [name, values] of Object.entries(EXPECTED)) {
        for (const v of values) expect([name, v, wire.isVocab(name, v)]).toEqual([name, v, true]);
      }
    });

    it.each([
      ['setLenMin', '40'],      // a string is not the number
      ['setLenMin', 30],
      ['planDir', 'AUTO'],      // no case folding
      ['planDir', ' auto'],
      ['contextKey', 'winding down'],
      ['styleKey', null],
      ['fit', undefined],
      ['tokenTyp', 'refresh'],  // refresh is opaque, never a JWT typ
      ['bodyState', 'stressed'],
      ['planDir', 'toString'],  // never resolves through the prototype
    ])('%s refuses %p', (name, v) => {
      expect(wire.isVocab(name, v)).toBe(false);
    });

    it('an unknown vocabulary name throws, so a typo cannot silently refuse everything', () => {
      expect(() => wire.isVocab('planDirection', 'auto')).toThrow(/unknown vocabulary/);
      expect(() => wire.isVocab('__proto__', 'auto')).toThrow(/unknown vocabulary/);
    });
  });
});
