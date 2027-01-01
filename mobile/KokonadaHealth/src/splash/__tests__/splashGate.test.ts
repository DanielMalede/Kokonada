import { createSplashGate } from '../splashGate';
import { SPLASH_MIN_MS, SPLASH_MAX_MS } from '../../app/params';

// T-11 / A-02 / DEC-217: shown until the app is ready, at least SPLASH_MIN_MS, at most SPLASH_MAX_MS. A fake
// clock drives it; the gate keeps no timer of its own beyond the two it schedules.
describe('splash gate (DEC-217)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('the ruling numbers', () => {
    expect([SPLASH_MIN_MS, SPLASH_MAX_MS]).toEqual([600, 1500]);
  });

  it('ready at 200 ms stays until 600 ms', () => {
    const onHide = jest.fn();
    const g = createSplashGate({ onHide });
    jest.advanceTimersByTime(200);
    g.markReady();
    expect(onHide).not.toHaveBeenCalled();
    jest.advanceTimersByTime(399);
    expect(onHide).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onHide).toHaveBeenCalledWith({ reason: 'ready', atMs: 600 });
  });

  it('ready at 1000 ms hides at 1000 ms', () => {
    const onHide = jest.fn();
    const g = createSplashGate({ onHide });
    jest.advanceTimersByTime(1000);
    g.markReady();
    expect(onHide).toHaveBeenCalledWith({ reason: 'ready', atMs: 1000 });
  });

  it('never ready hides at 1500 ms, once; a late ready does nothing', () => {
    const onHide = jest.fn();
    const g = createSplashGate({ onHide });
    jest.advanceTimersByTime(1500);
    expect(onHide).toHaveBeenCalledWith({ reason: 'max', atMs: 1500 });
    g.markReady();
    jest.advanceTimersByTime(5000);
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('cancel stops both timers', () => {
    const onHide = jest.fn();
    const g = createSplashGate({ onHide });
    g.cancel();
    jest.advanceTimersByTime(5000);
    expect(onHide).not.toHaveBeenCalled();
  });
});
