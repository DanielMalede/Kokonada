import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { NavBar, type NavBarProps } from '../NavBar.tsx';

// NavBar (F10 group A; P1 §2 Nav, §3 large, §6): the bare nav of the three tab roots.
//
//   · The tablist of three NavItems, in the caller's order (RTL mirrors it), the selected one the caller's.
//   · At least nav.height (64) plus the bottom inset, which it pads under the items; on large screens the items sit in the
//     content.maxWidth column (P1 §3: all chrome aligns to 560).
//   · Bare in Abyss: the surface layer is drawn only when nav.surfaceOpacity is above 0, and the top line only when
//     nav.topLine.width is above 0, so the field runs beneath it (X-3).

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: NavBarProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <NavBar {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'navBar';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const press = (sub: string) => act(() => r.root.find((n) => !isHost(n) && n.props.testID === `${id}${sub}` && typeof n.props.onPress === 'function').props.onPress());
  const tabs = () => r.root.findAll((n) => isHost(n) && n.props.accessibilityRole === 'tab');
  return { r, byId, all, press, tabs, unmount: () => act(() => r.unmount()) };
}

/** A gesture-nav bottom inset, as the composition root measures one. */
const INSET = BASE.spacing['7'];
const TABS: NavBarProps['items'] = [
  { key: 'session', icon: 'session', label: 'Session' },
  { key: 'body', icon: 'body', label: 'Body' },
  { key: 'archive', icon: 'archive', label: 'Archive' },
];
const BAR: NavBarProps = { items: TABS, selected: 'session', onSelect: () => undefined, bottomInset: INSET, script: 'latin', tier: 'full' };

describe('NavBar', () => {
  it('a tablist of three tabs in the caller’s order, the caller’s one selected', () => {
    const view = mount({ ...BAR, selected: 'body' });
    expect(view.byId('').props.accessibilityRole).toBe('tablist');
    expect(view.tabs().map((t) => [t.props.accessibilityLabel, t.props.accessibilityState.selected])).toEqual([['Session', false], ['Body', true], ['Archive', false]]);
    view.unmount();
  });

  it('a press on a tab hands its key to the caller', () => {
    const onSelect = jest.fn();
    const view = mount({ ...BAR, onSelect });
    view.press('.archive');
    view.press('.session');
    expect(onSelect.mock.calls).toEqual([['archive'], ['session']]);
    view.unmount();
  });

  it('at least nav.height plus the bottom inset, padded under the items; the items in the content.maxWidth column', () => {
    const view = mount(BAR);
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.nav.height + INSET, paddingBottom: INSET });
    expect(flat(view.byId('.row'))).toMatchObject({ flexDirection: 'row', alignSelf: 'center', width: '100%', maxWidth: BASE.content.maxWidth });
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: bare in Abyss (nav.surfaceOpacity 0, nav.topLine.width 0): no surface layer and no top line', (face) => {
    expect([T.nav.surfaceOpacity, T.nav.topLine.width]).toEqual([0, 0]);
    const view = mount(BAR, face);
    expect(view.all('.surface')).toEqual([]);
    expect(flat(view.byId('')).borderTopWidth).toBeUndefined();
    view.unmount();
  });

  it('no inset given is zero, never a guess', () => {
    const { bottomInset: _drop, ...rest } = BAR;
    const view = mount(rest);
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.nav.height, paddingBottom: 0 });
    view.unmount();
  });
});
