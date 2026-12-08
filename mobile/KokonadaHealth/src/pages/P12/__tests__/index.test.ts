import BootSplash from 'react-native-bootsplash';
import { bootSplashPort, createAppSplashHandoff, createSplashHide, frameScheduler, SPLASH_DEADLINE_MS } from '../index.ts';

// P12's page entry wires the handoff to the real library (react-native-bootsplash: one native splash, no JS splash) and
// to the platform's clock and frames. The library is the jest.setup.js stand-in here; what is pinned is the wiring.

const hide = BootSplash.hide as jest.Mock;
const isVisible = BootSplash.isVisible as jest.Mock;

const settle = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

beforeEach(() => {
  hide.mockClear();
  isVisible.mockReset();
});
afterEach(() => jest.useRealTimers());

describe('P12 page entry', () => {
  it('the port is the library: isVisible and hide({fade}) pass straight through', async () => {
    // react-native-bootsplash 7 answers isVisible() synchronously (index.d.ts: `isVisible(): boolean`).
    isVisible.mockReturnValueOnce(true);
    await expect(bootSplashPort.isVisible()).resolves.toBe(true);
    isVisible.mockReturnValueOnce(false);
    await expect(bootSplashPort.isVisible()).resolves.toBe(false);
    isVisible.mockImplementationOnce(() => {
      throw new Error('no native module');
    });
    await expect(bootSplashPort.isVisible()).rejects.toThrow('no native module');
    await bootSplashPort.hide({ fade: false });
    expect(hide).toHaveBeenCalledWith({ fade: false });
  });

  it('the scheduler steps on the platform frame and timers', () => {
    jest.useFakeTimers();
    const seen: string[] = [];
    frameScheduler.requestFrame(() => seen.push('frame'));
    const h = frameScheduler.setTimeout(() => seen.push('late'), 50);
    frameScheduler.setTimeout(() => seen.push('timer'), 20);
    frameScheduler.clearTimeout(h);
    jest.advanceTimersByTime(100);
    expect(seen).toEqual(['frame', 'timer']);
    expect(typeof frameScheduler.now()).toBe('number');
  });

  it('a cold start: mount, the routed layout, one frame, then the library hide with the tier’s fade', async () => {
    jest.useFakeTimers();
    isVisible.mockReturnValue(true);
    const handoff = createAppSplashHandoff(() => 'low');
    handoff.rootMounted();
    await settle();
    handoff.firstRoutedLayout();
    expect(hide).not.toHaveBeenCalled();
    jest.advanceTimersByTime(20);
    expect(hide).toHaveBeenCalledTimes(1);
    expect(hide).toHaveBeenCalledWith({ fade: true });
    await settle();
    expect(handoff.marker()).toMatchObject({ reason: 'routed', tier: 'low' });
    jest.advanceTimersByTime(SPLASH_DEADLINE_MS * 2);
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('the shell binding: the root mounts at creation; the shell’s hide is the routed layout (one frame, the tier’s fade, once)', async () => {
    jest.useFakeTimers();
    isVisible.mockReturnValue(true);
    const hideSplash = createSplashHide(() => 'still');
    await settle();
    hideSplash();
    hideSplash();
    expect(hide).not.toHaveBeenCalled();
    jest.advanceTimersByTime(20);
    expect(hide).toHaveBeenCalledTimes(1);
    expect(hide).toHaveBeenCalledWith({ fade: false });
    await settle();
    hideSplash();
    jest.advanceTimersByTime(SPLASH_DEADLINE_MS * 2);
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('the shell binding still hides at the deadline when the shell never calls it', async () => {
    jest.useFakeTimers();
    isVisible.mockReturnValue(true);
    createSplashHide(() => 'full');
    await settle();
    jest.advanceTimersByTime(SPLASH_DEADLINE_MS);
    expect(hide).toHaveBeenCalledWith({ fade: true });
  });
});
