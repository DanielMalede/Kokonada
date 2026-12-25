// The board laid out as the prototype draws it (session :520-:533): the mood word inside the pebble, the rim words round it,
// the context row under it, the primary on the tab bar, the avatar under the status bar. The geometry itself is boardLayout's
// (boardLayout.test.ts); this pins that the screen puts each part where that geometry says, in the surface's own frame.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { SessionScreen } from '../SessionScreen';
import { boardLayout } from '../boardLayout';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const words = (n: any): string[] => texts(n).split(' | ').filter(Boolean);
const style = (root: any, id: string) => StyleSheet.flatten(host(root, id)[0].props.style);
const FRAME: SurfaceFrame = { width: 390, height: 844, place: { cx: 195, cy: 400, r: 124, opacity: 1 } };
const INSETS = { top: 35, bottom: 0, start: 0, end: 0, keyboard: 0 };

async function mountBoard(frame: SurfaceFrame = FRAME) {
  const h = await harness();
  const r = await h.mount(
    <SystemInsetsContext.Provider value={INSETS}>
      <SurfaceFrameContext.Provider value={frame}><SessionScreen /></SurfaceFrameContext.Provider>
    </SystemInsetsContext.Provider>,
  );
  return { h, r };
}
// A first run's coach is up on a fresh store (UI-1000): it stands under the plate and pushes the row, so the geometry is asked with it.
const layoutOf = (frame: SurfaceFrame, mini = false, coach?: { height: number; cta: boolean }) => boardLayout({ width: frame.width, height: frame.height, insetTop: INSETS.top, pebble: frame.place, mini, ctxHeight: 48, ctaHeight: 50, coach });

describe('MB-484 the rim words stand round the pebble, on its physical sides', () => {
  it('each word is centred on its point of the outer ring, in a left-to-right holder', async () => {
    const { r } = await mountBoard();
    const l = layoutOf(FRAME);
    expect(style(r.root, 'rim-row').direction).toBe('ltr');
    for (const k of ['up', 'down', 'left', 'right'] as const) {
      const s = style(r.root, `rim-${k}`);
      expect({ k, x: s.left + s.width / 2, y: s.top + s.height / 2 }).toEqual({ k, x: l.rim[k].x, y: l.rim[k].y });
    }
    expect(words(host(r.root, 'rim-right')[0])).toEqual(['נעים']);
    expect(words(host(r.root, 'rim-left')[0])).toEqual(['לא נעים']);
  });
});

describe('the mood word is inside the pebble', () => {
  it('before a tap the pebble says "נגיעה כאן"; after it, the mood word and "1 מתוך 3 · הבחירה שלך"', async () => {
    const { h, r } = await mountBoard();
    const s = style(r.root, 'pebble-word');
    expect({ left: s.left, top: s.top, width: s.width, height: s.height }).toEqual({ left: 195 - 124, top: 400 - 124, width: 248, height: 248 });
    expect(words(host(r.root, 'pebble-word')[0])).toEqual(['נגיעה כאן']);
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    const inside = words(host(r.root, 'pebble-word')[0]);
    expect(inside).toContain('1 מתוך 3 · הבחירה שלך');
    expect(inside).toHaveLength(2);
    expect(host(r.root, 'pebble-word')[0].props.pointerEvents).toBe('none');
  });
});

describe('MB-483 the context row and the primary button', () => {
  it('the row is where the geometry puts it, and the button stands on the tab bar', async () => {
    const { h, r } = await mountBoard();
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    // r23: this store's screen is not 'session', so no coach is up (coachStep): the geometry is asked without it. The coach's own
    // place, and the row it pushes, are pinned in SessionFlows.test.tsx (screen 'session') and boardLayout.coach.test.ts.
    expect(host(r.root, 'coach-place')).toHaveLength(0);
    const l = layoutOf(FRAME);
    expect(style(r.root, 'ctx-row').top).toBe(l.ctxTop);
    expect(style(r.root, 'screen-footer').bottom).toBe(l.ctaBottom);
    expect(byTestId(host(r.root, 'screen-footer')[0], 'primary')).toHaveLength(1);
    expect(words(host(r.root, 'ctx-row')[0]).join(' ')).toContain('הקשר');
    expect(words(host(r.root, 'ctx-row')[0]).join(' ')).toContain('· לא חובה');
  });
  it('the row measures itself and the button, and moves up when they would meet', async () => {
    const short: SurfaceFrame = { width: 360, height: 740, place: { cx: 180, cy: 350.7, r: 108.7, opacity: 1 } };
    const { h, r } = await mountBoard(short);
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    await act(() => host(r.root, 'ctx-row')[0].props.onLayout({ nativeEvent: { layout: { x: 22, y: 0, width: 316, height: 62 } } }));
    await act(() => host(r.root, 'screen-footer')[0].props.onLayout({ nativeEvent: { layout: { x: 50, y: 0, width: 260, height: 64 } } }));
    const top = style(r.root, 'ctx-row').top;
    expect(top + 62).toBeLessThanOrEqual(740 - style(r.root, 'screen-footer').bottom - 64 - 8);
  });
});

describe('the list actions are words with dots between them (prototype .spick)', () => {
  it('"בחירה מרשימה" alone before a tap; then "· הסרת האחרונה · ניקוי"', async () => {
    const { h, r } = await mountBoard();
    expect(words(host(r.root, 'board-actions')[0])).toEqual(['בחירה מרשימה']);
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    expect(words(host(r.root, 'board-actions')[0])).toEqual(['בחירה מרשימה', '·', 'הסרת האחרונה', '·', 'ניקוי']);
  });
});

describe('MB-482 the corner under the status bar', () => {
  it('the avatar row starts 8 under a 35 dp status bar (42 on the prototype frame), at the start side 22 in', async () => {
    const { r } = await mountBoard();
    const s = style(r.root, 'board-top');
    expect(s.top).toBe(43);
    expect(s.start).toBe(22);
    expect(s.end).toBe(22);
    expect(byTestId(r.root, 'avatar').length).toBeGreaterThan(0);
  });
});

describe('the primary glows in the mood (prototype :713 data-glow)', () => {
  it('a 36 dp halo of the palette\'s accent at .3 round the button', async () => {
    const { h, r } = await mountBoard();
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    const glow = style(r.root, 'cta-glow');
    expect(String(glow.boxShadow)).toMatch(/^0 0 36px rgba\(\d+, \d+, \d+, 0\.3\)$/);
    expect(glow.borderRadius).toBeGreaterThan(40);
  });
});
