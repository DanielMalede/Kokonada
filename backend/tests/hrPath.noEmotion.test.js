'use strict';

// R-07 (DEC-207, OPEN-05): the heart-rate path never resolves a stress or emotional state, and the
// pulse wire carries only the closed body words, never a taxonomy state, domain, band or confidence.
// Real engine, real taxonomy; only the Redis cache is absent (it returns null and saves nothing).

jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const { resolveAffect } = require('../app/services/biosonic/affectService');
const { HR_PATH_DOMAINS, HR_PATH_STATES, byId } = require('../app/agents/runtime/knowledge/stateTaxonomy');
const { toPulseStateDTO } = require('../app/controllers/pulseController');
const { VOCAB } = require('../app/contracts/wire');

const BODY_WORDS = [...VOCAB.bodyState, null];
const BANNED = new Set(['stress', 'emotional']);

describe('R-07 · the HR path keeps only rest and movement (OPEN-05)', () => {
  test('the HR state set holds only rest and movement states', () => {
    expect([...HR_PATH_DOMAINS].sort()).toEqual(['movement', 'rest']);
    expect(HR_PATH_STATES.length).toBeGreaterThan(0);
    for (const s of HR_PATH_STATES) expect(['rest', 'movement']).toContain(s.domain);
  });

  test('a sweep of heart rates, activities, hours and mood taps never yields a stress or emotional state', async () => {
    const activities = ['resting', 'walking', 'running', 'cycling', 'unknown', null];
    const taps = [null, [{ valence: -1, arousal: 1, at: 0 }], [{ valence: 1, arousal: -1, at: 0 }]];
    const base = Date.UTC(2026, 11, 17, 0, 0, 0);
    let seen = 0;
    for (let hour = 0; hour < 24; hour += 3) {
      for (const activity of activities) {
        for (let bpm = 40; bpm <= 200; bpm += 20) {
          for (const t of taps) {
            const now = base + hour * 3600_000;
            const affect = await resolveAffect({
              userId: 'u-sweep',
              live: { heartRate: bpm, activity, confidence: 1 },
              baselines: { hrvMedian: 60, hrvMAD: 8, coverage: { hrvConfidence: 1 } },
              state: { hrv: 20, stressLevel: 95 },
              taps: t,
              now,
            });
            if (!affect) continue;
            seen += 1;
            for (const id of [affect.label, affect.topState?.id].filter(Boolean)) {
              expect(BANNED.has(byId(id)?.domain)).toBe(false);
            }
            if (affect.topState) expect(BANNED.has(affect.topState.domain)).toBe(false);
            // affectEngine.js stressAxis: the HR path infers no stress at all, so the axis carries no evidence.
            expect(affect.axes.stress.mass).toBe(0);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(100);
  });
});

describe('H-26 · /api/pulse/state carries the body block, never a state', () => {
  const profile = {
    userId: 'u1',
    stateVector: { stateId: 'x', status: 'x', stateConfidence: 0.9, confidence: 0.9, computedAt: new Date() },
    hrv: 50, bodyBattery: 70, dailyReadiness: 60, restingHeartRate: 55,
    lastNightSleep: { deep: 80, light: 200, rem: 90, date: new Date() },
  };

  test('only body, restingHr and baseline, with closed words', () => {
    const body = { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' };
    const dto = toPulseStateDTO(profile, { body: { ...body, baseline: { bpm: 64, days: 12, compare: 'near', domain: 'stress', stateId: 'x' } }, restingHr: { bpm: 58, source: 'health_connect', at: '2026-12-16T06:00:00.000Z' } });
    // `baseline` is H-26's later decision: the person's own usual pulse and a closed word of distance, never a state.
    expect(Object.keys(dto).sort()).toEqual(['baseline', 'body', 'restingHr']);
    expect(dto.baseline).toEqual({ bpm: 64, days: 12, compare: 'near' });
    expect(dto.body).toEqual(body); // every closed word passes through as given
    expect(BODY_WORDS).toContain(dto.body.bodyState);
    expect(dto.body.estimate).toBe(true);
    const text = JSON.stringify(dto);
    for (const banned of ['domain', 'band', 'confidence', 'stateId', 'status', 'affect', 'sleep', 'hrv', 'morning']) {
      expect(text).not.toContain(`"${banned}"`);
    }
  });

  // BE-834: `baseline` is the fields lane's ruled addition to H-26 (MB-601, T4). Whatever its producer hands over, the
  // three blocks are whitelists: no emotion input (taps, a note, a mood word, valence or arousal) and no inferred state
  // can ride along in body, restingHr or baseline. A regression guard: green from the start.
  test('no emotion field rides along in any block, whatever the producer adds', () => {
    const emotion = { taps: [{ x: 0.2, y: -0.4 }], note: 'tired', emotion: 'sad', mood: 'low', valence: -0.6, arousal: 0.3, affect: { label: 'x' }, label: 'x', stateId: 'x' };
    const dto = toPulseStateDTO(profile, {
      body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null, ...emotion, baseline: { bpm: 64, days: 12, compare: 'near', ...emotion } },
      restingHr: { bpm: 58, source: 'health_connect', at: null, ...emotion },
    });
    expect(dto).toEqual({
      body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null },
      restingHr: { bpm: 58, source: 'health_connect', at: null },
      baseline: { bpm: 64, days: 12, compare: 'near' },
    });
    const text = JSON.stringify(dto);
    for (const k of Object.keys(emotion)) expect(text).not.toContain(`"${k}"`);
    expect(text).not.toContain('tired');
  });

  test('no body and no resting rate: a null word, still an estimate, and null resting and baseline blocks', () => {
    const dto = toPulseStateDTO(profile, {});
    expect(dto).toEqual({ body: { bodyState: null, estimate: true, source: null, sampleAt: null }, restingHr: null, baseline: null });
  });

  test('each of the five closed words reaches the wire', () => {
    for (const word of VOCAB.bodyState) {
      const dto = toPulseStateDTO(profile, { body: { bodyState: word, estimate: true, source: 'health_connect', sampleAt: null } });
      expect(dto.body.bodyState).toBe(word);
    }
  });

  test('a body word outside the closed set never reaches the wire', () => {
    const dto = toPulseStateDTO(profile, { body: { bodyState: 'acute-stress', estimate: true, source: 'ble_strap', sampleAt: null } });
    expect(dto.body.bodyState).toBeNull();
  });

  test('the baseline says only its four closed words of distance; any other word is null', () => {
    expect([...VOCAB.baselineCompare].sort()).toEqual(['above', 'below', 'near', 'slightly_above']);
    const compareOf = (compare) => toPulseStateDTO(profile, { body: { baseline: { bpm: 64, days: 12, compare } } }).baseline.compare;
    for (const word of VOCAB.baselineCompare) expect(compareOf(word)).toBe(word);
    for (const word of ['stressed', 'acute-stress', 'anxious', '', null]) expect(compareOf(word)).toBeNull();
  });
});
