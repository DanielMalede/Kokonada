import {
  LIST_PLACES,
  ONBOARDING_RING,
  STILL_TIME_MS,
  STEP_COUNT,
  ctaKey,
  fieldActive,
  hapticForPlacement,
  onboardingInitial,
  onboardingReduce,
  plateDiameter,
  stepLineKey,
  type OnboardingState,
} from '../onboardingModel';

const P = (x: number, y: number) => ({ x, y });
const run = (s: OnboardingState, ...actions: Parameters<typeof onboardingReduce>[1][]) =>
  actions.reduce((acc, a) => onboardingReduce(acc, a).state, s);

describe('P10 onboarding model: steps, points, sheet, back and exits', () => {
  it('starts on step 1 with no point, the sheet closed and no exit', () => {
    expect(onboardingInitial()).toEqual({ step: 1, taps: [], sheetOpen: false, exit: null });
    expect(STEP_COUNT).toBe(3);
  });

  it('holds at most 3 points; a 4th evicts the oldest (replace)', () => {
    const s = run(onboardingInitial(), { kind: 'place', point: P(0.1, 0) }, { kind: 'place', point: P(0.2, 0) }, { kind: 'place', point: P(0.3, 0) }, { kind: 'place', point: P(0.4, 0) });
    expect(ONBOARDING_RING).toBe(3);
    expect(s.taps).toEqual([P(0.2, 0), P(0.3, 0), P(0.4, 0)]);
  });

  it('removes the latest point only; on none it changes nothing', () => {
    const s = run(onboardingInitial(), { kind: 'place', point: P(0.1, 0) }, { kind: 'place', point: P(0.2, 0) }, { kind: 'removeLatest' });
    expect(s.taps).toEqual([P(0.1, 0)]);
    const none = onboardingInitial();
    expect(onboardingReduce(none, { kind: 'removeLatest' }).state).toBe(none);
  });

  it('Continue moves to the next step and keeps the points; on step 3 the commit is Begin, an exit', () => {
    const one = run(onboardingInitial(), { kind: 'place', point: P(0.5, 0.5) });
    const two = run(one, { kind: 'commit' });
    expect(two).toEqual({ ...one, step: 2 });
    const three = run(two, { kind: 'commit' });
    expect(three.step).toBe(3);
    const done = onboardingReduce(three, { kind: 'commit' });
    expect(done.state.exit).toBe('begin');
    expect(done.effect).toBe('markSeen');
  });

  it('Skip exits from any step and asks for markSeen once; a second exit does nothing', () => {
    for (const step of [1, 2, 3] as const) {
      const s: OnboardingState = { ...onboardingInitial(), step };
      const skipped = onboardingReduce(s, { kind: 'skip' });
      expect(skipped.state.exit).toBe('skip');
      expect(skipped.effect).toBe('markSeen');
      const again = onboardingReduce(skipped.state, { kind: 'skip' });
      expect(again.effect).toBeNull();
      expect(onboardingReduce(skipped.state, { kind: 'commit' }).effect).toBeNull();
    }
  });

  it('after an exit the plate takes nothing more (points are discarded at the exit)', () => {
    const exited = run(onboardingInitial(), { kind: 'place', point: P(0.1, 0) }, { kind: 'skip' });
    expect(exited.taps).toEqual([]);
    expect(run(exited, { kind: 'place', point: P(0.2, 0) }).taps).toEqual([]);
  });

  it('back closes an open sheet first, then steps back keeping the points, and on step 1 is not handled (the app exits)', () => {
    const open = run(onboardingInitial(), { kind: 'commit' }, { kind: 'place', point: P(0.1, 0) }, { kind: 'openSheet' });
    expect(open.step).toBe(2);
    const closed = onboardingReduce(open, { kind: 'back' });
    expect(closed.handled).toBe(true);
    expect(closed.state).toEqual({ ...open, sheetOpen: false });
    const back = onboardingReduce(closed.state, { kind: 'back' });
    expect(back.handled).toBe(true);
    expect(back.state).toEqual({ ...closed.state, step: 1 });
    const out = onboardingReduce(back.state, { kind: 'back' });
    expect(out.handled).toBe(false);
    expect(out.state).toBe(back.state);
    expect(out.effect).toBeNull();
  });

  it('the list path places through the same cap (RA-128): 3 list placements + 1 evicts the oldest', () => {
    const s = run(
      onboardingInitial(),
      { kind: 'openSheet' },
      ...LIST_PLACES.slice(0, 4).map((p) => ({ kind: 'place' as const, point: p.point })),
    );
    expect(s.sheetOpen).toBe(true);
    expect(s.taps).toEqual(LIST_PLACES.slice(1, 4).map((p) => p.point));
  });

  it('the list places are unique keys inside the unit disc', () => {
    expect(new Set(LIST_PLACES.map((p) => p.key)).size).toBe(LIST_PLACES.length);
    for (const p of LIST_PLACES) expect(Math.hypot(p.point.x, p.point.y)).toBeLessThanOrEqual(1);
    for (const p of LIST_PLACES) expect(p.key).toMatch(/^list\.item\./);
  });

  it('a list choice fires place, or replace on a full plate (§4)', () => {
    expect(hapticForPlacement(0)).toBe('place');
    expect(hapticForPlacement(2)).toBe('place');
    expect(hapticForPlacement(3)).toBe('replace');
  });

  it('the step line and the CTA label are keyed by step', () => {
    expect([1, 2, 3].map((n) => stepLineKey(n as 1 | 2 | 3))).toEqual(['onboarding.step.1.line', 'onboarding.step.2.line', 'onboarding.step.3.line']);
    expect([1, 2, 3].map((n) => ctaKey(n as 1 | 2 | 3))).toEqual(['onboarding.continue', 'onboarding.continue', 'onboarding.begin']);
  });

  it('the field runs only focused and in the foreground (RA-151)', () => {
    expect(fieldActive(true, true)).toBe(true);
    expect(fieldActive(false, true)).toBe(false);
    expect(fieldActive(true, false)).toBe(false);
    expect(STILL_TIME_MS).toBe(11000);
  });

  it('the plate scales by the short side between 264 and 340, and grows with the band above font 1', () => {
    expect(plateDiameter(411, 1)).toBe(331);
    expect(plateDiameter(320, 1)).toBe(264);
    expect(plateDiameter(900, 1)).toBe(340);
    // At 2.0 the band is 56: the plate grows by 2 × (56 − 28), capped at the short side less 2 × 16.
    expect(plateDiameter(411, 2)).toBe(379);
    expect(plateDiameter(320, 2)).toBe(288);
  });
});
