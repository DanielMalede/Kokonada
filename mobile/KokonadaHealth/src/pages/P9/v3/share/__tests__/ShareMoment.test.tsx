// Sharing a moment (SH.share, SH.photodeny) over the real store. The phone is a stateful fake: its drawing is the card itself
// written down, so a test can read off the sent picture exactly what it holds and compare it with the one on the screen.
import React from 'react';
import { StyleSheet } from 'react-native';
import { accountMount, act, byTestId, flushAll } from '../../../../../app/ui/__tests__/__fixtures__/accountMount';
import { button, OWNER_PHONE, press, texts, type Node } from '../../../../../app/ui/__tests__/__fixtures__/rt';
import { GlassButton, PrimaryButton, QuietButton } from '../../../../../app/ui/primitives';
import type { ShareCard } from '../../../../../design/pg/share/shareCardModel';
import { t, type StrKey } from '../../../../../i18n/v3/t';
import { ShareMoment, type ShareIo } from '../ShareMoment';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const at = new Date(2026, 11, 10, 21, 40).toISOString();
const DATE = '10 בדצמבר 2026 · 21:40';
const moment = (momentId: string, taps = [{ x: 0.7, y: 0.6 }]) =>
  ({ momentId, kind: 'set', createdAt: at, endedAt: null, taps, contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null } });

function fakePhone() {
  const p = {
    drawFails: false, saves: true, saveAnswer: 'ok' as 'ok' | 'denied' | 'failed' | 'unsupported', shareAnswer: 'ok' as 'ok' | 'failed' | 'unsupported',
    held: false, photos: [] as string[], sent: [] as string[], waiting: [] as Array<() => void>,
    /** Every request that waits is answered, so a second one that slipped through is seen. */
    release: () => { p.waiting.splice(0).forEach((r) => r()); },
  };
  const wait = () => (p.held ? new Promise<void>((r) => { p.waiting.push(r); }) : Promise.resolve());
  const io: ShareIo = {
    draw: async (card) => (p.drawFails ? null : JSON.stringify(card)),
    canSave: () => p.saves,
    save: async (png) => { await wait(); if (p.saveAnswer === 'ok') p.photos.push(png); return p.saveAnswer; },
    share: async (png) => { await wait(); if (p.shareAnswer === 'ok') p.sent.push(png); return p.shareAnswer; },
  };
  return { p, io };
}

const cardOf = (png: string) => JSON.parse(png) as ShareCard;
const shown = (root: Node): string | null => {
  const img = root.findAll((n) => n.props.testID === 'share-picture' && !!n.props.source?.uri);
  return img.length ? String(img[0].props.source.uri).replace('data:image/png;base64,', '') : null;
};
const off = (root: Node, label: string) => {
  const b = button(root, label);
  return !!(b.props.disabled || b.props.accessibilityState?.disabled || !b.props.onPress);
};

async function open(taps?: Array<{ x: number; y: number }>, set?: (p: ReturnType<typeof fakePhone>['p']) => void) {
  const h = await accountMount();
  const f = fakePhone();
  set?.(f.p);
  await act(() => h.store.setState({ moments: { state: 'list', items: [moment('m1', taps), moment('m2', [{ x: -0.8, y: 0.8 }])] as never } }));
  const r = await h.mount(<ShareMoment momentId="m1" io={f.io} />);
  await flushAll();
  return { h, root: r.root, ...f };
}

describe('sharing a moment', () => {
  it('its sheet may take 94% of the screen (:664), where any other takes 88%', async () => {
    const { root } = await open();
    const panel = root.findAll((n) => n.props.testID === 'share-sheet-frame.panel' && typeof n.type === 'string')[0];
    expect((StyleSheet.flatten(panel.props.style).maxHeight as number) / OWNER_PHONE.height).toBeCloseTo(0.94, 5);
  });
  it('word and date are off on every opening', async () => {
    for (let i = 0; i < 2; i++) {
      const { root } = await open();
      expect(cardOf(shown(root)!)).toMatchObject({ word: null, dateText: null });
      await press(root, `${he('share.date')}, ${he('share.date.sub')}`);
      await flushAll();
      expect(cardOf(shown(root)!).dateText).toBe(DATE);
    }
  });

  it('the preview is the image that is sent, and it holds the points, the chosen word and date and the language, nothing else', async () => {
    const { root, p } = await open();
    await act(() => byTestId(root, 'share-word')[0].props.onPress());
    await act(() => byTestId(root, 'share-date')[0].props.onPress());
    await flushAll();
    const preview = shown(root)!;
    await press(root, he('share.go'));
    await press(root, he('share.save'));
    await flushAll();
    expect(p.sent).toEqual([preview]);
    expect(p.photos).toEqual([preview]);
    const card = cardOf(preview);
    expect(Object.keys(card).sort()).toEqual(['dateText', 'lang', 'taps', 'word']);
    expect(card).toMatchObject({ taps: [{ x: 0.7, y: 0.6 }], dateText: DATE, lang: 'he' });
    expect(texts(root)).toContain(he('share.word.sub', { word: card.word! }));
    expect(preview).not.toContain('m1');
  });

  it('a drawing failure turns both buttons off and says so', async () => {
    const { root } = await open(undefined, (p) => { p.drawFails = true; });
    expect(shown(root)).toBeNull();
    expect(off(root, he('share.go'))).toBe(true);
    expect(off(root, he('share.save'))).toBe(true);
    expect(texts(root)).toContain(he('share.drawFailed'));
  });

  it('a redraw that fails takes the old picture away, so what was not chosen is never sent', async () => {
    const { root, p } = await open();
    p.drawFails = true;
    await act(() => byTestId(root, 'share-date')[0].props.onPress());
    await flushAll();
    expect(shown(root)).toBeNull();
    expect(off(root, he('share.go'))).toBe(true);
  });

  it('a moment without points shows the gone view', async () => {
    const { root } = await open([]);
    expect(texts(root)).toContain(he('share.gone'));
    expect(texts(root)).toContain(he('moment.goneSub'));
    expect(byTestId(root, 'share-date')).toHaveLength(0);
  });

  it('a moment deleted while the sheet is open turns into the gone view, never into another moment', async () => {
    const { h, root } = await open();
    await act(() => h.store.setState({ moments: { state: 'list', items: [moment('m2')] as never } }));
    await flushAll();
    expect(texts(root)).toContain(he('share.gone'));
    expect(shown(root)).toBeNull();
  });

  it('saving shows its state and blocks a second press, and then says it was saved', async () => {
    const { h, root, p } = await open(undefined, (x) => { x.held = true; });
    const save = button(root, he('share.save')).props.onPress;
    await act(() => { save(); save(); });
    expect(p.waiting).toHaveLength(1); // the second press asked the phone for nothing
    expect(texts(root)).toContain(he('share.saving'));
    expect(off(root, he('share.go'))).toBe(true);
    await act(() => p.release());
    await flushAll();
    expect(p.photos).toHaveLength(1);
    // LOOK-3 17 (prototype L807): "saved" is the app's toast, not a line at the end of the scroll.
    expect(h.s().toast?.key).toBe('share.saved');
    expect(texts(root)).not.toContain(he('share.saved'));
    expect(texts(root)).not.toContain(he('share.saving'));
  });

  it('the choice cannot change while the picture is being saved', async () => {
    const { root, p } = await open(undefined, (x) => { x.held = true; });
    await act(() => { button(root, he('share.save')).props.onPress(); });
    expect(byTestId(root, 'share-date')[0].props.disabled).toBe(true);
    await act(() => p.release());
    await flushAll();
  });

  it('a failure keeps the sheet open and says which one failed', async () => {
    const { root } = await open(undefined, (p) => { p.saveAnswer = 'failed'; p.shareAnswer = 'failed'; });
    await press(root, he('share.save'));
    await flushAll();
    expect(texts(root)).toContain(he('share.saveFailed'));
    // LOOK-3 17: a failure is said just above the buttons, in the bar that stays on screen, not under the picture.
    const bar = root.findAll((n) => n.props.testID === 'sheet-actions' && typeof n.type === 'string')[0];
    expect(texts(bar)).toContain(he('share.saveFailed'));
    await press(root, he('share.go'));
    await flushAll();
    expect(texts(root)).toContain(he('share.shareFailed'));
    expect(shown(root)).not.toBeNull();
  });

  it('sharing from the denied dialog keeps the chosen word and date', async () => {
    const { root, p } = await open(undefined, (x) => { x.saveAnswer = 'denied'; });
    await act(() => byTestId(root, 'share-word')[0].props.onPress());
    await act(() => byTestId(root, 'share-date')[0].props.onPress());
    await flushAll();
    const chosen = shown(root)!;
    await press(root, he('share.save'));
    await flushAll();
    expect(texts(root)).toContain(he('photodeny.title'));
    await press(root, he('photodeny.share'));
    await flushAll();
    expect(p.sent).toEqual([chosen]);
    expect(cardOf(chosen)).toMatchObject({ dateText: DATE });
    expect(cardOf(chosen).word).not.toBeNull();
  });

  it('the denied dialog opens the phone settings and goes back to the picture with the choice kept', async () => {
    const { h, root } = await open(undefined, (x) => { x.saveAnswer = 'denied'; });
    await act(() => byTestId(root, 'share-date')[0].props.onPress());
    await flushAll();
    await press(root, he('share.save'));
    await flushAll();
    await press(root, he('photodeny.settings'));
    expect(h.phone.settingsOpened).toBe(1);
    await press(root, he('photodeny.back'));
    await flushAll();
    expect(cardOf(shown(root)!).dateText).toBe(DATE);
  });

  it('the denied dialog (L675): share and settings are glass, "back" is an underlined link, and nothing is the primary', async () => {
    const { root } = await open(undefined, (x) => { x.saveAnswer = 'denied'; });
    await press(root, he('share.save'));
    await flushAll();
    expect(root.findAllByType(PrimaryButton)).toHaveLength(0);
    expect(root.findAllByType(GlassButton).map((b) => b.props.label)).toEqual([he('photodeny.share'), he('photodeny.settings')]);
    const back = root.findAllByType(QuietButton).filter((b) => b.props.label === he('photodeny.back'));
    expect(back).toHaveLength(1);
    expect(back[0].props.underline).toBe(true);
  });

  it('a phone that cannot save without a permission offers sharing alone', async () => {
    const { root } = await open(undefined, (p) => { p.saves = false; });
    expect(texts(root)).not.toContain(he('share.save'));
    expect(off(root, he('share.go'))).toBe(false);
  });

  it('the cross leads back to the moment it came from', async () => {
    const { h, root } = await open();
    await press(root, he('share.back'));
    expect(h.s().sheet).toEqual({ kind: 'moment', momentId: 'm1' });
  });
});
