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
