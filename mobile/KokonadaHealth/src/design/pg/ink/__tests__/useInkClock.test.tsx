import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { INK_FRAME_MS } from '../inkModel';
import { useInkClock, type Ticker } from '../useInkClock';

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
    const end = now + ms;
    for (;;) {
      const due = [...timers.values()].filter((t) => t.next <= end).sort((a, b) => a.next - b.next)[0];
      if (!due) break;
      now = due.next;
      due.next += due.ms;
      act(() => due.fn());
    }
    now = end;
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
