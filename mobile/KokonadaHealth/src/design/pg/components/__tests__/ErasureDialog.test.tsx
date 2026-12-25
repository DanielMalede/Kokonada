// T-05 every erasure dialog has equal cancel and delete buttons and the line "אי אפשר לשחזר".
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { Animated, BackHandler, Dimensions, ScrollView, Text } from 'react-native';
import { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, findPressables, flat, mount, rerender, textOf } from '../../__tests__/__fixtures__/render';
import { useBackToClose } from '../../surface/modalLayer';
import { ERASURE_COPY, ERASURE_KINDS, ErasureDialog, erasureRows, type ErasureKind } from '../ErasureDialog';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const THEMES = ['night', 'day'] as const;
const lines = [{ kind: 'deleted' as const, text: 'כל הרגעים שנשמרו' }, { kind: 'stays' as const, text: 'החשבון בספוטיפיי' }];
const render = (kind: ErasureKind, env: Parameters<typeof mount>[1] = {}, props: Partial<React.ComponentProps<typeof ErasureDialog>> = {}) =>
  mount(<ErasureDialog kind={kind} title="למחוק?" lines={lines} cancelLabel="ביטול" confirmLabel="למחוק" onCancel={() => undefined} onConfirm={() => undefined} {...props} />, env);

const buttons = (root: ReturnType<typeof mount>['root']) => findPressables(root).filter((p) => /erasure\.(cancel|confirm)/.test(String(p.props.testID)));
/** The drawn shape of a button, without its press-scale animation value (a fresh Animated.Value per button). */
const visualOf = (root: ReturnType<typeof mount>['root'], id: string) => {
  const style = { ...flat(byTestId(root, `${id}.visual`).props.style) };
  delete style.transform;
  return style;
};

describe('T-05 the seven dialogs', () => {
  it('are the seven the contract lists, in its words', () => {
    // Written out here (docs/contracts/tokens/pebble-glass.tokens.json, T-05): the component's list is the token file's own.
    expect(ERASURE_KINDS).toEqual(['delete account', 'withdraw consent', 'delete moment', 'reset learning', 'disconnect Google', 'sign out with pending items', 'Spotify reconnect']);
  });

  describe.each(ERASURE_KINDS.flatMap((k) => THEMES.map((t) => [k, t] as const)))('%s, %s', (kind, theme) => {
    it('has exactly two buttons of the same width, height, fill, border, weight and font size', () => {
      const { root } = render(kind, { theme });
      const [cancel, confirm] = buttons(root);
      expect(buttons(root)).toHaveLength(2);
      expect(flat(cancel.props.style)).toEqual(flat(confirm.props.style));
      expect(visualOf(root, 'erasure.cancel')).toEqual(visualOf(root, 'erasure.confirm'));
      const texts = root.findAllByType(Text).filter((n) => ['ביטול', 'למחוק'].includes(String(n.props.children)));
      expect(texts).toHaveLength(2);
      expect(flat(texts[0].props.style)).toEqual({ ...flat(texts[1].props.style), color: flat(texts[0].props.style).color });
    });
    it('neither uses the primary fill, and each is at least 48dp high', () => {
      const { root } = render(kind, { theme });
      for (const id of ['erasure.cancel', 'erasure.confirm']) {
        expect(visualOf(root, id).backgroundColor).not.toBe(rgbaString(PEBBLE.themes[theme].primary.fill));
        expect(visualOf(root, id).minHeight).toBeGreaterThanOrEqual(PEBBLE.layout.touchTargetMin);
      }
      for (const p of buttons(root)) expect(flat(p.props.style).minHeight).toBeGreaterThanOrEqual(PEBBLE.layout.touchTargetMin);
    });
    it('contains the line "אי אפשר לשחזר", flagged in the data, bold', () => {
      const { root } = render(kind, { theme });
      const row = root.findAll((n) => n.props?.testID === 'erasure.cannotRestore')[0];
      expect(row).toBeDefined();
      expect(row.props.accessibilityLabel ?? textOf(row)).toContain(PEBBLE.components.erasureDialog.mustContainLine);
      expect(erasureRows(lines).filter((r) => r.kind === 'cannotRestore')).toEqual([{ kind: 'cannotRestore', text: PEBBLE.components.erasureDialog.mustContainLine, emphasis: 'bold' }]);
      const text = root.findAllByType(Text).find((n) => String(n.props.children) === PEBBLE.components.erasureDialog.mustContainLine)!;
      expect(flat(text.props.style).fontFamily).toMatch(/Medium|SemiBold|Heebo/);
    });
  });

  it('the busy and failed words are the ones the contract quotes', () => {
    expect(PEBBLE.components.erasureDialog.busyState).toContain(ERASURE_COPY.busy);
    expect(PEBBLE.components.erasureDialog.failedState).toContain(ERASURE_COPY.retry);
  });

  it('the line is the fixed phrase, not a prop: a dialog cannot be built without it', () => {
    expect(ERASURE_COPY.cannotRestore).toBe('אי אפשר לשחזר');
    const rows = erasureRows([]);
    expect(rows.some((r) => r.kind === 'cannotRestore')).toBe(true);
  });

  it('lists what is deleted and what stays', () => {
    const { root } = render('delete account');
    expect(textOf(root)).toContain('כל הרגעים שנשמרו');
    expect(textOf(root)).toContain('החשבון בספוטיפיי');
    expect(erasureRows(lines).map((r) => r.kind)).toEqual(['deleted', 'stays', 'cannotRestore']);
  });
});

describe('the dialog itself', () => {
  it('title in voice.s (Bellefair 24), radius 28, at most 560dp wide, drawn in the root (no Modal)', () => {
    const { root } = render('delete moment');
    const title = root.findAllByType(Text).find((n) => String(n.props.children) === 'למחוק?')!;
    expect(flat(title.props.style).fontSize).toBe(PEBBLE.typography.scale['voice.s'].sizeSp['100%']);
    const panel = flat(byTestId(root, 'erasure.panel').props.style);
    expect(panel.borderRadius).toBe(PEBBLE.radius.dialog);
    expect(panel.maxWidth).toBe(PEBBLE.layout.contentMaxWidth.dialogsMaxDp);
    expect(root.findAll((n) => (n.type as { displayName?: string }).displayName === 'Modal')).toHaveLength(0);
    const src = fs.readFileSync(path.resolve(__dirname, '../ErasureDialog.tsx'), 'utf8');
    expect(src.replace(/\/\/.*$/gm, '')).not.toMatch(/\bModal\b/);
  });

  it('the action row stays outside the scrolling body, so long text never hides the buttons', () => {
    const long = Array.from({ length: 60 }, (_, i) => ({ kind: 'deleted' as const, text: `פריט ${i}` }));
    const { root } = render('reset learning', {}, { lines: long });
    const scroll = root.findByType(ScrollView);
    const inside = scroll.findAll((n) => /erasure\.(cancel|confirm)$/.test(String(n.props?.testID)));
    expect(inside).toHaveLength(0);
    expect(buttons(root)).toHaveLength(2);
    expect(root.findAll((n) => n.props?.testID === 'erasure.actionBar')).not.toHaveLength(0);
  });

  it('stacks the two equal buttons below 375dp or above 150% text', () => {
    const row = (env: Parameters<typeof mount>[1]) => flat(render('delete moment', env).root.findAll((n) => n.props?.testID === 'erasure.actions' && typeof n.type === 'string')[0].props.style).flexDirection;
    expect(row({ widthDp: 390, fontScale: 1 })).toBe('row');
    expect(row({ widthDp: 360, fontScale: 1 })).toBe('column');
    expect(row({ widthDp: 390, fontScale: 2 })).toBe('column');
  });

  it('cancel and confirm call back; busy shows "מוחקים…" with no spinner and a scrim that does not close it', () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    const idle = render('delete moment', {}, { onCancel, onConfirm });
    act(() => buttons(idle.root)[0].props.onPress());
    act(() => buttons(idle.root)[1].props.onPress());
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);

    const busyCancel = jest.fn();
    const busy = render('delete moment', {}, { status: 'busy', onCancel: busyCancel });
    expect(textOf(busy.root)).toContain(ERASURE_COPY.busy);
    expect(busy.root.findAll((n) => String((n.type as { displayName?: string }).displayName) === 'ActivityIndicator')).toHaveLength(0);
    const scrim = busy.root.findAll((n) => n.props?.testID === 'erasure.scrim')[0];
    act(() => scrim.props.onPress?.());
    expect(busyCancel).not.toHaveBeenCalled();
    // The one that runs says so in its place at full strength; cancel is off (prototype :653). Nothing else differs.
    expect({ ...visualOf(busy.root, 'erasure.cancel'), opacity: 1 }).toEqual({ ...visualOf(busy.root, 'erasure.confirm'), opacity: 1 });
    expect(visualOf(busy.root, 'erasure.confirm').opacity).toBeUndefined();
  });

  it('failed keeps the row and offers "לנסות שוב" on the confirm button, still equal', () => {
    const { root } = render('delete account', {}, { status: 'failed', failedText: 'לא הצלחנו' });
    expect(textOf(root)).toContain(ERASURE_COPY.retry);
    expect(textOf(root)).toContain('לא הצלחנו');
    expect(textOf(root)).toContain(PEBBLE.components.erasureDialog.mustContainLine);
    expect(visualOf(root, 'erasure.cancel')).toEqual(visualOf(root, 'erasure.confirm'));
  });

  it('T-15 reduced motion: the dialog does not pop', () => {
    const timing = jest.spyOn(Animated, 'timing');
    render('delete moment', { reducedMotion: true });
    expect(timing).not.toHaveBeenCalled();
    timing.mockRestore();
  });

  it('T-16 the dialog pops in 300 ms', () => {
    const timing = jest.spyOn(Animated, 'timing');
    render('delete moment', { reducedMotion: false });
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: PEBBLE.motion.dialog.popMs }));
    timing.mockRestore();
  });
});

describe('A2 the dialog paints its own sheet fill, never the canvas glass', () => {
  it.each([['night', 0.94], ['day', 0.97]] as const)('%s: the panel background alpha is %s with blur on and off', (theme, alpha) => {
    for (const blur of [true, false]) {
      const { root } = render('delete moment', { theme, blur });
      expect(flat(byTestId(root, 'erasure.panel').props.style).backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].glass.fallbackSheetFill));
      expect(PEBBLE.themes[theme].glass.fallbackSheetFill.alpha).toBe(alpha);
    }
  });
  it.each(THEMES)('%s: both buttons carry the control border (ink 55% by day)', (theme) => {
    const { root } = render('delete moment', { theme });
    for (const id of ['erasure.cancel', 'erasure.confirm']) expect(visualOf(root, id).borderColor).toBe(rgbaString(PEBBLE.themes[theme].controlBorder));
  });
});

describe('B6 / B8 the dialog and the back button, and the navigation bar', () => {
  const capture = () => {
    const added: Array<() => boolean> = [];
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_n, fn) => { added.push(fn as () => boolean); return { remove: () => { added.splice(added.indexOf(fn as () => boolean), 1); } }; });
    return { added, spy };
  };
  it('back cancels the dialog', () => {
    const { added, spy } = capture();
    const onCancel = jest.fn();
    render('delete moment', {}, { onCancel });
    expect(added[0]()).toBe(true);
    expect(onCancel).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
  it('back is swallowed while the deletion is under way', () => {
    const { added, spy } = capture();
    const onCancel = jest.fn();
    render('delete moment', {}, { onCancel, status: 'busy' });
    expect(added[0]()).toBe(true);
    expect(onCancel).not.toHaveBeenCalled();
    spy.mockRestore();
  });
  it('and the app is told, each time, so it can say why (:986); idle, it is not', () => {
    const { added, spy } = capture();
    const [onCancel, onBusy] = [jest.fn(), jest.fn()];
    render('delete moment', {}, { onCancel, onBusy, status: 'busy' });
    added[0]();
    added[0]();
    expect([onBusy.mock.calls.length, onCancel.mock.calls.length]).toEqual([2, 0]);
    render('delete moment', {}, { onCancel, onBusy });
    added[added.length - 1]();
    expect([onBusy.mock.calls.length, onCancel.mock.calls.length]).toEqual([2, 1]);
    spy.mockRestore();
  });
  it('of two open layers the one that opened last answers, also after the first is drawn again', () => {
    const { added, spy } = capture();
    const heard: string[] = [];
    const Layer = ({ id }: { id: string }) => { useBackToClose(true, () => { heard.push(id); }); return null; };
    const m = mount(<><Layer key="under" id="under" />{null}</>);
    rerender(m, <><Layer key="under" id="under" /><Layer key="over" id="over" /></>);
    rerender(m, <><Layer key="under" id="under again" /><Layer key="over" id="over" /></>);
    expect(added).toHaveLength(2);
    added[1]();
    added[0]();
    expect(heard).toEqual(['over', 'under again']);
    spy.mockRestore();
  });
  it('the buttons keep clear of the navigation bar', () => {
    // the card is centred 30 above the middle and at most the window less 128 high (prototype :81), so its foot is never within
    // 94 of the bottom edge: a three-button bar (48) cannot reach it, and the card's own padding stays the prototype's 24
    const { root } = render('delete moment', { insets: { top: 0, bottom: 48, start: 0, end: 0 } });
    const window = Dimensions.get('window').height;
    expect(window - Number(flat(byTestId(root, 'erasure.panel').props.style).maxHeight)).toBe(128);
    expect(flat(byTestId(root, 'erasure.actionBar').props.style).paddingBottom).toBe(PEBBLE.spacing.dialog.padDp);
  });
});
