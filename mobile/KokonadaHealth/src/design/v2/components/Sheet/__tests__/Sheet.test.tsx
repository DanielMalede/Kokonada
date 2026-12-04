import React from 'react';
import { Animated, Modal, StyleSheet, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { Sheet, type SheetProps } from '../Sheet.tsx';

// Sheet (F10 group B; P10 §1 "The list", §3 Sheet, §4, §7 back; the designer's R9): a layer over the page.
//
//   · Abyss has no elevation: a color.scrim layer (at its own alpha) over the page, and a panel of surface1 with a hairline
//     in line.hairline along its top edge and sheet.radius on its top corners, at the bottom, in the content.maxWidth
//     column, clearing the bottom inset.
//   · Its own window: a transparent Modal under the system bars (RA-3), so TalkBack stays in it on Android.
//   · Back closes it first (RA-153): the Modal's back request calls onClose. A tap on the scrim closes it too.
//   · It fades in and out over motion.respond, or motion.fadeReduced at the still tier, and unmounts when the fade-out ends.
//   · No haptic (P10 §4). The page's own BackHandler listeners never see a back press while the Modal is up; the Modal
//     takes it.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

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
  it('closed: nothing drawn, no Modal', () => {
    const view = mount({ visible: false, onClose: jest.fn(), tier: 'full' });
    expect(view.r.toJSON()).toBeNull();
    expect(view.r.root.findAllByType(Modal)).toEqual([]);
    view.unmount();
  });

  it('the hairline is the Sheet’s own token, sheet.hairline (ruling 3, UI-434): it follows that token and never another component’s (R1)', () => {
    jest.replaceProperty(T.sheet, 'hairline', 2);
    const view = mount({ visible: true, onClose: jest.fn(), tier: 'full' });
    expect([flat(view.byId('.panel')).borderWidth, BASE.topBar.hairline]).toEqual([2, 1]);
    view.unmount();
  });

  // UI-new6 (the designer's G8 round 1 of #345, UI-482): the hairline runs along the top and round both top corners, never
  // stopping where the radius begins (on the light face the corners vanished into the ground); none at the bottom.
  it.each(['dark', 'light'] as const)('%s, open: the scrim at its alpha, and a surface1 panel whose hairline follows the top and both top corners (UI-new6)', (face) => {
    const view = mount({ visible: true, onClose: jest.fn(), tier: 'full', bottomInset: INSET }, face);
    expect(flat(view.byId('.scrim'))).toMatchObject({ backgroundColor: T.color[face].scrim.hex, opacity: T.color[face].scrim.alpha });
    expect(flat(view.byId('.panel'))).toMatchObject({
      backgroundColor: T.color[face].surface1.hex,
      borderWidth: T.sheet.hairline,
      borderBottomWidth: BASE.spacing['0'],
      borderColor: T.color[face].line.hairline.hex,
      borderTopLeftRadius: T.sheet.radius,
      borderTopRightRadius: T.sheet.radius,
      maxWidth: BASE.content.maxWidth,
      paddingBottom: INSET + BASE.spacing['7'],
      paddingHorizontal: T.layout.gutter,
    });
    expect(T.sheet.hairline).toBe(1); // RA-7: the token, never StyleSheet.hairlineWidth (about 0.33 dp)
    expect(view.r.root.findByType(Modal).findAll((n) => isHost(n) && n.props.testID === 'sheet.panel')).toHaveLength(1);
    expect(view.r.root.findAll((n) => isHost(n) && n.props.testID === 'sheetContent')).toHaveLength(1);
    view.unmount();
  });

  it('back closes it first: the Modal’s back request calls onClose once; once closed the Modal is gone with the fade', () => {
    installTiming();
    const onClose = jest.fn();
    const view = mount({ visible: true, onClose, tier: 'full' });
    act(() => view.r.root.findByType(Modal).props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
    view.update({ visible: false, onClose, tier: 'full' });
    act(() => jest.advanceTimersByTime(BASE.motion.respond.duration + 1));
    expect(view.r.root.findAllByType(Modal)).toEqual([]);
    view.unmount();
  });

  it('a tap on the scrim closes it; the scrim is not a TalkBack stop', () => {
    const onClose = jest.fn();
    const view = mount({ visible: true, onClose, tier: 'full' });
    const scrim = view.r.root.find((n) => !isHost(n) && n.props.testID === 'sheet.scrimTouch' && typeof n.props.onPress === 'function');
    expect(scrim.props.accessible).toBe(false);
    // UI-525 (the designer's ruling, G8 round 1 of #345): out of the keyboard's order too; Close and Back are the way out.
    expect(scrim.props.focusable).toBe(false);
    act(() => scrim.props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it.each([
    ['full', BASE.motion.respond.duration],
    ['still', BASE.motion.fadeReduced.duration],
  ] as const)('at the %s tier it fades in, and out over %d ms, unmounting only when the fade-out ends', (tier, duration) => {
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
