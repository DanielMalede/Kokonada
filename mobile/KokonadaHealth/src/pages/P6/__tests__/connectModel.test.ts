import {
  CONNECTED_HOLD_MS, CONNECTED_HOLD_SR_MS, P6_TEST_BUILD, createConnectedHold, createSingleFlight, holdMs,
} from '../connectModel.ts';

describe('the test-build switches', () => {
  it('Spotify connect is on in this branch and the Garmin block is off (CA-B3W2-04: no official tile)', () => {
    expect(P6_TEST_BUILD.spotifyConnect).toBe(true);
    expect(P6_TEST_BUILD.garminBlock).toBe(false);
  });
});

describe('createSingleFlight', () => {
  it('a second run of the same lane while one is in flight starts nothing', async () => {
    const flight = createSingleFlight();
    let calls = 0;
    let release!: () => void;
    const work = () => { calls += 1; return new Promise<void>((r) => { release = r; }); };
    const a = flight.run('hc', work);
    const b = flight.run('hc', work);
    expect(calls).toBe(1);
    expect(flight.busy('hc')).toBe(true);
    expect(b).toBe(false);
    release();
    await a;
    expect(flight.busy('hc')).toBe(false);
    void flight.run('hc', work);
    expect(calls).toBe(2);
  });

  it('a throwing run still frees the lane', async () => {
    const flight = createSingleFlight();
    await flight.run('strap', async () => { throw new Error('x'); });
    expect(flight.busy('strap')).toBe(false);
  });
});

describe('the connected hold (P5 §0.7, RA-94)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('1600 ms, 3000 ms with a screen reader', () => {
    expect(holdMs(false)).toBe(CONNECTED_HOLD_MS);
    expect(holdMs(true)).toBe(CONNECTED_HOLD_SR_MS);
    expect(CONNECTED_HOLD_MS).toBe(1600);
    expect(CONNECTED_HOLD_SR_MS).toBe(3000);
  });

  it('resolves after the hold when the epoch held', () => {
    let epoch = 1;
    const resolve = jest.fn();
    const hold = createConnectedHold(() => epoch);
    hold.start(1600, resolve);
    jest.advanceTimersByTime(1599);
    expect(resolve).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it('a hold whose epoch moved resolves nothing', () => {
    let epoch = 1;
    const resolve = jest.fn();
    const hold = createConnectedHold(() => epoch);
    hold.start(1600, resolve);
    epoch = 2;
    jest.advanceTimersByTime(2000);
    expect(resolve).not.toHaveBeenCalled();
  });

  it('a second start while holding is ignored, and cancel drops it', () => {
    const resolve = jest.fn();
    const hold = createConnectedHold(() => 1);
    hold.start(1600, resolve);
    hold.start(1600, resolve);
    jest.advanceTimersByTime(1600);
    expect(resolve).toHaveBeenCalledTimes(1);
    hold.start(1600, resolve);
    hold.cancel();
    jest.advanceTimersByTime(1600);
    expect(resolve).toHaveBeenCalledTimes(1);
  });
});
