import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { INK_FRAME_MS } from '../inkModel';
import { usePebbleGlide, useInkClock, type Placement, type Ticker } from '../useInkClock';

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

function Glide({ target, ms, ticker, out }: { target: Placement; ms: number; ticker: Ticker; out: { p: Placement } }) {
  out.p = usePebbleGlide(target, ms, ticker);
  return null;
}

describe('usePebbleGlide', () => {
  const A: Placement = { cx: 195, cy: 300, r: 100, opacity: 1 };
  const B: Placement = { cx: 195, cy: 120, r: 40, opacity: 0.85 };

  it('glides to the new place over the duration and arrives exactly', () => {
    const f = fakeTicker();
    const out = { p: A };
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<Glide target={A} ms={600} ticker={f.ticker} out={out} />); });
    act(() => tree.update(<Glide target={B} ms={600} ticker={f.ticker} out={out} />));
    f.advance(300);
    expect(out.p.cy).toBeLessThan(A.cy);
    expect(out.p.cy).toBeGreaterThan(B.cy);
    f.advance(400);
    expect(out.p).toEqual(B);
    expect(f.count()).toBe(0);
  });

  it('T-15 duration 0: it jumps, no timer', () => {
    const f = fakeTicker();
    const out = { p: A };
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<Glide target={A} ms={0} ticker={f.ticker} out={out} />); });
    act(() => tree.update(<Glide target={B} ms={0} ticker={f.ticker} out={out} />));
    expect(out.p).toEqual(B);
    expect(f.count()).toBe(0);
  });
});
