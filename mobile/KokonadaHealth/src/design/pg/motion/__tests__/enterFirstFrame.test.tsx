// T-6 (phone, 30 Dec): between two pages stood a frame with no page on it, for 16 to 100 ms. The page was put in the tree at opacity 0,
// so that frame was drawn empty, and the first frame that showed it, the costly one, only came after it. Now the frame that puts the page
// in the tree shows it, as faint and as low as the prototype's is one frame into .enter (:89), and the run goes on from there.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { byTestId, mount } from '../../__tests__/__fixtures__/render';
import { EnterMotionContext } from '../../glass/GlassPanel';
import type { GlassEnterLink } from '../../glass/glassModel';
import { easingOf } from '../anim';
import { Entrance, EnterView } from '../Enter';
import { PEBBLE } from '../../tokens/pebble.generated';

type Run = { from: number; to: number; duration: number; easing: unknown; delay: number };
const mockRuns: Run[] = [];
jest.mock('react-native-reanimated', () => {
  const RN = jest.requireActual('react-native');
  const fake = require('../../ink/__tests__/__fixtures__/reanimatedFake');
  return {
    ...fake,
    __esModule: true,
    default: { View: RN.View },
    Easing: { bezier: (...curve: number[]) => curve },
    useAnimatedStyle: (fn: () => unknown) => fn(),
    // The run is noted and the value stays: the UI thread has not had a frame yet.
    withTiming: (to: number, how: { duration: number; easing: unknown }) => ({ to, ...how, delay: 0 }),
    withDelay: (delay: number, run: object) => ({ ...run, delay }),
    useSharedValue: (first: number) => {
      const R = jest.requireActual('react');
      return R.useRef({ now: first, get value() { return this.now; }, set value(run: any) { mockRuns.push({ from: this.now, ...run }); } }).current;
    },
  };
});
beforeEach(() => { mockRuns.length = 0; });

const FRAME_MS = 16;
const { durationMs, easing, fromTranslateYDp } = PEBBLE.motion.enter;
const AT_ONE_FRAME = easingOf(easing)(FRAME_MS / durationMs);
const drawn = (m: ReturnType<typeof mount>, id = 'page') => StyleSheet.flatten(byTestId(m.root, id).props.style) as { opacity: number; transform: { translateY: number }[] };
function Link({ out }: { out: { link?: GlassEnterLink | null } }) { out.link = React.useContext(EnterMotionContext); return <View />; }

it('the frame that puts a page in the tree already shows it, one frame into the curve: faint, and a little lower', () => {
  const style = drawn(mount(<EnterView testID="page"><View /></EnterView>));
  expect(AT_ONE_FRAME).toBeGreaterThan(0.1);
  expect(AT_ONE_FRAME).toBeLessThan(0.2);
  expect(style.opacity).toBeCloseTo(AT_ONE_FRAME, 9);
  expect(style.transform[0].translateY).toBeCloseTo(fromTranslateYDp * (1 - AT_ONE_FRAME), 9);
});

it('the glass behind its tiles starts from the same place', () => {
  const out: { link?: GlassEnterLink | null } = {};
  mount(<EnterView testID="page"><Link out={out} /></EnterView>);
  expect(out.link!.progress.value).toBeCloseTo(AT_ONE_FRAME, 9);
  expect(out.link!.fromTranslateYDp).toBe(fromTranslateYDp);
});

it('then it runs 450 ms on the same curve to its place, and its clock starts after the frame that drew it, however long that took', () => {
  mount(<EnterView testID="page"><View /></EnterView>);
  expect(mockRuns).toEqual([{ from: AT_ONE_FRAME, to: 1, duration: 450, easing: [...easing], delay: FRAME_MS }]);
});

it('one that waits first (the late fade) is not seen before its time', () => {
  const m = mount(<Entrance testID="page" durationMs={350} delayMs={450} easing={easing}><View /></Entrance>);
  expect(drawn(m).opacity).toBe(0);
  expect(mockRuns).toEqual([expect.objectContaining({ from: 0, duration: 350, delay: 450 })]);
});

it('reduced motion: the cross-fade starts on that frame too, and nothing moves', () => {
  const style = drawn(mount(<EnterView testID="page"><View /></EnterView>, { reducedMotion: true }));
  expect(style.opacity).toBeCloseTo(FRAME_MS / PEBBLE.motion.reducedMotion.screenTransition.durationMs, 3);
  expect(style.transform[0].translateY).toBe(0);
});
