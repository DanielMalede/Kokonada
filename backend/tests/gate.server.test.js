'use strict';

// ADR-0021 "the one gate", server half: one test per row. The phone half (screen, notifications, Kokonada lock)
// is the phone's; the server can only refuse to issue. Every row must refuse on its own.

const {
  OFFER_MAX_PER_SET, OFFER_MIN_GAP_TRACKS, STRAP_FRESH_S, HC_FRESH_S,
} = require('../app/services/offers/params');
const { serverGate, GATE_REASONS } = require('../app/services/offers/gate');

const NOW = Date.parse('2026-12-17T10:00:00.000Z');
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();
const GRANT = 'g1';

const base = () => ({
  flagOn: true,
  currentGrantId: GRANT,
  planGrantId: GRANT,
  sample: { source: 'ble_strap', bpm: 80, sampleAt: iso(1000), settled: true },
  now: NOW,
  setStatus: 'playing',
  playback: 'playing',
  trackIndex: 3,
  state: { pending: null, shownCount: 0, declinedDirs: [], lastShownAtTrack: null, steerAtTrack: null },
  kind: 'mid',
  dir: 'softer',
});
const gate = (patch = {}) => serverGate({ ...base(), ...patch });
const withState = (s) => gate({ state: { ...base().state, ...s } });

describe('serverGate — every row refuses on its own', () => {
  test('all conditions met → open', () => expect(gate()).toEqual({ ok: true }));

  test('HR_OFFERS_ENABLED off → flag_off', () => expect(gate({ flagOn: false })).toEqual({ ok: false, reason: 'flag_off' }));

  test('no current grant → consent', () => expect(gate({ currentGrantId: null }).reason).toBe('consent'));

  test('a grant other than the one the set started under → consent', () => {
    expect(gate({ currentGrantId: 'g2' }).reason).toBe('consent');
    expect(gate({ planGrantId: null }).reason).toBe('consent');
  });

  test('a source other than ble_strap / health_connect (Garmin Connect, unknown) → source', () => {
    for (const source of ['garmin', 'garmin_connect', 'apple_health', undefined]) {
      expect(gate({ sample: { ...base().sample, source } }).reason).toBe('source');
    }
    expect(gate({ sample: null }).reason).toBe('source');
  });

  test('a strap sample older than STRAP_FRESH_S → stale; inside it → open', () => {
    expect(gate({ sample: { ...base().sample, sampleAt: iso((STRAP_FRESH_S + 1) * 1000) } }).reason).toBe('stale');
    expect(gate({ sample: { ...base().sample, sampleAt: iso((STRAP_FRESH_S - 1) * 1000) } }).ok).toBe(true);
  });

  test('a Health Connect sample is judged by HC_FRESH_S', () => {
    const hc = { source: 'health_connect', bpm: 80, settled: true };
    expect(gate({ sample: { ...hc, sampleAt: iso((HC_FRESH_S - 1) * 1000) } }).ok).toBe(true);
    expect(gate({ sample: { ...hc, sampleAt: iso((HC_FRESH_S + 1) * 1000) } }).reason).toBe('stale');
  });

  test('a strap that has not settled → unsettled', () => {
    expect(gate({ sample: { ...base().sample, settled: false } }).reason).toBe('unsettled');
  });

  test('music not playing (paused, external pause, unknown) → not_playing', () => {
    for (const playback of ['paused', 'ext_paused', null, undefined]) expect(gate({ playback }).reason).toBe('not_playing');
  });

  test('the set is not playing → set_not_playing', () => {
    for (const setStatus of ['pending', 'ended', null]) expect(gate({ setStatus }).reason).toBe('set_not_playing');
  });

  test('OFFER_MAX_PER_SET shown → cap', () => {
    expect(withState({ shownCount: OFFER_MAX_PER_SET }).reason).toBe('cap');
    expect(withState({ shownCount: OFFER_MAX_PER_SET - 1, lastShownAtTrack: 0 }).ok).toBe(true);
  });

  test('fewer than OFFER_MIN_GAP_TRACKS boundaries since the last shown offer → gap', () => {
    expect(withState({ shownCount: 1, lastShownAtTrack: 3 - OFFER_MIN_GAP_TRACKS + 1 }).reason).toBe('gap');
    expect(withState({ shownCount: 1, lastShownAtTrack: 3 - OFFER_MIN_GAP_TRACKS }).ok).toBe(true);
  });

  test('a declined direction → blocked', () => {
    expect(withState({ declinedDirs: ['softer'] }).reason).toBe('blocked');
    expect(withState({ declinedDirs: ['livelier'] }).ok).toBe(true);
  });

  test('a pending candidate → pending', () => {
    expect(withState({ pending: { offerId: 'o1' } }).reason).toBe('pending');
  });

  test('a steer not yet applied (same track) → steer_in_flight', () => {
    expect(withState({ steerAtTrack: 3 }).reason).toBe('steer_in_flight');
    expect(withState({ steerAtTrack: 2 }).ok).toBe(true);
  });

  test('a start offer only on the first track', () => {
    expect(gate({ kind: 'start', dir: 'slower_rise', trackIndex: 0 }).ok).toBe(true);
    expect(gate({ kind: 'start', dir: 'slower_rise', trackIndex: 1 }).reason).toBe('start_window');
  });

  test('a direction or kind outside the closed lists → bad_offer', () => {
    expect(gate({ dir: 'calmer' }).reason).toBe('bad_offer');
    expect(gate({ kind: 'auto' }).reason).toBe('bad_offer');
  });

  test('every reason is in the closed list', () => {
    const seen = new Set();
    const cases = [
      { flagOn: false }, { currentGrantId: null }, { sample: null }, { setStatus: 'ended' }, { playback: 'paused' }, { dir: 'x' },
    ];
    for (const c of cases) seen.add(gate(c).reason);
    for (const r of seen) expect(GATE_REASONS).toContain(r);
  });
});
