// The root's layers (designer review of #378, must-fix 1, 6 and 9): Android's back goes through the store's back and the
// app is left only from the board with nothing open; while a sheet or dialog is open, the screen, "אישי" and the tab bar
// are hidden from TalkBack; the archive's moment sheet and its dialogs are drawn in the root's layer above the tab bar, with
// "גם לשכוח" inside the erasure dialog's card; the tab bar is track 1's glass and names the current tab (role tab, selected).
import React from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import { act, press, pressables } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { PebbleRoot } from '../PebbleRoot';

type Handler = () => boolean | null | undefined;
let handlers: Handler[] = [];
beforeEach(() => {
  handlers = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_e: string, h: Handler) => {
    handlers.push(h);
    return { remove: () => { handlers = handlers.filter((x) => x !== h); } };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());
const back = () => { let handled = false; for (const h of [...handlers].reverse()) { if (h()) { handled = true; break; } } return handled; };

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const content = (root: any) => host(root, 'screenSurface.content')[0];

describe('Android back', () => {
  it('closes an open sheet first, then walks back; on the board with nothing open it lets the phone leave the app', async () => {
    const h = await harness();
    h.s().go('session');
    await h.mount(<PebbleRoot />);
    await act(() => h.s().openSheet({ kind: 'pick' }));
    let handled = false;
    await act(() => { handled = back(); });
    expect(handled).toBe(true);
    expect(h.s().sheet).toBeNull();
    await act(() => h.s().go('archive'));
    await act(() => { handled = back(); });
    expect(handled).toBe(true);
    await act(() => h.s().go('session'));
    await act(() => { handled = back(); });
    expect(handled).toBe(false);
  });
});

describe('what is behind a layer', () => {
  it('a sheet hides the screen, "אישי" and the tab bar from TalkBack, and shows them again when it closes', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    expect(content(r.root).props.importantForAccessibility).not.toBe('no-hide-descendants');
    await act(() => h.s().openSheet({ kind: 'context' }));
    expect(content(r.root).props.importantForAccessibility).toBe('no-hide-descendants');
    expect(content(r.root).findAll((n: any) => n.props.accessibilityRole === 'tab').length).toBeGreaterThan(0);
    await act(() => h.s().closeSheet());
    expect(content(r.root).props.importantForAccessibility).not.toBe('no-hide-descendants');
  });
});

describe('the archive\'s layers sit in the root, above the tab bar', () => {
  it('the moment sheet and its erasure dialog are in the overlays, the forget switch inside the dialog card', async () => {
    const h = await harness();
    h.s().tapPlate({ x: 0.3, y: 0.2 });
    await act(() => h.s().saveMoment());
    h.s().go('archive');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    const id = h.s().moments.items[0]?.momentId;
    if (!id) throw new Error('the fake server has no moment to open');
    await act(() => h.s().openMoment(id));
    await flush();
    const overlays = host(r.root, 'screenSurface.overlays')[0];
    expect(host(overlays, 'moment-sheet')).toHaveLength(1);
    expect(host(content(r.root), 'moment-sheet')).toHaveLength(0);
    await press(r.root, 'מחיקת הרגע');
    const card = overlays.findAllByType(GlassPanel).find((p: any) => p.props.usage === 'dialogs');
    expect(card).toBeTruthy();
    // L1317: the prototype's forget control is a glass row with a switch (SWR), so the role is switch: it was a tick box before the delete dialog took the switch row.
    expect(card.findAll((n: any) => n.props.accessibilityRole === 'switch')).not.toHaveLength(0);
    expect(card.findAll((n: any) => n.props.accessibilityRole === 'checkbox')).toHaveLength(0);
  });
});

describe('the tab bar', () => {
  it('is a glass tab bar whose tabs are role tab, the current one selected and drawn', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    const bar = r.root.findAllByType(GlassPanel).find((p: any) => p.props.usage === 'tabBar')!;
    expect(bar).toBeTruthy();
    const tabs = pressables(bar).filter((n: any) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function');
    expect(tabs).toHaveLength(3);
    const selected = tabs.filter((t: any) => t.props.accessibilityState?.selected);
    expect(selected).toHaveLength(1);
    expect(selected[0].props.accessibilityLabel).toBe('עכשיו');
    // The pill is drawn inside the 48dp press.
    const fill = (t: any) => {
      const s = StyleSheet.flatten(t.findAll((n: any) => typeof n.type === 'string' && String(n.props.testID).endsWith('.fill'))[0].props.style) as any;
      return (typeof s.opacity === 'number' ? s.opacity : s.opacity.__getValue()) > 0 ? s.backgroundColor : 'transparent';
    };
    expect(fill(selected[0])).not.toBe('transparent');
    expect(tabs.filter((t: any) => !t.props.accessibilityState?.selected).map(fill).every((f: unknown) => !f || f === 'transparent')).toBe(true);
    await press(r.root, 'ארכיון');
    await flush();
    const now = pressables(r.root.findAllByType(GlassPanel).find((p: any) => p.props.usage === 'tabBar')!)
      .filter((n: any) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function' && n.props.accessibilityState?.selected);
    expect(now.map((t: any) => t.props.accessibilityLabel)).toEqual(['ארכיון']);
  });

  it('the toast is a glass dialog layer read politely', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await act(() => h.s().showToast('gen.cancelled'));
    const toast = r.root.findAllByType(GlassPanel).find((p: any) => p.props.testID === 'toast-panel');
    expect(toast?.props.usage).toBe('dialogs');
  });
});
