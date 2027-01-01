'use strict';

// DEC-208, DEC-209 (D-02): the PlanSnapshot is frozen at set_start from the NextPlan draft, the taps and the
// context. It has no slot for a heart rate, a body word, an offer or a regulator output; a later edit of the
// draft never reaches it; the one-shot styles replace the persistent ones; fitAskDrawn is false with noLearn.

const { buildPlanSnapshot, buildRepeatSnapshot, publicPlan, PLAN_KEYS } = require('../app/services/set/planSnapshot');
const line = require('../app/services/set/line');

const draft = () => ({
  planVersion: 4,
  persistent: { setLenMin: 40, dir: 'down', styles: ['jazz', 'amb'], excludeStyles: ['metal'] },
  oneShot: { styles: null, noLearn: false },
});

const base = {
  taps: [{ x: 0.3, y: -0.4 }],
  contextKey: 'walking',
  lang: 'he',
  consentGrantId: null,
  fitAskDrawn: true,
  now: new Date('2026-12-17T10:00:00Z'),
};

describe('PlanSnapshot (D-02)', () => {
  test('built from the draft, the taps and the context; the line from start and direction', () => {
    const snap = buildPlanSnapshot({ ...base, nextPlan: draft() });
    const start = line.startEnergy(base.taps, 'walking');
    expect(snap).toMatchObject({
      v: 1, setLenMin: 40, dir: 'down', line: line.planLine(start, 'down'),
      styles: ['jazz', 'amb'], excludeStyles: ['metal'], noLearn: false, fitAskDrawn: true, lang: 'he',
      source: { kind: 'next', fromMomentId: null },
    });
    expect(Object.keys(snap).sort()).toEqual([...PLAN_KEYS].sort());
  });

  test('a heart rate, a body word or an offer passed in never reaches the snapshot', () => {
    const plain = buildPlanSnapshot({ ...base, nextPlan: draft() });
    const withHr = buildPlanSnapshot({
      ...base, nextPlan: draft(), heartRate: 140, bpm: 140, bodyState: 'brisk', live: { heartRate: 140 },
      offer: { dir: 'softer' }, regulator: { energy: 0.1 },
    });
    expect(withHr).toEqual(plain);
    expect(JSON.stringify(withHr)).not.toMatch(/heart|bpm|body|offer|regulat/i);
  });

  test('the one-shot styles replace the persistent ones; noLearn is copied and forces fitAskDrawn off', () => {
    const d = draft();
    d.oneShot = { styles: ['rock'], noLearn: true };
    const snap = buildPlanSnapshot({ ...base, nextPlan: d });
    expect(snap.styles).toEqual(['rock']);
    expect(snap.noLearn).toBe(true);
    expect(snap.fitAskDrawn).toBe(false);
  });

  test('frozen: editing the draft after the build leaves the snapshot untouched', () => {
    const d = draft();
    const snap = buildPlanSnapshot({ ...base, nextPlan: d });
    d.persistent.styles.push('pop');
    d.persistent.dir = 'up';
    d.persistent.setLenMin = 20;
    expect(snap.styles).toEqual(['jazz', 'amb']);
    expect(snap.dir).toBe('down');
    expect(snap.setLenMin).toBe(40);
    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.line)).toBe(true);
    expect(Object.isFrozen(snap.styles)).toBe(true);
    expect(() => { snap.styles.push('x'); }).toThrow();
  });

  test('a learned bias moves the start within LEARN_BIAS_MAX, and nothing else of the plan', () => {
    const plain = buildPlanSnapshot({ ...base, nextPlan: draft() });
    const biased = buildPlanSnapshot({ ...base, nextPlan: draft(), learnedBias: 5 });
    const P = require('../app/services/set/params');
    expect(biased.line.start).toBeCloseTo(Math.min(1, plain.line.start + P.LEARN_BIAS_MAX));
    expect({ ...biased, line: null }).toEqual({ ...plain, line: null });
  });

  test('values outside the closed vocabularies are refused, never coerced', () => {
    const bad = draft();
    bad.persistent.dir = 'sideways';
    expect(() => buildPlanSnapshot({ ...base, nextPlan: bad })).toThrow();
    expect(() => buildPlanSnapshot({ ...base, nextPlan: draft(), contextKey: 'winding down' })).toThrow();
    expect(() => buildPlanSnapshot({ ...base, nextPlan: draft(), lang: 'fr' })).toThrow();
  });

  test('repeat copies a moment plan and consumes nothing', () => {
    const first = buildPlanSnapshot({ ...base, nextPlan: draft() });
    const again = buildRepeatSnapshot({ plan: first, momentId: '64b000000000000000000001', lang: 'en', consentGrantId: null, fitAskDrawn: false, now: base.now });
    expect(again.line).toEqual(first.line);
    expect(again.styles).toEqual(first.styles);
    expect(again.source).toEqual({ kind: 'repeat', fromMomentId: '64b000000000000000000001' });
    expect(again.lang).toBe('en');
  });

  test('the public plan omits consentGrantId and source', () => {
    const snap = buildPlanSnapshot({ ...base, nextPlan: draft(), consentGrantId: '64b0000000000000000000aa' });
    const pub = publicPlan(snap);
    expect(pub).not.toHaveProperty('consentGrantId');
    expect(pub).not.toHaveProperty('source');
    expect(pub).not.toHaveProperty('builtAt');
    expect(pub.line).toEqual(snap.line);
  });

  // "כמה גיוון" (D-02, D-06): frozen at build, copied by a repeat, never from anything but the draft.
  test('variety is frozen into the snapshot and the public plan', () => {
    const d = draft();
    d.persistent.variety = 'varied';
    const snap = buildPlanSnapshot({ ...base, nextPlan: d });
    expect(snap.variety).toBe('varied');
    expect(publicPlan(snap).variety).toBe('varied');
    d.persistent.variety = 'very_close'; // a later edit of the draft
    expect(snap.variety).toBe('varied');
    expect(Object.isFrozen(snap)).toBe(true);
    expect(() => { snap.variety = 'middle'; }).toThrow();
  });

  test('a draft with no variety builds middle; a value outside the vocabulary is refused', () => {
    expect(buildPlanSnapshot({ ...base, nextPlan: draft() }).variety).toBe('middle');
    const bad = draft();
    bad.persistent.variety = 'wild';
    expect(() => buildPlanSnapshot({ ...base, nextPlan: bad })).toThrow(/variety/);
    bad.persistent.variety = null;
    expect(() => buildPlanSnapshot({ ...base, nextPlan: bad })).toThrow(/variety/);
  });

  test('a repeat copies the moment\'s variety, and an old moment reads middle', () => {
    const d = draft();
    d.persistent.variety = 'very_varied';
    const first = buildPlanSnapshot({ ...base, nextPlan: d });
    const again = buildRepeatSnapshot({ plan: first, momentId: '64b000000000000000000001', lang: 'he', consentGrantId: null, fitAskDrawn: false, now: base.now });
    expect(again.variety).toBe('very_varied');
    // A moment stored before the field existed has no variety at all.
    const { variety: _dropped, ...old } = first;
    const oldRepeat = buildRepeatSnapshot({ plan: old, momentId: '64b000000000000000000002', lang: 'he', consentGrantId: null, fitAskDrawn: false, now: base.now });
    expect(oldRepeat.variety).toBe('middle');
    // And what the phone reads of such a moment (H-06, S-02) is middle as well, never a missing key.
    expect(publicPlan(old).variety).toBe('middle');
  });
});
