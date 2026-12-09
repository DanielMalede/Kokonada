import { createPositionClock, readPosition } from '../positionClock';

// (C-P3-3, RA-79, QA-131, RA-118) The position the page draws: clamped to [0, duration], extrapolated only while
// playing, stepped at 1 Hz, and the clock makes 0 callbacks while it is inactive (blur, P4's modal, background).

describe('readPosition', () => {
  const pos = { ms: 10_000, durationMs: 60_000, positionAt: 1_000 };

  it('is null while the position is unknown', () => {
    expect(readPosition(null, true, 5_000)).toBeNull();
  });

  it('extrapolates from positionAt only while playing', () => {
    expect(readPosition(pos, true, 4_000)).toEqual({ ms: 13_000, durationMs: 60_000 });
    expect(readPosition(pos, false, 4_000)).toEqual({ ms: 10_000, durationMs: 60_000 });
  });

  it('clamps to [0, duration], and never steps back before positionAt', () => {
    expect(readPosition(pos, true, 1_000_000)).toEqual({ ms: 60_000, durationMs: 60_000 });
    expect(readPosition(pos, true, 0)).toEqual({ ms: 10_000, durationMs: 60_000 });
    expect(readPosition({ ms: -5, durationMs: 60_000, positionAt: 0 }, false, 0)).toEqual({ ms: 0, durationMs: 60_000 });
  });

  it('is null on a non-finite or non-positive duration', () => {
    expect(readPosition({ ms: 1, durationMs: 0, positionAt: 0 }, true, 1)).toBeNull();
    expect(readPosition({ ms: 1, durationMs: Number.NaN, positionAt: 0 }, true, 1)).toBeNull();
  });
});

describe('createPositionClock', () => {
  function rig() {
    const timers = new Map<number, () => void>();
    let next = 1;
    const ticks: number[] = [];
    const clock = createPositionClock({
      schedule: (fn) => { const h = next++; timers.set(h, fn); return h; },
      cancel: (h) => { timers.delete(h); },
      onTick: () => ticks.push(1),
    });
    const fire = () => { for (const [h, fn] of [...timers]) { timers.delete(h); fn(); } };
    return { clock, timers, ticks, fire };
  }

  it('makes 0 callbacks while inactive', () => {
    const { clock, timers, ticks, fire } = rig();
    clock.setActive(false);
    fire();
    expect(timers.size).toBe(0);
    expect(ticks).toEqual([]);
  });

  it('steps at 1 Hz while active, and stops at once on inactive', () => {
    const { clock, timers, ticks, fire } = rig();
    clock.setActive(true);
    fire();
    fire();
    expect(ticks.length).toBe(2);
    clock.setActive(false);
    expect(timers.size).toBe(0);
    fire();
    expect(ticks.length).toBe(2);
  });

  it('never runs two loops when activated twice', () => {
    const { clock, timers } = rig();
    clock.setActive(true);
    clock.setActive(true);
    expect(timers.size).toBe(1);
    clock.dispose();
    expect(timers.size).toBe(0);
  });
});
