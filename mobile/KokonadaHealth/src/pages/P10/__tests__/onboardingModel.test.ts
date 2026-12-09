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
  PLATE_FACE_FLOOR,
  TOUCH_SLOP,
  exceedsSlop,
  plateDiameter,
  plateDiameterFit,
  plateRoom,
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

// E2E #87 (S1): at font 2.0 the plate's outer size grew with the rim band and the layout never sized it to the room that
// was left, so Continue fell off the screen. The page now measures its scroll viewport and sizes the plate to it.
describe('P10 layout model: the plate is sized to the room left (E2E #87)', () => {
  const GAP = { aiToVoice: 24, voiceToPlate: 24, plateToWell: 32, wellToNav: 16 };
  // A 360 x 800 dp phone: the frame's fixed parts at font scale s (the AI line and the step line wrap to more lines, the
  // pinned Well grows with its label, the top row and the pager do not).
  const frame = (s: number) => {
    const inset = 24;
    const topRow = 56;
    const ai = s >= 2 ? 204 : 90;
    const step = s >= 2 ? 152 : 76;
    const well = s >= 2 ? 80 : 56;
    const pager = 24;
    const viewport = 800 - 2 * inset - topRow - ai - well - GAP.wellToNav - pager;
    return { viewport, step, well, room: plateRoom(viewport, step, GAP) };
  };

  it('the room is the viewport less the padding, the step line and the two gaps around the plate', () => {
    expect(plateRoom(500, 76, GAP)).toBe(500 - 24 - 76 - 24 - 32);
  });

  it('1.0 on 360 x 800: the plate takes its normal size and fits', () => {
    const f = frame(1);
    const sized = plateDiameterFit(360, 1, f.room);
    expect(sized).toEqual({ diameter: plateDiameter(360, 1), fits: true });
    expect(sized.diameter).toBeLessThanOrEqual(f.room);
  });

  it('2.0 on 360 x 800: the plate is never below its floor and never past its law size; when the floor does not fit the page scrolls', () => {
    const f = frame(2);
    const sized = plateDiameterFit(360, 2, f.room);
    // The band is 56 each side at 2.0: the floor keeps a face of PLATE_FACE_FLOOR dp.
    expect(sized.diameter).toBe(2 * 56 + PLATE_FACE_FLOOR);
    expect(sized.diameter).toBeLessThan(plateDiameter(360, 2));
    expect(sized.fits).toBe(f.room >= sized.diameter);
  });

  it('2.0 on the 411 x 914 phone the E2E ran on: the plate now fits the room that was left', () => {
    const inset = 24;
    const viewport = 914 - 2 * inset - 56 - 190 - 80 - 16 - 24;
    const room = plateRoom(viewport, 152, GAP);
    const sized = plateDiameterFit(411, 2, room);
    expect(sized.fits).toBe(true);
    expect(sized.diameter).toBeLessThanOrEqual(room);
    expect(sized.diameter).toBeLessThan(plateDiameter(411, 2));
  });

  it('a roomy viewport leaves the plate at its law size; a short one shrinks it down to the floor and no further', () => {
    for (const s of [1, 1.3, 1.5, 2]) {
      const cap = plateDiameter(411, s);
      expect(plateDiameterFit(411, s, 5000).diameter).toBe(cap);
      const floor = plateDiameterFit(411, s, 0).diameter;
      expect(floor).toBeLessThanOrEqual(cap);
      expect(plateDiameterFit(411, s, cap - 10).diameter).toBe(Math.max(floor, cap - 10));
    }
    // At 1.0 the floor is the plate law's own minimum.
    expect(plateDiameterFit(411, 1, 0).diameter).toBe(264);
  });

  it('a room that is not a number gives the floor, never NaN', () => {
    expect(plateDiameterFit(411, 2, Number.NaN).diameter).toBe(plateDiameterFit(411, 2, 0).diameter);
    expect(plateDiameterFit(411, 2, -50).fits).toBe(false);
  });
});

describe('P10 touch slop (E2E #87: a swipe on the plate placed a point)', () => {
  it('uses the platform touch slop, 8 dp', () => {
    expect(TOUCH_SLOP).toBe(8);
  });
  it('a touch that stays inside the slop is a tap; one that goes past it is a drag', () => {
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(false);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 105, y: 106 })).toBe(false);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 108, y: 100 })).toBe(false);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 108.5, y: 100 })).toBe(true);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 106, y: 106 })).toBe(true);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 100, y: 40 })).toBe(true);
  });
  it('a point that is not a number is no tap', () => {
    expect(exceedsSlop({ x: 0, y: 0 }, { x: Number.NaN, y: 0 })).toBe(true);
  });
});
