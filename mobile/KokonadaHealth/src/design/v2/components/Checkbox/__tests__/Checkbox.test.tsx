import React from 'react';
import { Dimensions, I18nManager, StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { Checkbox, type CheckboxProps } from '../Checkbox.tsx';

// Checkbox (F10, the legal group; P1 A.1 item 9, P11 S.1 item 4): a box and its label as one row, one target of at least
// target.min, the checkbox role with its checked state and the label as its name.
//   · Box: icon.m (24) with an input.field.keyline (1.5) keyline in input.keyline, radius.xs (6), input.fill. Checked: a
//     text.primary fill with the check glyph in text.onInk, faded over motion.press (100 ms), instant at the still tier.
//   · The box at the start, spacing 4 (12), the label at flex 1: it wraps beside the box at every scale, never under it.
//     The box is top-aligned to the label's first line, offset by (ui.body's line height × font scale − 24) ÷ 2.
//   · Controlled: never pre-ticked by itself; the page owns checked. busy ignores toggles (P11 busy). Ink only.
//   · The label is the caller's string, drawn verbatim (P1 A.5: it is in the consent hash).

// A stateful fake of the part of Reanimated the box uses, as the Well's and the reader's suites have it.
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
const T = DIRECTIONS.abyss;
const LABEL = 'I agree that Kokonada uses my answer for this check and keeps the result as described above.';

const props = (p: Partial<CheckboxProps> = {}): CheckboxProps => ({ checked: false, onChange: jest.fn(), label: LABEL, script: 'latin', tier: 'full', ...p });

function mount(initial: CheckboxProps, face: Face = 'dark') {
  const tree = (p: CheckboxProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <Checkbox {...p} />
    </DirectionProvider>
  );
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(tree(initial));
  });
  const id = initial.testID ?? 'checkbox';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  const call = (name: string) => act(() => pressable().props[name]());
  return { r, byId, all, call, update: (p: CheckboxProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

beforeEach(() => timings().splice(0));
afterEach(() => jest.restoreAllMocks());

describe('Checkbox: the row', () => {
  it('one target of at least target.min, the checkbox role with its state, the label as its name', () => {
    const view = mount(props());
    const root = view.byId('');
    expect(flat(root)).toMatchObject({ minHeight: BASE.target.min, alignSelf: 'stretch', justifyContent: 'center' });
    expect(flat(root).height).toBeUndefined();
    expect([root.props.accessibilityRole, root.props.accessibilityLabel, root.props.accessibilityState]).toEqual(['checkbox', LABEL, { checked: false }]);
    view.update(props({ checked: true }));
    expect(view.byId('').props.accessibilityState).toEqual({ checked: true });
    view.unmount();
  });

  it('the box at the start, then spacing 4 (12), then the label at flex 1, never capped, verbatim', () => {
    const view = mount(props({ script: 'hebrew' }));
    expect(flat(view.byId('.row'))).toMatchObject({ flexDirection: 'row', alignItems: 'flex-start' });
    expect((view.byId('.row').children as Node[]).map((n) => n.props.testID)).toEqual(['checkbox.boxLine', 'checkbox.label']);
    const label = view.byId('.label');
    const t = BASE.type.ui.body.hebrew;
    expect(label.props.children).toBe(LABEL);
    expect(flat(label)).toMatchObject({ flex: 1, marginStart: BASE.spacing['4'], ...fontFace(BASE.type.face.ui, t.weight), fontSize: t.size, lineHeight: t.lineHeight, color: T.color.dark.text.primary.hex, textAlign: 'left' });
    for (const prop of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier', 'ellipsizeMode']) expect([prop, label.props[prop]]).toEqual([prop, undefined]);
    view.unmount();
  });

  it('D352-1: the box is centred on the label’s first line by the platform’s own line (a ui.body strut beside it), never a margin from token × font scale, at 1.0 and 2.0', () => {
    const window = Dimensions.get('window');
    for (const [scale, script] of [[1, 'latin'], [2, 'latin'], [1, 'hebrew'], [2, 'hebrew']] as const) {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
      const view = mount(props({ script }));
      const line = view.byId('.boxLine');
      expect([scale, script, flat(line).flexDirection, flat(line).alignItems, flat(view.byId('.box')).marginTop]).toEqual([scale, script, 'row', 'center', undefined]);
      expect(line.findAll((n) => isHost(n) && /\.box$/.test(String(n.props.testID))).length).toBeGreaterThan(0);
      expect([flat(view.byId('.boxLine.strut')).lineHeight, view.byId('.boxLine.strut').props.children]).toEqual([BASE.type.ui.body[script].lineHeight, '\u200B']);
      view.unmount();
      jest.restoreAllMocks();
    }
  });
});

describe('Checkbox: the box', () => {
  it.each(['dark', 'light'] as const)('%s unticked: icon.m square, input.field.keyline in input.keyline, radius.xs, input.fill; the tick layer at 0', (face) => {
    const view = mount(props(), face);
    expect(flat(view.byId('.box'))).toMatchObject({
      width: BASE.icon.m,
      height: BASE.icon.m,
      borderWidth: T.input.field.keyline,
      borderColor: T.color[face].input.keyline.hex,
      borderRadius: T.radius.xs,
      backgroundColor: T.color[face].input.fill.hex,
    });
    expect(flat(view.byId('.tick')).opacity).toBe(0);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s ticked: a text.primary fill over the keyline and the check glyph in text.onInk, at 1', (face) => {
    const view = mount(props({ checked: true }), face);
    const out = T.input.field.keyline;
    expect(flat(view.byId('.tick'))).toMatchObject({ position: 'absolute', top: -out, bottom: -out, left: -out, right: -out, borderRadius: T.radius.xs, backgroundColor: T.color[face].text.primary.hex, opacity: 1 });
    expect(flat(view.byId('.tick.check'))).toMatchObject({ width: BASE.icon.s, height: BASE.icon.s });
    for (const part of view.r.root.findAll((n) => isHost(n) && /^checkbox\.tick\.check\.part\.\d+$/.test(String(n.props.testID)))) {
      expect(flat(part).backgroundColor).toBe(T.color[face].text.onInk.hex);
    }
    view.unmount();
  });

  it('the tick fades over motion.press at full and low, and is instant at the still tier; mounting ticked fades nothing', () => {
    const view = mount(props());
    view.update(props({ checked: true }));
    expect(timings().map((t) => [t.toValue, t.config.duration])).toEqual([[1, BASE.motion.press.duration]]);
    view.update(props({ checked: false, tier: 'still' }));
    expect(timings().map((t) => [t.toValue, t.config.duration])).toEqual([[1, BASE.motion.press.duration], [0, 0]]);
    view.unmount();
    timings().splice(0);
    const ticked = mount(props({ checked: true }));
    expect(timings()).toEqual([]);
    expect(flat(ticked.byId('.tick')).opacity).toBe(1);
    ticked.unmount();
  });
});

describe('Checkbox: behaviour', () => {
  it('a press asks the page for the other state, and changes nothing by itself (never pre-ticked)', () => {
    const onChange = jest.fn();
    const view = mount(props({ onChange }));
    view.call('onPress');
    expect(onChange.mock.calls).toEqual([[true]]);
    expect(view.byId('').props.accessibilityState).toEqual({ checked: false });
    view.update(props({ onChange, checked: true }));
    view.call('onPress');
    expect(onChange.mock.calls).toEqual([[true], [false]]);
    view.unmount();
  });

  it('busy ignores toggles and says so, with nothing disabled and nothing looking different (P11 busy, R9)', () => {
    const onChange = jest.fn();
    const view = mount(props({ onChange, busy: true }));
    view.call('onPress');
    expect(onChange).not.toHaveBeenCalled();
    expect(view.byId('').props.accessibilityState).toEqual({ checked: false, busy: true });
    expect(view.byId('').props.disabled).toBeUndefined();
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: keyboard or D-pad focus draws the ring around the whole row, blur removes it', (face) => {
    const view = mount(props(), face);
    view.call('onFocus');
    const out = BASE.focus.offset + BASE.focus.width;
    expect(flat(view.byId('.focusRing'))).toMatchObject({ borderWidth: BASE.focus.width, borderColor: T.color[face].focus.hex, top: -out, borderRadius: T.radius.xs + out });
    view.call('onBlur');
    expect(view.all('.focusRing')).toEqual([]);
    view.unmount();
  });

  it('mirrors with the page: the box at the start in both directions, no side named', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount(props({ script: 'hebrew', checked: true }));
      view.call('onFocus');
      expect((view.byId('.row').children as Node[])[0].props.testID).toBe('checkbox.boxLine');
      for (const n of view.r.root.findAll((x) => isHost(x) && !/\.check(\.|$)/.test(String(x.props.testID)))) {
        const s = flat(n);
        expect([n.props.testID, s.direction, s.marginLeft, s.marginRight, s.left === s.right]).toEqual([n.props.testID, undefined, undefined, undefined, true]);
      }
      view.unmount();
      jest.restoreAllMocks();
    }
  });
});

// Page lanes build a nextFocusForward chain (P1 A.1, P11 S.1): the ref reaches the focusable target itself, the pressable
// host view that carries the role and the name, so a page can read its native tag. Absent, nothing changes.
describe('Checkbox ref', () => {
  it('forwards a ref to the pressable target’s host node', () => {
    const ref = React.createRef<React.ComponentRef<typeof View>>();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <Checkbox checked={false} onChange={() => undefined} label="L" script="latin" tier="full" ref={ref} />
        </DirectionProvider>,
      );
    });
    // the jest preset's View is a class mock: the ref is that View, with the Pressable's props
    expect((ref.current as unknown as { props: { testID: string } } | null)?.props.testID).toBe('checkbox');
    act(() => r.unmount());
    expect(ref.current).toBeNull();
  });
});
