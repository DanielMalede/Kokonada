import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { NavItem, type NavItemProps } from '../NavItem.tsx';

// NavItem (F10 group A; P1 §2 Nav, §4, §6): one tab of the bare nav.
//
//   · A column a third of the bar wide and at least nav.height (64) tall: a 24 icon (nav.iconSize), a 4 gap, the label in
//     ui.nav, then a dot zone of 8.
//   · Active: the label at the nav role's active weight (600) in nav.activeLabel, the icon in nav.activeLabel, and a
//     nav.active.dot.size (4) dot in nav.activeFill, nav.active.dot.offset below the label. Inactive: weight 500 in
//     nav.inactive, and no dot. The weight and the dot carry the state, never the ink alone (R8).
//   · The tab role with a selected state, named by its label. The dot fades in over motion.respond; at the still tier it
//     is there at once. No haptic (haptics.nav is empty in Abyss).

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: NavItemProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (p: NavItemProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <NavItem {...p} />
    </DirectionProvider>
  );
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const id = props.testID ?? 'navItem';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  const call = (name: string) => act(() => pressable().props[name]());
  return { r, byId, all, call, update: (p: NavItemProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

const ITEM: NavItemProps = { icon: 'session', label: 'Session', selected: false, onPress: () => undefined, script: 'latin', tier: 'full' };

afterEach(() => jest.restoreAllMocks());

describe('NavItem', () => {
  it('a third of the bar (flex 1), at least nav.height tall: the 24 icon, 4, the ui.nav label, then an 8 dot zone', () => {
    const view = mount(ITEM);
    expect(flat(view.byId(''))).toMatchObject({ flex: 1, minHeight: BASE.nav.height, alignItems: 'center', justifyContent: 'center' });
    expect(flat(view.byId('.icon'))).toMatchObject({ width: BASE.nav.iconSize, height: BASE.nav.iconSize });
    expect(flat(view.byId('.label'))).toMatchObject({ marginTop: BASE.spacing['2'], fontSize: BASE.type.ui.nav.latin.size, lineHeight: BASE.type.ui.nav.latin.lineHeight });
    expect(flat(view.byId('.dotZone')).height).toBe(BASE.spacing['3']);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s, inactive: weight 500 in nav.inactive, the icon in nav.inactive, no dot', (face) => {
    const view = mount(ITEM, face);
    expect(flat(view.byId('.label')).color).toBe(T.color[face].nav.inactive.hex);
    expect(flat(view.byId('.label'))).toMatchObject(fontFace(BASE.type.face.ui, BASE.type.ui.nav.latin.weight));
    expect(flat(view.byId('.icon.part.0')).borderColor).toBe(T.color[face].nav.inactive.hex);
    expect(view.all('.dot')).toEqual([]);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s, active: weight 600 in nav.activeLabel, and a 4 dot in nav.activeFill at the dot offset', (face) => {
    const view = mount({ ...ITEM, selected: true }, face);
    expect(flat(view.byId('.label'))).toMatchObject({ color: T.color[face].nav.activeLabel.hex, ...fontFace(BASE.type.face.ui, BASE.type.ui.nav.latin.weightActive) });
    expect(flat(view.byId('.icon.part.0')).borderColor).toBe(T.color[face].nav.activeLabel.hex);
    const s = T.nav.active.dot.size;
    expect(flat(view.byId('.dot'))).toMatchObject({ width: s, height: s, borderRadius: s / 2, backgroundColor: T.color[face].nav.activeFill.hex, marginTop: T.nav.active.dot.offset });
    view.unmount();
  });

  it('the tab role with its selected state, named by its label; a press calls the caller', () => {
    const onPress = jest.fn();
    const view = mount({ ...ITEM, onPress });
    const root = view.byId('');
    expect([root.props.accessibilityRole, root.props.accessibilityLabel, root.props.accessibilityState]).toEqual(['tab', 'Session', { selected: false }]);
    view.call('onPress');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
    const on = mount({ ...ITEM, selected: true });
    expect(on.byId('').props.accessibilityState).toEqual({ selected: true });
    on.unmount();
  });

  it('becoming active fades the dot in over motion.respond; at the still tier it is there at once', () => {
    const view = mount(ITEM);
    const timing = jest.spyOn(Animated, 'timing');
    view.update({ ...ITEM, selected: true });
    expect(timing.mock.calls.map((c) => [(c[1] as { toValue: number }).toValue, (c[1] as { duration: number }).duration])).toEqual([[1, BASE.motion.respond.duration]]);
    view.unmount();
    timing.mockClear();
    const still = mount({ ...ITEM, tier: 'still' });
    still.update({ ...ITEM, tier: 'still', selected: true });
    expect(timing).not.toHaveBeenCalled();
    expect(flat(still.byId('.dot')).opacity).toBe(1);
    still.unmount();
  });

  it('the label is never capped: at font 2.0 it wraps and the item grows', () => {
    const view = mount(ITEM);
    for (const p of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier']) expect([p, view.byId('.label').props[p]]).toEqual([p, undefined]);
    view.unmount();
  });
});
