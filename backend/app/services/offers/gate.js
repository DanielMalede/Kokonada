'use strict';

// The server half of the one offer gate (ADR-0021). The same gate for the card, the notification and the lock
// screen; the phone half (screen on, playing screen visible, notifications allowed, channel not blocked,
// Kokonada lock off) is the phone's, and the server only refuses to issue. Pure: every input is passed in.
// The first failing row is the reason; rows are checked in the order of the ADR's table.

const { isVocab } = require('../../contracts/wire');
const {
  OFFER_MAX_PER_SET, OFFER_MIN_GAP_TRACKS,
} = require('./params');
const { isFresh } = require('../body/bodyState');

const GATE_REASONS = Object.freeze([
  'bad_offer', 'flag_off', 'consent', 'source', 'stale', 'unsettled', 'set_not_playing', 'not_playing',
  'start_window', 'pending', 'steer_in_flight', 'cap', 'gap', 'blocked',
]);

const refuse = (reason) => ({ ok: false, reason });

/** The live-source half of the gate alone (also used by "match my body now" and the source-loss sweep). */
function sourceGate(sample, now) {
  if (!sample || !isVocab('hrSource', sample.source)) return refuse('source');
  if (!isFresh(sample, now)) return refuse('stale');
  if (sample.source === 'ble_strap' && sample.settled !== true) return refuse('unsettled');
  return { ok: true };
}

function serverGate({
  flagOn, currentGrantId, planGrantId, sample, now, setStatus, playback, trackIndex, state, kind, dir,
}) {
  if (!isVocab('offerKind', kind) || !isVocab('offerDir', dir)) return refuse('bad_offer');
  if (kind === 'start' ? dir !== 'slower_rise' : dir === 'slower_rise') return refuse('bad_offer');
  if (flagOn !== true) return refuse('flag_off');
  if (!currentGrantId || !planGrantId || String(currentGrantId) !== String(planGrantId)) return refuse('consent');
  const src = sourceGate(sample, now);
  if (!src.ok) return src;
  if (setStatus !== 'playing') return refuse('set_not_playing');
  if (playback !== 'playing') return refuse('not_playing');

  const s = state || {};
  const track = Number.isInteger(trackIndex) ? trackIndex : 0;
  if (kind === 'start' && track !== 0) return refuse('start_window');
  if (s.pending) return refuse('pending');
  if (Number.isInteger(s.steerAtTrack) && s.steerAtTrack >= track) return refuse('steer_in_flight');
  if ((s.shownCount || 0) >= OFFER_MAX_PER_SET) return refuse('cap');
  if (Number.isInteger(s.lastShownAtTrack) && track - s.lastShownAtTrack < OFFER_MIN_GAP_TRACKS) return refuse('gap');
  if (Array.isArray(s.declinedDirs) && s.declinedDirs.includes(dir)) return refuse('blocked');
  return { ok: true };
}

module.exports = { serverGate, sourceGate, GATE_REASONS };
