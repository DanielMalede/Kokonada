// UI-994 (C-13): only three buttons with a set on remove the whole context row (prototype :192 .ctxrow.hasmini). With no room
// under the plate otherwise, only the context pill goes to the top row: the plan pill and the Spotify strip stay in the row, placed
// by the row's own height without the pill.
import { boardLayout, type BoardInput } from '../boardLayout';

const S22: BoardInput = { width: 384, height: 832, insetTop: 0, pebble: { cx: 192, cy: 394.3, r: 122.1 }, mini: false, ctxHeight: 106, ctaHeight: 50, navBottom: 48 };

describe('the row is kept unless three buttons and a set', () => {
  it('no room on a three-button phone with no set: the pill goes up, the row stays', () => {
    const l = boardLayout(S22);
    expect(l.ctxInTop).toBe(true);
    expect(l.ctxRowGone).toBe(false);
  });
  it('three buttons and a set: the row is gone', () => {
    expect(boardLayout({ ...S22, mini: true, ctxHeight: 48 }).ctxRowGone).toBe(true);
  });
  it('the row without the pill is placed by its own height, and ends 8 over the button when it fits', () => {
    const l = boardLayout({ ...S22, rowHeight: 48 });
    const ctaTop = 832 - l.ctaBottom - 50;
    expect(l.ctxInTop).toBe(true);
    expect(l.ctxTop + 48).toBeLessThanOrEqual(ctaTop - 8 + 1e-9);
  });
  it('a gesture phone with room: everything in the row, as before', () => {
    const l = boardLayout({ ...S22, navBottom: 24, ctxHeight: 48 });
    expect([l.ctxInTop, l.ctxRowGone]).toEqual([false, false]);
  });
});

// UI-1139 (C-14): at 200% text on a three-button phone the row without the context pill (about 126) still has no room between the
// plate and the button (about 100): the plan pill goes to the top row too, and whatever the row then holds ends above the button.
describe('200% text, three buttons: the row never runs under the button', () => {
  const BIG: BoardInput = { ...S22, ctxHeight: 170, ctaHeight: 56, navBottom: 48 };
  const ctaTop = (l: ReturnType<typeof boardLayout>) => 832 - l.ctaBottom - 56;
  it('rowHeight 126: the plan pill goes up, and the row ends above the button', () => {
    const l = boardLayout({ ...BIG, rowHeight: 126 });
    expect([l.ctxInTop, l.planInTop, l.ctxRowGone]).toEqual([true, true, false]);
    expect(l.ctxTop + 126).toBeLessThanOrEqual(ctaTop(l) - 8 + 1e-9);
  });
  it('the strip alone, once measured, is placed by its own height: under the plate when it fits', () => {
    const l = boardLayout({ ...BIG, rowHeight: 126, stripHeight: 70 });
    expect(l.planInTop).toBe(true);
    expect(l.ctxTop).toBeGreaterThanOrEqual(394.3 + 122.1 + 4 - 1e-9);
    expect(l.ctxTop + 70).toBeLessThanOrEqual(ctaTop(l) - 8 + 1e-9);
  });
  it('a strip taller than the room still ends above the button (it rises over the plate\'s edge, never under the button)', () => {
    const l = boardLayout({ ...BIG, rowHeight: 126, stripHeight: 120 });
    expect(l.ctxTop + 120).toBeLessThanOrEqual(ctaTop(l) - 8 + 1e-9);
  });
  it('the plan pill stays in the row until the row without the context pill was measured, and when that row fits', () => {
    expect(boardLayout(BIG).planInTop).toBe(false);
    expect(boardLayout({ ...BIG, rowHeight: 48 }).planInTop).toBe(false);
  });
  it('nothing changes at 100% and 130%', () => {
    for (const [ctx, row, cta] of [[48, 48, 50], [62, 62, 64]] as const) for (const nav of [24, 48]) {
      const l = boardLayout({ ...S22, ctxHeight: ctx, rowHeight: row, ctaHeight: cta, navBottom: nav });
      expect(l.planInTop).toBe(false);
    }
  });
});
