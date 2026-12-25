// The states of the deletion dialog (prototype :658) and of a pair whose one button must wait (:686).
import React from 'react';
import { Text } from 'react-native';
import { EqualPair, ErasureDialog, UiProvider } from '../primitives';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { act, byTestId, flat, render, texts, type Node } from './__fixtures__/rt';

const noop = () => undefined;
const show = (el: React.ReactElement) => render(<UiProvider theme="night" lang="he">{el}</UiProvider>);
const host = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string')[0];
const dimmed = (root: Node, id: string) => flat(host(root, `${id}.visual`)).opacity ?? 1;

describe('a pair with one button that must wait', () => {
  it('draws it dimmed and off for touch and TalkBack; the other stays as it was', async () => {
    const r = await show(<EqualPair buttons={[{ testID: 'keep', label: 'להשאיר', onPress: noop }, { testID: 'go', label: 'למחוק', onPress: noop, disabled: true }]} />);
    expect([dimmed(r.root, 'keep'), dimmed(r.root, 'go')]).toEqual([1, 0.45]);
    const [keep, go] = ['keep', 'go'].map((id) => byTestId(r.root, id)[0].props);
    expect([keep.disabled, go.disabled]).toEqual([false, true]);
    expect(go.accessibilityState).toMatchObject({ disabled: true });
  });
});

type Props = Partial<React.ComponentProps<typeof ErasureDialog>>;
const dialog = (props: Props = {}) => show(
  <ErasureDialog title="למחוק את החשבון?" lines={['שורה']} cannotRestore="אי אפשר לשחזר אותם." confirm="למחוק" cancel="ביטול" onConfirm={noop} onCancel={noop} {...props as object}>
    <Text>תוכן</Text>
  </ErasureDialog>,
);

describe('the deletion dialog', () => {
  it('that failed under a title of its own is the failure and nothing else: its sentence, close and try again', async () => {
    const onCancel = jest.fn();
    const r = await dialog({ failed: 'שום דבר לא נמחק.', failedTitle: 'המחיקה לא הושלמה.', onCancel });
    expect(texts(r.root)).toBe('המחיקה לא הושלמה. | שום דבר לא נמחק. | סגירה | לנסות שוב');
    expect(host(r.root, 'dialog-title').props.accessibilityRole).toBe('header');
    const [close, again] = byTestId(r.root, 'erasure-action');
    expect(flat(close)).toEqual(flat(again));
    await act(() => close.props.onPress());
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('a caller may name the way out of the failure (the moment\'s "ביטול", :653), and the failure is told at once as an alert', async () => {
    const r = await dialog({ failed: 'הרגע לא נמחק.', failedTitle: 'המחיקה לא הושלמה.', failedClose: 'ביטול' });
    expect(texts(r.root)).toBe('המחיקה לא הושלמה. | הרגע לא נמחק. | ביטול | לנסות שוב');
    const at = (root: Node, words: string) => root.findAll((n) => (n.type as unknown) === 'Text' && n.props.children === words)[0].props;
    expect(at(r.root, 'הרגע לא נמחק.')).toMatchObject({ accessibilityLiveRegion: 'assertive', accessibilityRole: 'alert' });
    const inPlace = await dialog({ failed: 'הסיסמה לא נכונה.' });
    expect(at(inPlace.root, 'הסיסמה לא נכונה.')).toMatchObject({ accessibilityLiveRegion: 'assertive', accessibilityRole: 'alert' });
  });

  it('says what offline means on a glass note of 14 on 1.5, and how it is confirmed in lines under it, before the content', async () => {
    const r = await dialog({ note: 'אין חיבור כרגע.', remarks: [{ text: 'אין נעילת מסך.', strong: true }, { text: 'מאשרים עם טביעת האצבע.' }] });
    expect(texts(r.root)).toBe('למחוק את החשבון? | שורה | אי אפשר לשחזר אותם. | אין חיבור כרגע. | אין נעילת מסך. | מאשרים עם טביעת האצבע. | תוכן | ביטול | למחוק');
    expect(r.root.findAllByType(GlassPanel).filter((p) => p.props.testID === 'erasure-note')).toHaveLength(1);
    const look = (text: string) => { const s = flat(r.root.findAllByType(Text).find((t) => t.props.children === text)!); return [s.fontSize, s.lineHeight]; };
    expect(look('אין חיבור כרגע.')).toEqual([14, 21]);
    expect(look('אין נעילת מסך.')).toEqual([14, 21]);
    expect(look('מאשרים עם טביעת האצבע.').map((v) => Math.round(Number(v) * 10) / 10)).toEqual([12, 17.4]);
  });

  it('holds only the deleting button where it cannot be done now', async () => {
    const r = await dialog({ confirmDisabled: true });
    expect(byTestId(r.root, 'erasure-action').map((b) => b.props.disabled)).toEqual([false, true]);
  });
});
