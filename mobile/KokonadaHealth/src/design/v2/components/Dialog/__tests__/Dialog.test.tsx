import React from 'react';
import { AccessibilityInfo, Animated, Dimensions, Modal, ScrollView, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { readerSpace } from '../../LegalReader/readerSpace.ts';
import { Dialog, DIALOG_GUARD_MS, type DialogProps } from '../Dialog.tsx';

// Dialog / Confirm (F10 group B; P5 §0.4, RA-99, RA-135, RA-150; CMP-078; P6 §5 and §7, P9 §5): a decision over the page.
//
//   · Its own window: a transparent React Native Modal (#329's Sheet), so TalkBack stays in it on Android.
//   · Scrim: color.scrim at its alpha. Surface: surface1, a 1 dp line.control keyline, dialog.radius, spacing.7 padding,
//     the column's width (≤ content.maxWidth) inside the gutter.
//   · Maximum height: the window minus the insets minus spacing.10 (48). The title (ui.title, a header) and the actions are
//     pinned; the body (ui.body, text.primary, paragraphGap between paragraphs) scrolls between them, with the scrollbar
//     always shown and a 1 dp line under the title while it is scrolled.
//   · Actions stacked, full width: the confirm (ink, at least cta.height) on top, spacing.3, the way out (text, at least
//     target.min). Back and a tap on the scrim are the way out; they never confirm (CMP-078).
//   · Open guard (RA-135): until the open fade ends plus DIALOG_GUARD_MS, both actions and the scrim ignore presses. One
//     decision per open: a confirm runs at most once.
//   · Tap-through guard: after the close fade the window stays up, inert, for DIALOG_GUARD_MS, so the screen beneath takes
//     no tap; then it closes and onClosed fires once (the page returns focus to its opener there).
//   · Focus goes to the title when Android has shown the window (the Modal's onShow), and again on a reopen mid-fade.
//   · Busy: the content is the caller's ProgressText line; no buttons, and back and the scrim are ignored.
//   · Back is only asked of a visible Dialog (#329's RA-14). Every word is the caller's.

// ProgressText (the busy line) fades through reanimated; the shared setup's mock has no Easing, so this file carries
// ProgressText's own stateful fake (as its test and ConnectionBanner's): a shared value that holds what is written to it.
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const RNView = require('react-native').View;
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useSharedValue: (initial: number) => {
      const ref = useRef(null as null | { value: number });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useAnimatedStyle: (updater: () => Record<string, unknown>) => {
      const live = {};
      for (const key of Object.keys(updater())) Object.defineProperty(live, key, { enumerable: true, get: () => updater()[key] });
      return live;
    },
    withTiming: (toValue: number) => toValue,
    Easing: { bezier: () => (t: number) => t },
  };
});

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const FADE = BASE.motion.respond.duration;

// A native-driver timing never reports its end under jest, so the fade is this stateful fake (as the Sheet's test): it
// lands on its value after its duration on the fake clock and reports finished; stop() cancels it unfinished.
function installTiming() {
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => {
    let handle: ReturnType<typeof setTimeout> | null = null;
    let done: ((result: { finished: boolean }) => void) | undefined;
    const anim = {
      start: (cb?: (result: { finished: boolean }) => void) => {
        done = cb;
        handle = setTimeout(() => {
          handle = null;
          (value as Animated.Value).setValue(config.toValue as number);
          done?.({ finished: true });
        }, config.duration);
      },
      stop: () => {
        if (handle !== null) {
          clearTimeout(handle);
          handle = null;
          done?.({ finished: false });
        }
      },
      reset: () => undefined,
    };
    return anim as unknown as Animated.CompositeAnimation;
  });
}

const PROPS = (over: Partial<DialogProps> = {}): DialogProps => ({
  visible: true,
  title: 'D-TITLE',
  body: ['D-LEAD', 'D-BODY'],
  confirm: { label: 'D-CONFIRM', onPress: () => undefined },
  dismiss: { label: 'D-CANCEL', onPress: () => undefined },
  script: 'latin',
  tier: 'full',
  ...over,
});

function mount(props: DialogProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (p: DialogProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <Dialog {...p} />
    </DirectionProvider>
  );
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const id = props.testID ?? 'dialog';
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const press = (sub: string) =>
    act(() => {
      r.root.find((n) => !isHost(n) && n.props.testID === `${id}${sub}` && (n.props.accessibilityRole === 'button' || n.props.accessible === false) && typeof n.props.onPress === 'function').props.onPress();
    });
  const modal = () => r.root.findByType(Modal);
  const show = () => act(() => modal().props.onShow?.());
  const back = () => act(() => modal().props.onRequestClose?.());
  const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));
  return { r, all, byId, press, modal, show, back, tick, update: (p: DialogProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

/** Opened, shown, and past the open guard. */
function ready(view: ReturnType<typeof mount>) {
  view.show();
  view.tick(FADE + DIALOG_GUARD_MS + 1);
}

beforeEach(() => {
  jest.useFakeTimers();
  installTiming();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Dialog', () => {
  it('closed: nothing drawn, no Modal', () => {
    const view = mount(PROPS({ visible: false }));
    expect(view.r.toJSON()).toBeNull();
    view.unmount();
  });

  it('the guard constant is the close guard’s 300 ms (P5 §0.4)', () => {
    expect(DIALOG_GUARD_MS).toBe(300);
  });

  it.each(['dark', 'light'] as const)('%s: the scrim at its alpha; a surface1 panel with a 1 dp line.control keyline at dialog.radius, spacing.7 padding, in the column', (face) => {
    const view = mount(PROPS({ topInset: BASE.spacing['3'], bottomInset: BASE.spacing['5'] }), face);
    expect(flat(view.byId('.scrim'))).toMatchObject({ backgroundColor: T.color[face].scrim.hex, opacity: T.color[face].scrim.alpha });
    expect(flat(view.byId('.panel'))).toMatchObject({
      backgroundColor: T.color[face].surface1.hex,
      borderWidth: BASE.topBar.hairline,
      borderColor: T.color[face].line.control.hex,
      borderRadius: T.dialog.radius,
      padding: BASE.spacing['7'],
      maxWidth: BASE.content.maxWidth,
      width: '100%',
      maxHeight: Dimensions.get('window').height - BASE.spacing['3'] - BASE.spacing['5'] - BASE.spacing['10'],
    });
    expect(flat(view.byId(''))).toMatchObject({ paddingTop: BASE.spacing['3'], paddingBottom: BASE.spacing['5'], paddingHorizontal: T.layout.gutter });
    expect(T.dialog.radius).toBe(T.radius.l);
    view.unmount();
  });

  it('its own window: a transparent Modal under the system bars, with no animation of its own', () => {
    const view = mount(PROPS());
    expect(view.modal().props).toMatchObject({ visible: true, transparent: true, animationType: 'none', statusBarTranslucent: true, navigationBarTranslucent: true });
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the title is a ui.title header; the body’s paragraphs are ui.body, text.primary, paragraphGap apart', (face) => {
    const view = mount(PROPS(), face);
    const title = view.byId('.title');
    expect([title.props.children, title.props.accessibilityRole]).toEqual(['D-TITLE', 'header']);
    expect(flat(title)).toMatchObject({ fontSize: BASE.type.ui.title.latin.size, color: T.color[face].text.primary.hex });
    const paragraphs = view.all('.body.paragraph');
    expect(paragraphs.map((p) => p.props.children)).toEqual(['D-LEAD', 'D-BODY']);
    expect(paragraphs.map((p) => flat(p).marginTop ?? 0)).toEqual([0, readerSpace({ base: BASE, direction: T }).paragraphGap]);
    expect(flat(paragraphs[0])).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: T.color[face].text.primary.hex });
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the actions are stacked and full width: the ink confirm (cta.height) on top, spacing.3, the text way out (target.min)', (face) => {
    const view = mount(PROPS(), face);
    const actions = view.byId('.actions');
    expect(flat(actions)).toMatchObject({ flexDirection: 'column', gap: BASE.spacing['3'] });
    const confirm = flat(view.byId('.confirm'));
    expect(confirm).toMatchObject({ minHeight: BASE.cta.height, borderRadius: BASE.cta.radius, backgroundColor: T.color[face].text.primary.hex, alignSelf: 'stretch' });
    expect(flat(view.byId('.confirm.label'))).toMatchObject({ color: T.color[face].text.onInk.hex, fontSize: BASE.type.ui.cta.latin.size });
    const dismiss = flat(view.byId('.dismiss'));
    expect(dismiss).toMatchObject({ minHeight: BASE.target.min, alignSelf: 'stretch' });
    expect(dismiss.backgroundColor).toBeUndefined();
    expect(dismiss.borderWidth).toBeUndefined();
    expect(flat(view.byId('.dismiss.label'))).toMatchObject({ color: T.color[face].text.primary.hex, fontSize: BASE.type.ui.body.latin.size });
    expect([view.byId('.confirm.label').props.children, view.byId('.dismiss.label').props.children]).toEqual(['D-CONFIRM', 'D-CANCEL']);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: a destructive confirm carries the erase glyph in its ink label colour, never red (P5 §0.4, R4); hidden from TalkBack', (face) => {
    const view = mount(PROPS({ destructive: true }), face);
    const glyphs = view.r.root.findAll((n) => !isHost(n) && n.props.name === 'erase');
    expect(glyphs.map((g) => [g.props.size, g.props.tone])).toEqual([['s', 'onInk']]);
    const box = view.byId('.confirm.glyph');
    expect([box.props.importantForAccessibility, box.props.accessibilityElementsHidden]).toEqual(['no-hide-descendants', true]);
    expect(flat(view.byId('.confirm.content'))).toMatchObject({ flexDirection: 'row', alignItems: 'center', gap: BASE.spacing['3'] });
    expect(flat(view.byId('.confirm')).backgroundColor).toBe(T.color[face].text.primary.hex);
    expect(view.r.root.findAll((n) => !isHost(n) && n.props.name === 'erase' && n.props.testID?.startsWith('dialog.dismiss'))).toEqual([]);
    view.unmount();
  });

  it('a confirm that is not destructive carries no glyph', () => {
    const view = mount(PROPS());
    expect(view.all('.confirm.glyph')).toEqual([]);
    expect(view.r.root.findAll((n) => !isHost(n) && typeof n.props.name === 'string' && n.props.size !== undefined)).toEqual([]);
    view.unmount();
  });

  it('TalkBack order: the title, the body, the confirm, then the way out', () => {
    const view = mount(PROPS());
    const order = view.r.root
      .findAll((n) => isHost(n) && /^dialog\.(title|body\.paragraph|confirm|dismiss)$/.test(String(n.props.testID)))
      .map((n) => n.props.testID);
    expect(order).toEqual(['dialog.title', 'dialog.body.paragraph', 'dialog.body.paragraph', 'dialog.confirm', 'dialog.dismiss']);
    view.unmount();
  });

  it('the body scrolls between the pinned title and actions, its scrollbar always shown; the line under the title shows once it has scrolled', () => {
    const view = mount(PROPS());
    const scroll = view.r.root.findByType(ScrollView);
    expect(scroll.props.persistentScrollbar).toBe(true);
    expect(flat(view.byId('.titleLine'))).toMatchObject({ height: BASE.topBar.hairline, backgroundColor: 'transparent' });
    act(() => scroll.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 12 } } }));
    expect(flat(view.byId('.titleLine')).backgroundColor).toBe(T.color.dark.line.control.hex);
    act(() => scroll.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 0 } } }));
    expect(flat(view.byId('.titleLine')).backgroundColor).toBe('transparent');
    // The ScrollView sits between the title and the actions in the panel, and takes the panel's shrink.
    const panel = view.byId('.panel');
    const kids = panel.children as Node[];
    expect(kids.map((k) => k.props.testID)).toEqual(['dialog.title', 'dialog.titleLine', 'dialog.body', 'dialog.actions']);
    expect(flat(scroll)).toMatchObject({ flexGrow: 0, flexShrink: 1 });
    view.unmount();
  });

  it('open guard (RA-135): no action runs until the open fade ends plus DIALOG_GUARD_MS; then the confirm runs once per open', () => {
    const confirm = jest.fn();
    const dismiss = jest.fn();
    const view = mount(PROPS({ confirm: { label: 'C', onPress: confirm }, dismiss: { label: 'X', onPress: dismiss } }));
    view.show();
    view.press('.confirm'); // the press that opened it, landing again
    view.tick(FADE);
    view.press('.confirm');
    view.press('.dismiss');
    view.tick(DIALOG_GUARD_MS - 2);
    view.press('.confirm');
    expect([confirm.mock.calls.length, dismiss.mock.calls.length]).toEqual([0, 0]);
    view.tick(3);
    view.press('.confirm');
    view.press('.confirm');
    view.press('.dismiss');
    view.back();
    expect([confirm.mock.calls.length, dismiss.mock.calls.length]).toEqual([1, 0]);
    view.unmount();
  });

  it('the scrim is the way out, once, and not during the open guard; it is never a TalkBack stop', () => {
    const dismiss = jest.fn();
    const view = mount(PROPS({ dismiss: { label: 'X', onPress: dismiss } }));
    view.show();
    view.press('.scrimTouch');
    expect(dismiss).not.toHaveBeenCalled();
    view.tick(FADE + DIALOG_GUARD_MS + 1);
    view.press('.scrimTouch');
    view.press('.scrimTouch');
    expect(dismiss).toHaveBeenCalledTimes(1);
    const scrim = view.r.root.find((n) => !isHost(n) && n.props.testID === 'dialog.scrimTouch' && typeof n.props.onPress === 'function');
    expect([scrim.props.accessible, scrim.props.importantForAccessibility]).toEqual([false, 'no']);
    view.unmount();
  });

  it('back is the way out while it is visible, never a confirm; once it is closing, back asks nothing (#329 RA-14)', () => {
    const confirm = jest.fn();
    const dismiss = jest.fn();
    const props = (visible: boolean) => PROPS({ visible, confirm: { label: 'C', onPress: confirm }, dismiss: { label: 'X', onPress: dismiss } });
    const view = mount(props(true));
    ready(view);
    view.back();
    view.back();
    expect([confirm.mock.calls.length, dismiss.mock.calls.length]).toEqual([0, 1]);
    view.update(props(false));
    view.back();
    expect(dismiss).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('closed by the page with no decision taken: back during the fade-out asks nothing', () => {
    const dismiss = jest.fn();
    const props = (visible: boolean) => PROPS({ visible, dismiss: { label: 'X', onPress: dismiss } });
    const view = mount(props(true));
    ready(view);
    view.update(props(false));
    view.back();
    view.tick(FADE / 2);
    view.back();
    expect(dismiss).not.toHaveBeenCalled();
    view.unmount();
  });

  it('RA-13: a busy line cleared during the open fade never arms the actions before the fade plus its guard', () => {
    const confirm = jest.fn();
    const props = (busy?: string) => PROPS({ busy, confirm: { label: 'C', onPress: confirm } });
    const view = mount(props('D-WORKING'));
    view.show();
    view.tick(FADE / 4);
    view.update(props());
    view.tick(DIALOG_GUARD_MS + 1); // past the busy re-arm, still inside FADE + DIALOG_GUARD_MS
    view.press('.confirm');
    expect(confirm).not.toHaveBeenCalled();
    view.tick(FADE);
    view.press('.confirm');
    expect(confirm).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('RA-11: a busy line cleared just before a close never shortens the next open’s guard', () => {
    const confirm = jest.fn();
    const props = (visible: boolean, busy?: string) => PROPS({ visible, busy, confirm: { label: 'C', onPress: confirm } });
    const view = mount(props(true));
    ready(view);
    view.press('.confirm');
    view.update(props(true, 'D-WORKING'));
    view.update(props(true));
    view.update(props(false));
    view.tick(FADE + DIALOG_GUARD_MS + 1);
    view.update(props(true));
    view.tick(DIALOG_GUARD_MS + 1); // past a stale re-arm, still inside the open fade plus its guard
    view.press('.confirm');
    expect(confirm).toHaveBeenCalledTimes(1);
    view.tick(FADE);
    view.press('.confirm');
    expect(confirm).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it('each open is a new decision: confirm, close, reopen, and the confirm runs again after its own guard', () => {
    const confirm = jest.fn();
    const props = (visible: boolean) => PROPS({ visible, confirm: { label: 'C', onPress: confirm } });
    const view = mount(props(true));
    ready(view);
    view.press('.confirm');
    view.update(props(false));
    view.tick(FADE + DIALOG_GUARD_MS + 1);
    expect(view.r.toJSON()).toBeNull();
    view.update(props(true));
    view.press('.confirm');
    expect(confirm).toHaveBeenCalledTimes(1);
    ready(view);
    view.press('.confirm');
    expect(confirm).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it('busy: the caller’s ProgressText line in place of the content; no buttons, and back and the scrim are ignored', () => {
    const dismiss = jest.fn();
    const view = mount(PROPS({ busy: 'D-WORKING', dismiss: { label: 'X', onPress: dismiss } }));
    ready(view);
    expect(view.all('.confirm')).toEqual([]);
    expect(view.all('.dismiss')).toEqual([]);
    expect(view.all('.busy').length).toBe(1);
    expect(view.r.root.findAll((n) => isHost(n) && n.props.children === 'D-WORKING').length).toBe(1);
    view.back();
    view.press('.scrimTouch');
    expect(dismiss).not.toHaveBeenCalled();
    view.unmount();
  });

  it('focus waits for the window: none before the Modal’s onShow, then the title once', () => {
    const send = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;
    send.mockClear();
    const view = mount(PROPS());
    expect(send).not.toHaveBeenCalled();
    view.show();
    expect(send.mock.calls.map((c) => c[1])).toEqual(['focus']);
    const title = view.byId('.title');
    expect(send.mock.calls[0][0]).toBe(title.instance ?? send.mock.calls[0][0]);
    view.tick(FADE + DIALOG_GUARD_MS);
    expect(send).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('a reopen while the window is still up (mid-fade) sends focus to the title again', () => {
    const send = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;
    const props = (visible: boolean) => PROPS({ visible });
    const view = mount(props(true));
    view.show();
    view.update(props(false));
    view.tick(FADE / 2);
    send.mockClear();
    view.update(props(true));
    expect(send.mock.calls.map((c) => c[1])).toEqual(['focus']);
    view.unmount();
  });

  it('closing: inert at once; after the fade the window stays DIALOG_GUARD_MS (tap-through guard), then closes, and onClosed fires once', () => {
    const onClosed = jest.fn();
    const confirm = jest.fn();
    const props = (visible: boolean) => PROPS({ visible, onClosed, confirm: { label: 'C', onPress: confirm } });
    const view = mount(props(true));
    ready(view);
    view.update(props(false));
    const layer = view.byId('');
    expect([layer.props.pointerEvents, layer.props.importantForAccessibility]).toEqual(['none', 'no-hide-descendants']);
    view.press('.confirm');
    expect(confirm).not.toHaveBeenCalled();
    view.tick(FADE + 1);
    expect(view.r.root.findAllByType(Modal)).toHaveLength(1);
    expect(onClosed).not.toHaveBeenCalled();
    view.tick(DIALOG_GUARD_MS);
    expect(view.r.root.findAllByType(Modal)).toEqual([]);
    expect(onClosed).toHaveBeenCalledTimes(1);
    view.tick(5000);
    expect(onClosed).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('a close interrupted by a reopen never fires onClosed and keeps the window', () => {
    const onClosed = jest.fn();
    const props = (visible: boolean) => PROPS({ visible, onClosed });
    const view = mount(props(true));
    ready(view);
    view.update(props(false));
    view.tick(FADE + DIALOG_GUARD_MS / 2);
    view.update(props(true));
    view.tick(5000);
    expect(onClosed).not.toHaveBeenCalled();
    expect(view.r.root.findAllByType(Modal)).toHaveLength(1);
    view.unmount();
  });

  it.each([
    ['full', BASE.motion.respond.duration],
    ['still', BASE.motion.fadeReduced.duration],
  ] as const)('at the %s tier it fades over %d ms, with no scale', (tier, duration) => {
    const view = mount(PROPS({ tier }));
    view.show();
    view.tick(duration + 1);
    expect(flat(view.byId('')).opacity).toBe(1);
    expect(flat(view.byId('')).transform).toBeUndefined();
    expect(flat(view.byId('.panel')).transform).toBeUndefined();
    view.unmount();
  });

  // D352-2 (the designer's G8 round 1 on #352 at 74d42ec): the always-on scrollbar draws on the body's end edge, so the
  // body's content keeps an 8 dp gutter on that side (paddingEnd mirrors with the page, as the bar does).
  it('D352-2: the body keeps a spacing.3 gutter at its end edge for the always-on scrollbar', () => {
    const view = mount(PROPS());
    const scroll = view.r.root.findByType(ScrollView);
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({ paddingEnd: BASE.spacing['3'] });
    view.unmount();
  });

  // D352-3: busy swaps the content "in place" (P5 §0.4): the panel keeps the height it had before it went busy, so the
  // centred panel neither shrinks nor moves its title.
  describe('D352-3: a busy Dialog holds the height it had while not busy', () => {
    const layOutPanel = (view: ReturnType<typeof mount>, height: number) =>
      act(() => view.byId('.panel').props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 312, height } } }));

    it('opened not busy then switched to busy: the panel keeps its last height as minHeight', () => {
      const view = mount(PROPS());
      layOutPanel(view, 420);
      expect(flat(view.byId('.panel')).minHeight).toBeUndefined();
      view.update(PROPS({ busy: 'D-WORKING' }));
      expect(flat(view.byId('.panel')).minHeight).toBe(420);
      // A layout while busy (the shorter busy content) never replaces the held height.
      layOutPanel(view, 420);
      expect(flat(view.byId('.panel')).minHeight).toBe(420);
      view.unmount();
    });

    it('busy ends: the hold is released, and the next busy holds the newest not-busy height', () => {
      const view = mount(PROPS());
      layOutPanel(view, 420);
      view.update(PROPS({ busy: 'D-WORKING' }));
      view.update(PROPS());
      expect(flat(view.byId('.panel')).minHeight).toBeUndefined();
      layOutPanel(view, 380);
      view.update(PROPS({ busy: 'D-WORKING' }));
      expect(flat(view.byId('.panel')).minHeight).toBe(380);
      view.unmount();
    });

    it('opened busy, with no height laid out yet: nothing is held', () => {
      const view = mount(PROPS({ busy: 'D-WORKING' }));
      layOutPanel(view, 160);
      expect(flat(view.byId('.panel')).minHeight).toBeUndefined();
      view.unmount();
    });
  });
});
