import React from 'react';
import { Animated, BackHandler, StyleSheet, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { Sheet, type SheetProps } from '../Sheet.tsx';

// Sheet (F10 group B; P10 §1 "The list", §3 Sheet, §4, §7 back; the designer's R9): a layer over the page.
//
//   · Abyss has no elevation: a color.scrim layer (at its own alpha) over the page, and a panel of surface1 with a hairline
//     in line.hairline along its top edge and sheet.radius on its top corners, at the bottom, in the content.maxWidth
//     column, clearing the bottom inset.
//   · Back closes it first (RA-153): while it is open it holds a hardwareBackPress handler that calls onClose and consumes
//     the press; the handler is gone the moment it closes. A tap on the scrim closes it too.
//   · It fades in and out over motion.respond, or motion.fadeReduced at the still tier, and unmounts when the fade-out ends.
//   · The panel is a modal region for TalkBack. No haptic (P10 §4).
//
// BackHandler is the stateful fake below: Android's semantics (the newest handler first, stopping at the first that
// returns true), with remove() really unsubscribing. The preset's iOS module ignores both.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

type Handler = () => boolean | null | undefined;
function installBackHandler() {
  const handlers: Handler[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    const h = handler as Handler;
    handlers.push(h);
    return { remove: () => { const i = handlers.lastIndexOf(h); if (i >= 0) handlers.splice(i, 1); } };
  });
  /** Presses back: true when a handler consumed it. */
  const pressBack = () => {
    for (let i = handlers.length - 1; i >= 0; i--) if (handlers[i]() === true) return true;
    return false;
  };
  return { pressBack, count: () => handlers.length };
}

// A native-driver timing never reports its end under jest (the native module is a mock), so the fade is this stateful fake:
// it lands on its value after its duration on the (fake) clock and then reports finished; stop() cancels it unfinished.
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

function mount(props: Omit<SheetProps, 'children'>, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (p: Omit<SheetProps, 'children'>) => (
    <DirectionProvider direction="abyss" face={face}>
      <Sheet {...p}>
        <Text testID="sheetContent">CONTENT</Text>
      </Sheet>
    </DirectionProvider>
  );
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const id = props.testID ?? 'sheet';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  return { r, byId, all, update: (p: Omit<SheetProps, 'children'>) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

const INSET = BASE.spacing['7'];

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Sheet', () => {
  it('closed: nothing drawn and no back handler held', () => {
    const back = installBackHandler();
    const view = mount({ visible: false, onClose: jest.fn(), tier: 'full' });
    expect(view.r.toJSON()).toBeNull();
    expect(back.count()).toBe(0);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s, open: the scrim at its alpha, and a surface1 panel with a hairline top and sheet.radius top corners', (face) => {
    installBackHandler();
    const view = mount({ visible: true, onClose: jest.fn(), tier: 'full', bottomInset: INSET }, face);
    expect(flat(view.byId('.scrim'))).toMatchObject({ backgroundColor: T.color[face].scrim.hex, opacity: T.color[face].scrim.alpha });
    expect(flat(view.byId('.panel'))).toMatchObject({
      backgroundColor: T.color[face].surface1.hex,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: T.color[face].line.hairline.hex,
      borderTopLeftRadius: T.sheet.radius,
      borderTopRightRadius: T.sheet.radius,
      maxWidth: BASE.content.maxWidth,
      paddingBottom: INSET + BASE.spacing['7'],
      paddingHorizontal: T.layout.gutter,
    });
    expect(view.byId('.panel').props.accessibilityViewIsModal).toBe(true);
    expect(view.r.root.findAll((n) => isHost(n) && n.props.testID === 'sheetContent')).toHaveLength(1);
    view.unmount();
  });

  it('back closes it first and is consumed; once closed the handler is gone, so back falls through to the page', () => {
    const back = installBackHandler();
    const onClose = jest.fn();
    const view = mount({ visible: true, onClose, tier: 'full' });
    expect(back.pressBack()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    view.update({ visible: false, onClose, tier: 'full' });
    expect(back.count()).toBe(0);
    expect(back.pressBack()).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('unmounting while open removes the handler too', () => {
    const back = installBackHandler();
    const view = mount({ visible: true, onClose: jest.fn(), tier: 'full' });
    expect(back.count()).toBe(1);
    view.unmount();
    expect(back.count()).toBe(0);
  });

  it('a tap on the scrim closes it; the scrim is not a TalkBack stop', () => {
    installBackHandler();
    const onClose = jest.fn();
    const view = mount({ visible: true, onClose, tier: 'full' });
    const scrim = view.r.root.find((n) => !isHost(n) && n.props.testID === 'sheet.scrimTouch' && typeof n.props.onPress === 'function');
    expect(scrim.props.accessible).toBe(false);
    act(() => scrim.props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it.each([
    ['full', BASE.motion.respond.duration],
    ['still', BASE.motion.fadeReduced.duration],
  ] as const)('at the %s tier it fades in, and out over %d ms, unmounting only when the fade-out ends', (tier, duration) => {
    installBackHandler();
    installTiming();
    const view = mount({ visible: false, onClose: jest.fn(), tier });
    view.update({ visible: true, onClose: jest.fn(), tier });
    act(() => jest.advanceTimersByTime(duration + 50));
    expect(flat(view.byId('')).opacity).toBe(1);
    view.update({ visible: false, onClose: jest.fn(), tier });
    act(() => jest.advanceTimersByTime(duration / 2));
    expect(view.all('')).toHaveLength(1);
    act(() => jest.advanceTimersByTime(duration));
    expect(view.r.toJSON()).toBeNull();
    view.unmount();
  });
});
