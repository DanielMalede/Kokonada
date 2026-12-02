import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { mountedLive, type Tap } from '../../../field/placementLedger.ts';
import { useCtaMachine } from '../CommitCTA.tsx';
import type { CtaPaint } from '../ctaState.ts';

// RA-1 (#333's /ship audit at 7382ee3): turning fieldOff back on is a fresh JS ledger, as the hook's docstring says, so
// taps that changed while it was off are a mount (mountedLive), never a start against the stale ledger: no phantom start,
// the tint stays with the mountedLive id, and the spacing does not hold the next real placement back.
jest.useFakeTimers();
afterAll(() => jest.useRealTimers());

const PAINT: CtaPaint = { id: 'abyss', face: 'dark' };
const J: Tap = { x: 0.6, y: 0.6 };
const R: Tap = { x: -0.6, y: -0.6 };
type Cta = ReturnType<typeof useCtaMachine>;

function Probe(p: { taps: readonly Tap[]; off: boolean; out: { current: Cta | null } }) {
  p.out.current = useCtaMachine(PAINT, 'full', p.taps, p.off);
  return null;
}

it('RA-1: fieldOff on, off, taps change, on again: no phantom start, tint owner is the mountedLive id', () => {
  const out: { current: Cta | null } = { current: null };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(React.createElement(Probe, { taps: [J], off: true, out }));
  });
  act(() => r.update(React.createElement(Probe, { taps: [J], off: false, out })));
  act(() => r.update(React.createElement(Probe, { taps: [R], off: false, out })));
  act(() => r.update(React.createElement(Probe, { taps: [R], off: true, out })));
  act(() => {
    jest.advanceTimersByTime(1000);
  });
  expect(out.current!.machine.starts).toBe(0);
  expect(out.current!.machine.tint).toMatchObject({ node: 'R', owner: mountedLive([R])[0].id });
  act(() => r.unmount());
});
