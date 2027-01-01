// The board without a connection (prototype .offl :693, .isoff :193): the root draws the offline bar (BannerContext says it is
// up), so the board draws none of its own, but its top row moves down under it and the head gives it its room; online, the
// board's own bar says the server is down. The status pill and
// the greeting of a returning user are drawn from the store (boardStatus.ts).
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { BannerContext } from '../../../../app/ui/surfaceScreen';
import { SessionScreen } from '../SessionScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const FRAME: SurfaceFrame = { width: 390, height: 844, place: { cx: 195, cy: 400, r: 124, opacity: 1 } };
const INSETS = { top: 35, bottom: 0, start: 0, end: 0, keyboard: 0 };

async function mountBoard(bannerUp = false) {
  const h = await harness();
  const r = await h.mount(
    <SystemInsetsContext.Provider value={INSETS}>
      <BannerContext.Provider value={bannerUp}>
        <SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider>
      </BannerContext.Provider>
    </SystemInsetsContext.Provider>,
  );
  return { h, r };
}

describe('the board offline', () => {
  it('under the root\'s bar: no bar of its own, the top row under the bar, no head', async () => {
    const { h, r } = await mountBoard(true);
    await act(() => h.store.setState({ online: false }));
    expect(host(r.root, 'board-banner')).toHaveLength(0);
    expect(texts(r.root)).not.toContain('אין חיבור.');
    expect(StyleSheet.flatten(host(r.root, 'board-top')[0].props.style).top).toBe(35 + 56 + 8);
    expect(texts(r.root)).not.toContain('מה ההרגשה?');
  });
  it('online with no bar the top row is under the status bar only', async () => {
    const { r } = await mountBoard(false);
    expect(StyleSheet.flatten(host(r.root, 'board-top')[0].props.style).top).toBe(Math.max(42, 35 + 8));
  });
  it('the server down: its own line', async () => {
    const { h, r } = await mountBoard();
    await act(() => h.store.setState({ serverDown: true }));
    expect(texts(host(r.root, 'board-banner')[0])).toContain('השרת לא עונה. רגעים נשמרים בטלפון ויעלו כשהוא יחזור.');
  });
});

describe('the status pill', () => {
  // prototype :521: "no recent reading" needs a connected source (S.health); consent alone is still "mood only".
  it('"רק מצב רוח" without consent and with consent but no source; a source with no reading: no recent reading', async () => {
    const { h, r } = await mountBoard();
    expect(texts(host(r.root, 'status-pill')[0])).toContain('רק מצב רוח');
    await act(() => h.store.setState({ grantId: 'g1' }));
    expect(texts(host(r.root, 'status-pill')[0])).toContain('רק מצב רוח');
    await act(() => h.store.setState({ device: { ...h.s().device, hcGrant: 'all' } }));
    expect(texts(host(r.root, 'status-pill')[0])).toContain('אין קריאה עדכנית של הדופק');
  });
});

describe('a returning user', () => {
  it('is greeted by the time of day, and asked how they feel then', async () => {
    const { h, r } = await mountBoard();
    await act(() => h.store.setState({ firstRun: false }));
    expect(texts(r.root)).toMatch(/בוקר טוב\.|צהריים טובים\.|ערב טוב\.|היי\./);
    expect(texts(r.root)).not.toContain('מה ההרגשה?');
  });
});
