// The crash screen's entrance (prototype :87 .enter .45 s, :99 .rm shows it still). Three cases: it rises, it is still with
// reduced motion, and it is simply there when the animation or the reading of the motion setting fails. In every case the
// report button works from the first frame.
import { Animated, Text } from 'react-native';
import { flat, pressables, render, act, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { CrashEntrance } from '../CrashEntrance';
import { CrashScreen } from '../CrashScreen';

const ENTER = PEBBLE.motion.enter;
const FRAME = { width: 390, height: 844 };
const noop = () => undefined;
const opacityOf = (root: Node) => (flat(root.findAll((n) => n.props.testID === 'crash-enter')[0]).opacity as unknown as { __getValue(): number }).__getValue();
const fakeAnimation = () => ({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() });

afterEach(() => jest.restoreAllMocks());

describe('CrashEntrance', () => {
  it('rises over the prototype\'s .45 s: hidden at the first frame, then moving to 1', async () => {
    const run = fakeAnimation();
    const timing = jest.spyOn(Animated, 'timing').mockReturnValue(run as unknown as Animated.CompositeAnimation);
    const r = await render(<CrashEntrance readReducedMotion={() => Promise.resolve(false)}><Text>x</Text></CrashEntrance>);
    expect(opacityOf(r.root)).toBe(0);
    expect(run.start).toHaveBeenCalledTimes(1);
    expect(run.stop).not.toHaveBeenCalled();
    expect(timing.mock.calls[0][1]).toMatchObject({ toValue: 1, duration: ENTER.durationMs });
  });

  it('really ends visible (the real animation, no mock)', async () => {
    const r = await render(<CrashEntrance readReducedMotion={() => Promise.resolve(false)}><Text>x</Text></CrashEntrance>);
    const until = Date.now() + 3000;
    while (opacityOf(r.root) < 1 && Date.now() < until) await act(() => new Promise((ok) => setTimeout(ok, 50)));
    expect(opacityOf(r.root)).toBe(1);
  });

  it('is on by twice its own length even when the animation never calls back (a driver that does nothing)', async () => {
    const run = fakeAnimation(); // start() never reports an end
    jest.spyOn(Animated, 'timing').mockReturnValue(run as unknown as Animated.CompositeAnimation);
    jest.useFakeTimers();
    try {
      const r = await render(<CrashEntrance readReducedMotion={() => new Promise(() => undefined)}><Text>x</Text></CrashEntrance>);
      expect(opacityOf(r.root)).toBe(0);
      await act(() => { jest.advanceTimersByTime(ENTER.durationMs * 2 + 1); });
      expect(opacityOf(r.root)).toBe(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows the screen when the animation ends unfinished (stopped by something else)', async () => {
    const run = fakeAnimation();
    run.start.mockImplementation((done?: (r: { finished: boolean }) => void) => done?.({ finished: false }));
    jest.spyOn(Animated, 'timing').mockReturnValue(run as unknown as Animated.CompositeAnimation);
    const r = await render(<CrashEntrance readReducedMotion={() => new Promise(() => undefined)}><Text>x</Text></CrashEntrance>);
    expect(opacityOf(r.root)).toBe(1);
  });

  it('is still with reduced motion: shown at once, the animation stopped', async () => {
    const run = fakeAnimation();
    jest.spyOn(Animated, 'timing').mockReturnValue(run as unknown as Animated.CompositeAnimation);
    const r = await render(<CrashEntrance readReducedMotion={() => Promise.resolve(true)}><Text>x</Text></CrashEntrance>);
    expect(opacityOf(r.root)).toBe(1);
    expect(run.stop).toHaveBeenCalled();
  });

  it('shows the screen at once when the motion setting cannot be read (rejects, throws)', async () => {
    jest.spyOn(Animated, 'timing').mockReturnValue(fakeAnimation() as unknown as Animated.CompositeAnimation);
    const rejected = await render(<CrashEntrance readReducedMotion={() => Promise.reject(new Error('no'))}><Text>x</Text></CrashEntrance>);
    expect(opacityOf(rejected.root)).toBe(1);
    const thrown = await render(<CrashEntrance readReducedMotion={() => { throw new Error('no'); }}><Text>y</Text></CrashEntrance>);
    expect(opacityOf(thrown.root)).toBe(1);
  });

  it('shows the screen at once when the animation cannot start', async () => {
    jest.spyOn(Animated, 'timing').mockImplementation(() => { throw new Error('no driver'); });
    const r = await render(<CrashEntrance readReducedMotion={() => new Promise(() => undefined)}><Text>x</Text></CrashEntrance>);
    expect(opacityOf(r.root)).toBe(1);
  });

  it('keeps the report button working from the first frame, while the screen is still coming in', async () => {
    jest.spyOn(Animated, 'timing').mockReturnValue(fakeAnimation() as unknown as Animated.CompositeAnimation);
    const onReport = jest.fn();
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} onReport={onReport} frame={FRAME} />);
    expect(opacityOf(r.root)).toBe(0);
    const link = pressables(r.root).find((p) => p.props.testID === 'crash-report')!;
    expect(link.props.disabled).toBeFalsy();
    await act(() => link.props.onPress());
    expect(onReport).toHaveBeenCalledTimes(1);
  });
});
