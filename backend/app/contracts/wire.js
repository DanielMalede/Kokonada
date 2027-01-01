'use strict';

// Wire v3 vocabularies (seam SM-5; docs/contracts/README.md § Vocabularies). Frozen: a list changes only by a
// contract bump, never at runtime. `mobile/KokonadaHealth/src/net/wire.ts` mirrors these as union types, and
// tests/seams.wireParity.test.js holds the two in step. A value outside a list is refused, never coerced.

const WIRE_VERSION = 3;

const list = (...values) => Object.freeze(values);

const setEndReasonPhone = list('completed', 'user_stopped', 'pause_timeout');
const setEndReasonServer = list('other_phone', 'session_revoked', 'account_deleted');
const momentRowKindUser = list('steer');
const momentRowKindHr = list(
  'offer_accepted', 'offer_declined', 'offer_unanswered',
  'start_offer_accepted', 'start_offer_declined', 'source_lost', 'strap_settled', 'body_state',
);

const VOCAB = Object.freeze({
  planDir: list('auto', 'stay', 'down', 'up'),
  setLenMin: list(20, 40, 60),
  variety: list('very_close', 'close', 'middle', 'varied', 'very_varied'),
  steerDir: list('softer', 'livelier'),
  offerDir: list('softer', 'livelier', 'slower_rise'),
  offerKind: list('mid', 'start'),
  offerSurface: list('card', 'notif', 'lock'),
  contextKey: list('resting', 'walking', 'running', 'workout', 'commuting'),
  styleKey: list('pop', 'rock', 'indie', 'elec', 'hiphop', 'rnb', 'jazz', 'class', 'amb', 'folk', 'isr', 'mizr', 'latin', 'metal', 'world'),
  fit: list('yes', 'partial', 'no'),
  reason: list('too_soft', 'too_lively', 'not_style'),
  bodyState: list('quiet', 'active', 'slowed', 'brisk', 'steady'),
  hrSource: list('ble_strap', 'health_connect'),
  baselineCompare: list('near', 'slightly_above', 'above', 'below'),
  playback: list('playing', 'paused', 'ext_paused'),
  boundaryCause: list('natural', 'skip', 'previous'),
  setEndReasonPhone,
  setEndReasonServer,
  setEndReason: list(...setEndReasonPhone, ...setEndReasonServer),
  momentRowKindUser,
  momentRowKindHr,
  momentRowKind: list(...momentRowKindUser, ...momentRowKindHr),
  outboxKind: list('consent_withdraw', 'moment_delete', 'account_delete'),
  tokenTyp: list('access', 'connect', 'oauth_state', 'reset', 'stepup', 'offer', 'erase'),
});

// True only for a value that is in the list by strict equality. An unknown list name throws, so a typo in a
// caller fails loudly instead of refusing every value.
function isVocab(name, value) {
  if (!Object.prototype.hasOwnProperty.call(VOCAB, name)) throw new Error(`unknown vocabulary: ${String(name)}`);
  return VOCAB[name].includes(value);
}

module.exports = Object.freeze({ WIRE_VERSION, VOCAB, isVocab });
