'use strict';

process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'a'.repeat(64);

// ─────────────────────────────────────────────────────────────────────────────
// SHADOW AUDIT — Sprint A11 (Intelligence). Unrestricted attack on the new REST
// surface: the two whitelist DTOs are the trust boundary between the encrypted
// health store and the wire, so we fuzz them directly — no hostile doc may ever
// widen the response shape or echo a decrypted vital that isn't owner-intended.
// ─────────────────────────────────────────────────────────────────────────────

const { toSessionDTO } = require('../app/controllers/sessionsController');
const { toPulseStateDTO } = require('../app/controllers/pulseController');
const { encrypt } = require('../app/utils/encryption');

const SECRET = 'TOP-SECRET-LEAK-CANARY';

describe('A11 shadow — sessions DTO is a hard whitelist (no leak, fixed shape)', () => {
  // D-3 added derived, non-sensitive display fields: title, source, activityLabel.
  // C-P8-1 widens it by exactly two: `erased` (a boolean) and `taps` (the row's own {x, y} points).
  const ALLOWED = ['activity', 'activityLabel', 'contextPrompt', 'createdAt', 'erased', 'id', 'isFallback', 'moodKey', 'provider', 'skipCount', 'source', 'taps', 'title', 'trackCount', 'tracks'];

  function hostileSession(i) {
    return {
      _id: `id-${i}`,
      createdAt: new Date(),
      moodKey: 'focus',
      musicProvider: 'spotify',
      contextPrompt: 'owner words',
      // Everything below MUST be dropped by the DTO:
      biometricSnapshot: { heartRate: 72, activity: 'working' },
      trackIds: ['t1', 't2'],
      trackKeys: ['isrc:AAA', SECRET],
      llmCacheKey: SECRET,
      externalPlaylistId: SECRET,
      targetBpm: 128,
      __proto__: { injected: SECRET },
      trackSummary: [{ id: 't1', title: 'A', artist: 'B', secretExtra: SECRET }],
      emotionTaps: [{ x: 0.5, y: -0.5, _id: SECRET, label: SECRET }, { x: SECRET, y: 0 }, { x: 1e308 * 10, y: 0 }],
    };
  }

  it('emits EXACTLY the allowed keys and never a sensitive value, across many hostile docs', () => {
    for (let i = 0; i < 200; i++) {
      const dto = toSessionDTO(hostileSession(i));
      expect(Object.keys(dto).sort()).toEqual(ALLOWED);
      // track summaries are re-projected to {id,title,artist} — no smuggled extras
      for (const t of dto.tracks) expect(Object.keys(t).sort()).toEqual(['artist', 'id', 'title']);
      // taps are re-projected to finite {x, y} numbers — no smuggled extras, no hostile values
      expect(dto.taps).toEqual([{ x: 0.5, y: -0.5 }]);
      expect(dto.erased).toBe(false);
      const blob = JSON.stringify(dto);
      expect(blob).not.toContain(SECRET);
      expect(blob).not.toMatch(/heartRate|trackKeys|llmCacheKey|externalPlaylistId|targetBpm|isrc:/);
    }
  });

  it('a legacy session with no trackSummary yields tracks:[] + trackCount from ids', () => {
    const dto = toSessionDTO({ _id: 'x', createdAt: new Date(), musicProvider: 'spotify', trackIds: ['a', 'b', 'c'] });
    expect(dto.tracks).toEqual([]);
    expect(dto.trackCount).toBe(3);
  });
});

// H-26 (DEC-207, R-07, R-16) replaced the owner-vitals whitelist: the pulse DTO is now { body, restingHr, baseline }
// and nothing else (`baseline`, the person's own usual pulse and one closed word, is H-26's later decision). The attack below is the same — hostile inputs must not widen the shape or echo a magnitude —
// against the new blocks (this describe used to pin stateVector, vitals, sleep, affect and morning).
describe('A11 shadow — pulse DTO is a hard whitelist (H-26: body word, resting tile and own baseline only)', () => {
  const FIXED = '2026-08-21T00:00:00.000Z';
  const hostileBody = () => ({
    v: 3, bodyState: 'brisk', estimate: false, source: 'ble_strap', sampleAt: FIXED,
    bpm: 137, restingBpm: 58, stateId: SECRET, domain: 'stress', confidence: 0.93, __proto__: { injected: SECRET }, extra: SECRET,
  });
  const hostileResting = () => ({ bpm: 52, source: 'garmin_connect', at: FIXED, hrv: 41, sleepStages: { deep: SECRET }, userId: SECRET });

  // The baseline block rides in on the body reader's answer (offerEngine bodyNow) and leaves as its own block.
  const hostileBaseline = () => ({ bpm: 66, days: 9, compare: 'above', liveBpm: 137, restingBpm: 58, hrv: 41, stateId: SECRET, userId: SECRET });

  it('never widens beyond the three blocks, and each block beyond its own keys', () => {
    const dto = toPulseStateDTO({ secret: SECRET, stateVector: { status: encrypt('Recovering') } }, { body: { ...hostileBody(), baseline: hostileBaseline() }, restingHr: hostileResting() });
    expect(Object.keys(dto).sort()).toEqual(['baseline', 'body', 'restingHr']);
    expect(dto.baseline).toEqual({ bpm: 66, days: 9, compare: 'above' });
    expect(Object.keys(dto.body).sort()).toEqual(['bodyState', 'estimate', 'sampleAt', 'source']);
    expect(Object.keys(dto.restingHr).sort()).toEqual(['at', 'bpm', 'source']);
    const blob = JSON.stringify(dto);
    expect(blob).not.toContain(SECRET);
    for (const magnitude of ['137', '58', '0.93', '41']) expect(blob).not.toContain(magnitude);
    expect(blob).not.toMatch(/stateId|domain|confidence|hrv|sleep|Recovering/);
    expect(dto.body.estimate).toBe(true); // always an estimate, whatever a reader claims
  });

  it('a resting tile from a source outside the closed pair is no tile', () => {
    expect(toPulseStateDTO(null, { restingHr: { bpm: 52, source: 'garmin', at: FIXED } }).restingHr).toBeNull();
    expect(toPulseStateDTO(null, { restingHr: { bpm: 'x', source: 'health_connect', at: FIXED } }).restingHr).toBeNull();
  });

  it('nothing at all is a full null-safe shape, never a crash', () => {
    expect(toPulseStateDTO(null)).toEqual({ body: { bodyState: null, estimate: true, source: null, sampleAt: null }, restingHr: null, baseline: null });
  });

  it('a baseline outside its closed words says none, and a malformed one is no block', () => {
    const baselineOf = (baseline) => toPulseStateDTO(null, { body: { ...hostileBody(), baseline } }).baseline;
    for (const compare of [SECRET, 'stressed', 5, { word: 'above' }, undefined]) {
      expect(baselineOf({ bpm: 66, days: 9, compare })).toEqual({ bpm: 66, days: 9, compare: null });
    }
    for (const bad of [SECRET, [], {}, { days: 9 }, { bpm: '66', days: 9 }, { bpm: NaN, days: 9 }, { bpm: 66 }, { bpm: 66, days: 1.5 }, { bpm: 66, days: SECRET }]) {
      expect(baselineOf(bad)).toBeNull();
    }
  });

  it('a forged word or source degrades to null, never throws', () => {
    const dto = toPulseStateDTO(null, { body: { bodyState: 'acute-stress', estimate: true, source: 'garmin', sampleAt: 5 } });
    expect(dto.body).toEqual({ bodyState: null, estimate: true, source: null, sampleAt: null });
  });
});

