import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { Toggle, toggleTravel, type ToggleProps } from '../Toggle.tsx';

// Toggle (F10; P2 spec §2 Options item 4: the Live row): a labelled switch, one row and one target.
//   · The row: at least row.min (56); the label in ui.body, text.primary, and under it the caller's explanation in the meta
//     role (ui.caption until ui.meta exists), text.secondary, at flex 1; the switch at the end, spacing 4 (12) after.
//   · The switch: toggle.width × toggle.height (52 × 32), a pill. Off: no fill, a button.keyline keyline in line.control,
//     the toggle.thumb (24) thumb in line.control at the start. On: a text.primary fill, the thumb in text.onInk at the
//     end. Ink only, never tinted. The thumb travels over motion.press, instantly at the still tier, toward the end of the
//     page's direction (mirrored in RTL).
//   · The switch role with its checked state, named by the label. Controlled: a press asks the page for the other state.
//     busy ignores presses and tells TalkBack, with nothing looking different. No haptic (P2 §5: none for a toggle).

jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const RNView = require('react-native').View;
  const timings: Array<{ toValue: number; config: { duration: number } }> = [];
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
    withTiming: (toValue: number, config: { duration: number }) => {
      timings.push({ toValue, config });
      return toValue;
    },
    Easing: { bezier: () => (t: number) => t },
    __timings: timings,
  };
});
const timings = (): Array<{ toValue: number; config: { duration: number } }> => jest.requireMock('react-native-reanimated').__timings;

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const C = DIRECTIONS.abyss.color.dark;

function mount(props: Partial<ToggleProps>) {
  const all: ToggleProps = { value: false, onChange: jest.fn(), label: 'Follow your heart rate', description: 'Explains Live.', script: 'latin', tier: 'full', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (p: ToggleProps) => (
    <DirectionProvider direction="abyss" face="dark">
      <Toggle {...p} />
    </DirectionProvider>
  );
  act(() => {
    r = ReactTestRenderer.create(tree(all));
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `toggle${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === 'toggle' && typeof n.props.onPress === 'function');
  return { r, all, byId, pressable, update: (p: Partial<ToggleProps>) => act(() => r.update(tree({ ...all, ...p }))), unmount: () => act(() => r.unmount()) };
}

afterEach(() => {
  jest.restoreAllMocks();
  timings().splice(0);
});

describe('Toggle', () => {
  it('the row: at least 56; the label in ui.body primary over the explanation in the meta role, secondary; the switch 12 after', () => {
    const view = mount({});
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.row.min });
    expect(flat(view.byId('.label'))).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: C.text.primary.hex });
    expect(flat(view.byId('.description'))).toMatchObject({ fontSize: BASE.type.ui.caption.latin.size, color: C.text.secondary.hex });
    expect(flat(view.byId('.text'))).toMatchObject({ flex: 1 });
    expect(flat(view.byId('.track'))).toMatchObject({ marginStart: BASE.spacing['4'] });
    view.unmount();
  });

  it('off: a 52 × 32 pill with no fill and a line.control keyline; the 24 thumb in line.control at the start', () => {
    const view = mount({ value: false });
    expect(flat(view.byId('.track'))).toMatchObject({ width: BASE.toggle.width, height: BASE.toggle.height, borderRadius: BASE.toggle.height / 2, borderWidth: DIRECTIONS.abyss.button.keyline, borderColor: C.line.control.hex, backgroundColor: 'transparent' });
    expect(flat(view.byId('.thumb'))).toMatchObject({ width: BASE.toggle.thumb, height: BASE.toggle.thumb, backgroundColor: C.line.control.hex, transform: [{ translateX: 0 }] });
    view.unmount();
  });

  it('on: a text.primary fill and keyline, the thumb in text.onInk at the end', () => {
    const view = mount({ value: true });
    expect(flat(view.byId('.track'))).toMatchObject({ backgroundColor: C.text.primary.hex, borderColor: C.text.primary.hex });
    expect(flat(view.byId('.thumb'))).toMatchObject({ backgroundColor: C.text.onInk.hex, transform: [{ translateX: toggleTravel(BASE.toggle, DIRECTIONS.abyss.button.keyline, false) }] });
    view.unmount();
  });

  it('the travel: track less thumb less both insets, toward the end of the page (negative in RTL)', () => {
    const inset = (BASE.toggle.height - 2 * DIRECTIONS.abyss.button.keyline - BASE.toggle.thumb) / 2;
    const travel = BASE.toggle.width - 2 * DIRECTIONS.abyss.button.keyline - BASE.toggle.thumb - 2 * inset;
    expect([toggleTravel(BASE.toggle, DIRECTIONS.abyss.button.keyline, false), toggleTravel(BASE.toggle, DIRECTIONS.abyss.button.keyline, true)]).toEqual([travel, -travel]);
    jest.replaceProperty(I18nManager, 'isRTL', true);
    const view = mount({ value: true });
    expect(flat(view.byId('.thumb')).transform).toEqual([{ translateX: -travel }]);
    view.unmount();
  });

  it('a change travels over motion.press, and at the still tier at once', () => {
    const view = mount({ value: false });
    view.update({ value: true });
    expect(timings().at(-1)?.config.duration).toBe(BASE.motion.press.duration);
    view.update({ value: false, tier: 'still' });
    expect(timings().at(-1)?.config.duration).toBe(0);
    view.unmount();
  });

  it('the switch role with its checked state, named by the label; a press asks for the other state; busy ignores it and says so', () => {
    const view = mount({ value: false });
    const p = view.pressable();
    expect([p.props.accessibilityRole, p.props.accessibilityLabel, p.props.accessibilityState]).toEqual(['switch', 'Follow your heart rate', { checked: false }]);
    act(() => p.props.onPress());
    expect(view.all.onChange).toHaveBeenCalledWith(true);
    view.unmount();
    const busy = mount({ value: true, busy: true });
    act(() => busy.pressable().props.onPress());
    expect(busy.all.onChange).not.toHaveBeenCalled();
    expect(busy.pressable().props.accessibilityState).toEqual({ checked: true, busy: true });
    busy.unmount();
  });

  it('keyboard or D-pad focus draws the focus ring around the row', () => {
    const view = mount({});
    act(() => view.pressable().props.onFocus());
    expect(view.byId('.focusRing')).toBeTruthy();
    view.unmount();
  });
});
