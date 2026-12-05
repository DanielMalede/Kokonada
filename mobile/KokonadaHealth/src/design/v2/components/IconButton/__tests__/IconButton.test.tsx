import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { IconButton, type IconButtonProps } from '../IconButton.tsx';

// IconButton (F10 group D): one icon of the set, icon.m by default, centred in a target.min square (P1 §2: the TopBar's
// back and close; §B.1: the reader's Close, icon.m 24 in a 48 target). The label is the caller's (legal.reader.close) and
// is its accessible name; the icon is hidden. The back chevron mirrors in RTL through the icon set; nothing else does.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: IconButtonProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <IconButton {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'iconButton';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  const call = (name: string) => act(() => pressable().props[name]());
  return { r, byId, all, call, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('IconButton', () => {
  it('a target.min square, the icon centred at icon.m by default, the button role named by the caller’s label', () => {
    const onPress = jest.fn();
    const view = mount({ name: 'close', label: 'Close', onPress });
    const root = view.byId('');
    expect(flat(root)).toMatchObject({ width: BASE.target.min, height: BASE.target.min, alignItems: 'center', justifyContent: 'center' });
    expect([root.props.accessibilityRole, root.props.accessibilityLabel]).toEqual(['button', 'Close']);
    expect(flat(view.byId('.icon'))).toMatchObject({ width: BASE.icon.m, height: BASE.icon.m });
    expect(view.byId('.icon').props.accessibilityElementsHidden).toBe(true);
    view.call('onPress');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the icon in text.primary by default, or the tone asked for, at the size asked for', (face) => {
    const view = mount({ name: 'back', label: 'Back', onPress: jest.fn(), tone: 'secondary', size: 's' }, face);
    expect(flat(view.byId('.icon'))).toMatchObject({ width: BASE.icon.s, height: BASE.icon.s });
    expect(flat(view.byId('.icon.part.0')).backgroundColor).toBe(T.color[face].text.secondary.hex);
    view.unmount();
    const plain = mount({ name: 'close', label: 'Close', onPress: jest.fn() }, face);
    expect(flat(plain.byId('.icon.part.0')).backgroundColor).toBe(T.color[face].text.primary.hex);
    plain.unmount();
  });

  it('the back chevron mirrors in RTL and keeps its target; close never mirrors', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const back = mount({ name: 'back', label: 'Back', onPress: jest.fn() });
      const close = mount({ name: 'close', label: 'Close', onPress: jest.fn() });
      expect([rtl, flat(back.byId('.icon')).transform, flat(close.byId('.icon')).transform]).toEqual([rtl, rtl ? [{ scaleX: -1 }] : undefined, undefined]);
      expect(flat(back.byId('')).transform).toBeUndefined();
      back.unmount();
      close.unmount();
      jest.restoreAllMocks();
    }
  });

  it('a hint only when the caller has a true one', () => {
    const view = mount({ name: 'close', label: 'Close', onPress: jest.fn() });
    expect(view.byId('').props.accessibilityHint).toBeUndefined();
    view.unmount();
    const hinted = mount({ name: 'back', label: 'Back', hint: 'Returns to the previous screen', onPress: jest.fn() });
    expect(hinted.byId('').props.accessibilityHint).toBe('Returns to the previous screen');
    hinted.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: keyboard or D-pad focus draws a round ring around the target, blur removes it', (face) => {
    const view = mount({ name: 'close', label: 'Close', onPress: jest.fn() }, face);
    view.call('onFocus');
    const out = BASE.focus.offset + BASE.focus.width;
    expect(flat(view.byId('.focusRing'))).toMatchObject({ borderWidth: BASE.focus.width, borderColor: T.color[face].focus.hex, top: -out, borderRadius: BASE.target.min / 2 + out });
    view.call('onBlur');
    expect(view.all('.focusRing')).toEqual([]);
    view.unmount();
  });
});

// UI-new7, part (the designer's G8 round 1 of #345, C03 and H03): the target is round, so Android's default focus
// highlight, drawn on the target's shape, is round behind the round ring instead of square.
describe('IconButton: a round target (UI-new7)', () => {
  it('the target\'s corner radius is half of target.min', () => {
    const view = mount({ name: 'close', label: 'Close', onPress: () => undefined });
    expect(flat(view.byId('')).borderRadius).toBe(BASE.target.min / 2);
    view.unmount();
  });
});
