// The board's geometry (prototype session :520-:533 and its LAYL fix :1433): the rim words round the pebble's outer ring, the
// context row under it, the primary button over the tab bar, and the two never on top of each other (MB-483, MB-484).
import { boardLayout, type BoardInput } from '../boardLayout';

const base: BoardInput = { width: 390, height: 844, insetTop: 0, pebble: { cx: 195, cy: 400, r: 124 }, mini: false, ctxHeight: 48, ctaHeight: 50 };
// The owner's phone (SM-S906E, 411 x 891 dp, edge to edge, a 35 dp status bar): the surface scales the placement per axis.
const phone: BoardInput = { ...base, width: 411, height: 891, insetTop: 35, pebble: { cx: 195 * 411 / 390, cy: 400 * 891 / 844, r: 124 * 411 / 390 } };
const small: BoardInput = { ...base, width: 360, height: 740, mini: true, pebble: { cx: 180, cy: 400 * 740 / 844, r: 124 * Math.min(360 / 390, 740 / 844) } };
const overlap = (a: { top: number; bottom: number }, b: { top: number; bottom: number }) => a.top < b.bottom && b.top < a.bottom;

describe('the prototype frame gives the prototype numbers', () => {
  const l = boardLayout(base);
  it('the rim words sit round the outer ring: up 10 over it, down 12 under it, the sides 16 out at the pebble\'s height', () => {
    expect(l.rim.up).toEqual({ x: 195, y: 400 - 142 - 10 });
    expect(l.rim.down).toEqual({ x: 195, y: 400 + 142 + 12 });
    expect(l.rim.right).toEqual({ x: 195 + 142 + 16, y: 400 });
    expect(l.rim.left).toEqual({ x: 195 - 142 - 16, y: 400 });
  });
  it('the context row starts at 580, the primary button ends 100 above the bottom, 162 with the mini player', () => {
    expect(l.ctxTop).toBe(580);
    expect(l.ctaBottom).toBe(100);
    expect(boardLayout({ ...base, mini: true }).ctaBottom).toBe(162);
  });
  it('the top row is at 42, or 8 under a taller status bar (MB-482)', () => {
    expect(l.topRow).toBe(42);
    expect(boardLayout({ ...base, insetTop: 48 }).topRow).toBe(56);
  });
  it('the mood word is centred on the pebble', () => {
    expect(l.word).toEqual({ x: 195, y: 400 });
  });
  it('nothing is hidden when nothing collides', () => {
    expect(l.hidden).toEqual([]);
  });
});

describe('MB-483 the context row never runs under the primary button', () => {
  const frames: Array<[string, BoardInput]> = [
    ['the prototype frame', base], ['the owner\'s phone', phone], ['the phone with the mini player', { ...phone, mini: true }],
    ['a small phone (360 x 740) with the mini player', small],
    ['text at 130%', { ...phone, mini: true, ctxHeight: 62, ctaHeight: 64 }],
  ];
  it.each(frames)('%s', (_name, input) => {
    const l = boardLayout(input);
    const ctaTop = input.height - l.ctaBottom - input.ctaHeight;
    expect(l.ctxTop + input.ctxHeight).toBeLessThanOrEqual(ctaTop - 8);
    // and a rim word left on screen never sits on the row
    const row = { top: l.ctxTop, bottom: l.ctxTop + input.ctxHeight };
    for (const k of ['up', 'down', 'left', 'right'] as const) {
      if (l.hidden.includes(k)) continue;
      expect({ k, on: overlap({ top: l.rim[k].y - 9, bottom: l.rim[k].y + 9 }, row) && Math.abs(l.rim[k].x - input.width / 2) < input.width / 2 }).toEqual({ k, on: false });
    }
  });
  it('a lifted row hides the word it would cover, as the prototype does', () => {
    const l = boardLayout(small);
    expect(l.ctxTop).toBeLessThan(small.pebble.cy + small.pebble.r * 142 / 124 + 38);
    expect(l.hidden).toContain('down');
  });
});

describe('MB-484 the pleasant and unpleasant words stand at the pebble\'s sides, inside the screen', () => {
  it.each([['prototype', base], ['phone', phone]] as Array<[string, BoardInput]>)('%s', (_n, input) => {
    const l = boardLayout(input);
    expect(l.rim.left.y).toBeCloseTo(input.pebble.cy, 6);
    expect(l.rim.right.y).toBeCloseTo(input.pebble.cy, 6);
    expect(l.rim.left.x).toBeLessThan(input.pebble.cx - input.pebble.r);
    expect(l.rim.right.x).toBeGreaterThan(input.pebble.cx + input.pebble.r);
    expect(l.rim.left.x).toBeGreaterThan(20);
    expect(l.rim.right.x).toBeLessThan(input.width - 20);
  });
});

describe('the head column', () => {
  // The action row's 40 dp boxes end at 244 in the prototype, their words at about 234: the word at 248 stays.
  it('a head that grows down onto the upper rim word hides that word (text at 130%)', () => {
    expect(boardLayout({ ...base, headBottom: 244 }).hidden).not.toContain('up');
    expect(boardLayout({ ...base, headBottom: 270 }).hidden).toContain('up');
  });
});

// UI-930..939: the edges of real phones. Three-button navigation (prototype :192): the tab bar and the mini player rise 40, an
// element placed from the bottom (the primary button) 48, and with a set on the context row is gone, its pill in the top row
// (:524). The stage scaled to a short phone (360 x 640) keeps every part apart: where the row has no room between the plate and
// the button, it rides in the top row as well.
const NAV3 = 48;
const TAB_TOP = (nav: number) => 20 + 62 + (nav >= 40 ? nav - 8 : 0);
const S22: BoardInput = { ...base, width: 384, height: 832, insetTop: 32, pebble: { cx: 192, cy: 400 * 832 / 844, r: 124 * Math.min(384 / 390, 832 / 844) } };
const SHORT: BoardInput = { ...base, width: 360, height: 640, insetTop: 24, pebble: { cx: 180, cy: 400 * 640 / 844, r: 124 * Math.min(360 / 390, 640 / 844) } };
const TALL: BoardInput = { ...base, width: 412, height: 915, insetTop: 40, pebble: { cx: 206, cy: 400 * 915 / 844, r: 124 * Math.min(412 / 390, 915 / 844) } };

describe('three-button navigation (prototype :192, :524)', () => {
  it('the mini player rises 40 with the tab bar; a gesture bar lifts nothing', () => {
    expect(boardLayout({ ...base, mini: true, navBottom: NAV3 }).miniBottom).toBe(94 + 40);
    expect(boardLayout({ ...base, mini: true, navBottom: 24 }).miniBottom).toBe(94);
  });
  it('the primary button rises 48: 148 without the mini player, 210 with it', () => {
    expect(boardLayout({ ...base, navBottom: NAV3 }).ctaBottom).toBe(148);
    expect(boardLayout({ ...base, mini: true, navBottom: NAV3 }).ctaBottom).toBe(210);
    expect(boardLayout({ ...base, mini: true, navBottom: 24 }).ctaBottom).toBe(162);
  });
  it('with a set on, the context row is gone and its pill rides in the top row; without one it stays', () => {
    expect(boardLayout({ ...base, mini: true, navBottom: NAV3 }).ctxInTop).toBe(true);
    expect(boardLayout({ ...base, mini: false, navBottom: NAV3 }).ctxInTop).toBe(false);
    expect(boardLayout({ ...base, mini: true, navBottom: 24 }).ctxInTop).toBe(false);
  });
});

describe('every phone keeps the parts apart: the button over the mini player, the mini player over the tab bar', () => {
  const cases: Array<[string, BoardInput]> = [];
  for (const [name, f] of [['S22+ 384 x 832', S22], ['short 360 x 640', SHORT], ['tall 412 x 915', TALL]] as Array<[string, BoardInput]>) {
    for (const nav of [24, NAV3]) for (const mini of [false, true]) for (const [scale, ctx, cta] of [['100%', 48, 50], ['130%', 62, 64], ['200%', 96, 98]] as const) {
      cases.push([`${name}, nav ${nav}, ${mini ? 'a set on' : 'no set'}, text ${scale}`, { ...f, navBottom: nav, mini, ctxHeight: ctx, ctaHeight: cta }]);
    }
  }
  it.each(cases)('%s', (_n, input) => {
    const l = boardLayout(input);
    const nav = input.navBottom ?? 0;
    const ctaTop = input.height - l.ctaBottom - input.ctaHeight;
    const lowest = input.mini ? l.miniBottom + 58 : TAB_TOP(nav);
    // the button stands over the mini player (or the tab bar) and never under it
    expect(l.ctaBottom).toBeGreaterThanOrEqual(lowest);
    if (input.mini) expect(l.miniBottom).toBeGreaterThanOrEqual(TAB_TOP(nav));
    // the button starts under the plate's centre at least: it never covers the pebble's upper half
    expect(ctaTop).toBeGreaterThan(input.pebble.cy);
    if (!l.ctxInTop) {
      // the row starts under the plate and ends 8 over the button
      expect(l.ctxTop).toBeGreaterThanOrEqual(input.pebble.cy + input.pebble.r + 4 - 1e-9);
      expect(l.ctxTop + input.ctxHeight).toBeLessThanOrEqual(ctaTop - 8 + 1e-9);
    }
  });
  it('the short phone with a set on: the row has no room under the plate, so its pill goes to the top row', () => {
    expect(boardLayout({ ...SHORT, mini: true, navBottom: 24 }).ctxInTop).toBe(true);
  });
});
