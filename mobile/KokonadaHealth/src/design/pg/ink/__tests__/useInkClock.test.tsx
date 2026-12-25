import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { INK_FRAME_MS } from '../inkModel';
import { useInkClock, type Ticker } from '../useInkClock';
import type { AppActivity } from '../useAppActive';

function fakeTicker() {
  let now = 0;
  const timers = new Map<number, { fn: () => void; ms: number; next: number }>();
  let id = 0;
  const ticker: Ticker = {
    setInterval(fn, ms) { id += 1; timers.set(id, { fn, ms, next: now + ms }); return id; },
    clearInterval(h) { timers.delete(h as number); },
    now: () => now,
  };
  const advance = (ms: number) => {
    // After a long wait the sums of 1000/30 differ in their last bits: a timer due within a millionth of a millisecond is due.
    const end = now + ms + 1e-6;
    for (;;) {
      const due = [...timers.values()].filter((t) => t.next <= end).sort((a, b) => a.next - b.next)[0];
      if (!due) break;
      now = due.next;
      due.next += due.ms;
      act(() => due.fn());
    }
    now = end - 1e-6;
  };
  return { ticker, advance, count: () => timers.size };
}

function Clock({ frozen, ticker, out }: { frozen: boolean; ticker: Ticker; out: { t: number } }) {
  out.t = useInkClock(frozen, ticker);
  return null;
}

describe('useInkClock', () => {
  it('ticks at the field frame time', () => {
    const f = fakeTicker();
    const out = { t: -1 };
    act(() => { renderer.create(<Clock frozen={false} ticker={f.ticker} out={out} />); });
    f.advance(INK_FRAME_MS * 3 + 1);
    expect(out.t).toBeGreaterThanOrEqual(INK_FRAME_MS * 3);
  });
  it('T-15 frozen: no timer is created, and the time stays at 0', () => {
    const f = fakeTicker();
    const out = { t: -1 };
    act(() => { renderer.create(<Clock frozen ticker={f.ticker} out={out} />); });
    expect(f.count()).toBe(0);
    f.advance(5000);
    expect(out.t).toBe(0);
  });
  it('stops its timer when it unmounts', () => {
    const f = fakeTicker();
    const out = { t: 0 };
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<Clock frozen={false} ticker={f.ticker} out={out} />); });
    expect(f.count()).toBe(1);
    act(() => tree.unmount());
    expect(f.count()).toBe(0);
  });
});

// MB-727: the field's fallback clock does not run while the app is away.
function fakeActivity(initial = true) {
  let active = initial;
  const listeners = new Set<(a: boolean) => void>();
  const activity: AppActivity = { isActive: () => active, subscribe: (l) => { listeners.add(l); return () => { listeners.delete(l); }; } };
  return { activity, set: (a: boolean) => { active = a; act(() => listeners.forEach((l) => l(a))); }, listeners: () => listeners.size };
}
function AwayClock({ frozen, ticker, activity, out }: { frozen: boolean; ticker: Ticker; activity: AppActivity; out: { t: number } }) {
  out.t = useInkClock(frozen, ticker, activity);
  return null;
}

describe('useInkClock while the app is away', () => {
  it('stops its timer in the background and starts one again on return', () => {
    const f = fakeTicker();
    const app = fakeActivity();
    const out = { t: -1 };
    act(() => { renderer.create(<AwayClock frozen={false} ticker={f.ticker} activity={app.activity} out={out} />); });
    expect(f.count()).toBe(1);
    app.set(false);
    expect(f.count()).toBe(0);
    app.set(true);
    expect(f.count()).toBe(1);
  });

  it('does not advance while away, and carries on from where it stopped (no jump back to 0, no jump ahead)', () => {
    const f = fakeTicker();
    const app = fakeActivity();
    const out = { t: -1 };
    act(() => { renderer.create(<AwayClock frozen={false} ticker={f.ticker} activity={app.activity} out={out} />); });
    f.advance(INK_FRAME_MS * 3);
    const before = out.t;
    expect(before).toBeGreaterThanOrEqual(INK_FRAME_MS * 3 - 1);
    app.set(false);
    f.advance(60_000);
    expect(out.t).toBe(before);
    app.set(true);
    f.advance(INK_FRAME_MS * 2);
    expect(out.t).toBeGreaterThanOrEqual(before + INK_FRAME_MS * 2 - 1);
    expect(out.t).toBeLessThan(before + INK_FRAME_MS * 4);
  });

  it('starts away: no timer until the app is in front', () => {
    const f = fakeTicker();
    const app = fakeActivity(false);
    const out = { t: -1 };
    act(() => { renderer.create(<AwayClock frozen={false} ticker={f.ticker} activity={app.activity} out={out} />); });
    expect(f.count()).toBe(0);
    app.set(true);
    expect(f.count()).toBe(1);
  });

  it('frozen stays frozen when the app returns, and unmounting away leaves no timer and no listener', () => {
    const f = fakeTicker();
    const app = fakeActivity(false);
    const out = { t: -1 };
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<AwayClock frozen ticker={f.ticker} activity={app.activity} out={out} />); });
    app.set(true);
    expect(f.count()).toBe(0);
    expect(out.t).toBe(0);
    act(() => tree.unmount());
    expect(f.count()).toBe(0);
    expect(app.listeners()).toBe(0);
  });
});
