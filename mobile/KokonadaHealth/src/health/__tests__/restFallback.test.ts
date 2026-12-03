// C-P2-4 (item 124) and C-P6-4: the Health Connect REST fallback never ticks while the push demand is false
// (no readRecords and no push), and stops at once when the health-read gate closes for Health Connect.
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn().mockResolvedValue(true),
  readRecords: jest.fn(),
}));

import { FALLBACK_INTERVAL_MS, readLatestHealthConnectSample, startRestFallback } from '../restFallback';

const readRecords = require('react-native-health-connect').readRecords as jest.Mock;
const settle = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setImmediate(r)); };
const sample = (bpm: number, at = new Date()) => ({ records: [{ samples: [{ time: at.toISOString(), beatsPerMinute: bpm }] }] });

function sender(demand: { on: boolean }) {
  return {
    canSend: () => demand.on,
    push: jest.fn(async () => ({ ok: true, status: 202, rateLimited: false })),
  };
}

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
  readRecords.mockReset();
  readRecords.mockResolvedValue(sample(70));
});
afterEach(() => jest.useRealTimers());

describe('readLatestHealthConnectSample', () => {
  it('returns the most recent plausible sample with its time', async () => {
    readRecords.mockResolvedValueOnce({
      records: [{ samples: [
        { time: '2026-07-01T10:00:00Z', beatsPerMinute: 60 },
        { time: '2026-07-01T10:02:00Z', beatsPerMinute: 66 },
        { time: '2026-07-01T10:02:30Z', beatsPerMinute: 400 },
      ] }],
    });
    await expect(readLatestHealthConnectSample(new Date('2026-07-01T10:03:00Z'), () => true))
      .resolves.toEqual({ bpm: 66, at: Date.parse('2026-07-01T10:02:00Z') });
  });

  it('gate closed: null with 0 readRecords', async () => {
    await expect(readLatestHealthConnectSample(new Date(), () => false)).resolves.toBeNull();
    expect(readRecords).not.toHaveBeenCalled();
  });
});

describe('startRestFallback · item 124: no tick without the push demand', () => {
  it('demand off: across many intervals, 0 readRecords and 0 pushes', async () => {
    const s = sender({ on: false });
    const onHr = jest.fn();
    const ctrl = startRestFallback(s, { onHr }, { allowed: () => true });
    await settle();
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 5);
    await settle();
    expect(readRecords).not.toHaveBeenCalled();
    expect(s.push).not.toHaveBeenCalled();
    expect(onHr).not.toHaveBeenCalled();
    ctrl.stop();
  });

  it('demand on: it reads and pushes; demand off again: no further read', async () => {
    const demand = { on: true };
    const s = sender(demand);
    const onHr = jest.fn();
    const ctrl = startRestFallback(s, { onHr }, { allowed: () => true });
    await settle();
    expect(readRecords).toHaveBeenCalledTimes(1);
    expect(s.push).toHaveBeenCalledWith(70);
    expect(onHr).toHaveBeenCalledWith(70);
    demand.on = false;
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
    await settle();
    expect(readRecords).toHaveBeenCalledTimes(1);
    expect(s.push).toHaveBeenCalledTimes(1);
    ctrl.stop();
  });

  it('kick() reads at once when the demand turns on, without waiting for the interval', async () => {
    const demand = { on: false };
    const s = sender(demand);
    const ctrl = startRestFallback(s, {}, { allowed: () => true });
    await settle();
    demand.on = true;
    ctrl.kick();
    await settle();
    expect(readRecords).toHaveBeenCalledTimes(1);
    expect(s.push).toHaveBeenCalledTimes(1);
    ctrl.stop();
  });

  it('demand dropped while the read was in flight: the reading is not pushed', async () => {
    const demand = { on: true };
    let release!: (v: unknown) => void;
    readRecords.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    const s = sender(demand);
    const ctrl = startRestFallback(s, {}, { allowed: () => true });
    await settle();
    demand.on = false;
    release(sample(71));
    await settle();
    expect(s.push).not.toHaveBeenCalled();
    ctrl.stop();
  });

  it('a tick whose read resolves after stop() emits nothing and pushes nothing', async () => {
    let release!: (v: unknown) => void;
    readRecords.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    const s = sender({ on: true });
    const onHr = jest.fn();
    const ctrl = startRestFallback(s, { onHr }, { allowed: () => true });
    await settle();
    ctrl.stop();
    release(sample(71));
    await settle();
    expect(onHr).not.toHaveBeenCalled();
    expect(s.push).not.toHaveBeenCalled();
  });
});

describe('startRestFallback · C-P6-4: the read switch off stops the fallback at once', () => {
  it('the gate closed at a tick: 0 readRecords, and the fallback is stopped for good', async () => {
    const s = sender({ on: true });
    let open = false;
    const ctrl = startRestFallback(s, {}, { allowed: () => open });
    await settle();
    open = true;
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
    await settle();
    expect(readRecords).not.toHaveBeenCalled();
    expect(ctrl.stopped()).toBe(true);
  });

  it('a gate change notified between ticks stops it before the next interval', async () => {
    const s = sender({ on: true });
    let open = true;
    let notify: () => void = () => {};
    const ctrl = startRestFallback(s, {}, { allowed: () => open, subscribe: (fn) => { notify = fn; return () => {}; } });
    await settle();
    expect(readRecords).toHaveBeenCalledTimes(1);
    open = false;
    notify();
    expect(ctrl.stopped()).toBe(true);
    open = true; // even if it reopens, the stopped fallback never reads again
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
    await settle();
    expect(readRecords).toHaveBeenCalledTimes(1);
  });
});
