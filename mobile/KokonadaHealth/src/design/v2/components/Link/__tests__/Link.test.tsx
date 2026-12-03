import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { Link, type LinkProps } from '../Link.tsx';

// Link (F10 group C): an underlined line of ui.body in text.primary with the link role, a row of at least target.min
// (P1 A.1 item 6, §B; P11 S.1 item 3; the policy notice's link, P1 §3.1). Presentational: the caller's handler opens what
// it opens (openLegalDoc, or the bare contact constant), and the link opens nothing itself (controlsClosure.test.ts). Its
// hint is the caller's true one (legal.reader.hint, PRIVACY_POLICY_HINT). On keyboard or D-pad focus it shows the focus
// ring.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: LinkProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <Link {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'link';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  return {
    r,
    byId,
    all,
    press: () => act(() => pressable().props.onPress()),
    focus: () => act(() => pressable().props.onFocus()),
    blur: () => act(() => pressable().props.onBlur()),
    unmount: () => act(() => r.unmount()),
  };
}

describe('Link', () => {
  it.each(['latin', 'hebrew'] as const)('%s: ui.body in its own file, text.primary, underlined, never capped', (script) => {
    const view = mount({ label: 'Privacy policy', script, onPress: jest.fn() });
    const t = BASE.type.ui.body[script];
    const label = view.byId('.label');
    expect(label.props.children).toBe('Privacy policy');
    expect(flat(label)).toMatchObject({ ...fontFace(BASE.type.face.ui, t.weight), fontSize: t.size, lineHeight: t.lineHeight, color: T.color.dark.text.primary.hex, textDecorationLine: 'underline', textAlign: 'left' });
    for (const prop of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier', 'ellipsizeMode']) expect([prop, label.props[prop]]).toEqual([prop, undefined]);
    view.unmount();
  });

  it('the link role, the caller’s hint, a row of at least 48 by 48 (a minimum: font 2.0 grows it)', () => {
    const view = mount({ label: 'Terms of use', script: 'latin', onPress: jest.fn(), accessibilityHint: 'Opens in Kokonada.' });
    const root = view.byId('');
    expect([root.props.accessibilityRole, root.props.accessibilityHint]).toEqual(['link', 'Opens in Kokonada.']);
    expect(flat(root)).toMatchObject({ minHeight: BASE.target.min, minWidth: BASE.target.min, justifyContent: 'center' });
    expect(flat(root).height).toBeUndefined();
    view.unmount();
  });

  it('a press calls the caller’s handler once, with nothing', () => {
    const onPress = jest.fn();
    const view = mount({ label: 'Privacy policy', script: 'latin', onPress });
    view.press();
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPress.mock.calls[0]).toEqual([]);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: keyboard or D-pad focus draws the focus ring (focus.width in the focus token, focus.offset out), blur removes it', (face) => {
    const view = mount({ label: 'Privacy policy', script: 'latin', onPress: jest.fn() }, face);
    expect(view.all('.focusRing')).toEqual([]);
    view.focus();
    const ring = flat(view.byId('.focusRing'));
    const out = BASE.focus.offset + BASE.focus.width;
    expect(ring).toMatchObject({ position: 'absolute', borderWidth: BASE.focus.width, borderColor: T.color[face].focus.hex, top: -out, bottom: -out, left: -out, right: -out });
    expect(view.byId('.focusRing').props.pointerEvents).toBe('none');
    view.blur();
    expect(view.all('.focusRing')).toEqual([]);
    view.unmount();
  });

  it('mirrors with the page: nothing is placed on one side only', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount({ label: 'מדיניות הפרטיות', script: 'hebrew', onPress: jest.fn() });
      view.focus();
      for (const n of view.r.root.findAll(isHost)) {
        const s = flat(n);
        expect([n.props.testID, s.direction, s.marginLeft, s.marginRight, s.paddingLeft, s.paddingRight, s.left === s.right]).toEqual([n.props.testID, undefined, undefined, undefined, undefined, undefined, true]);
      }
      view.unmount();
      jest.restoreAllMocks();
    }
  });
});

// UI-new1 (the designer's G8 round 1 of #345, C06 and H08). On the API 35 emulator (React Native 0.88, Fabric) keyboard
// focus re-rendered the Link, which re-created its label with a new style array; the paragraph was then redrawn without
// its underline span and, in a row shrink-wrapped to the label's measured width, with the last word wrapped into a
// clipped second line ("A sample" for "A sample link"), and stayed so after blur. Seen in
// G8_captures/b53c100…/c06-investigation (the dump keeps "A sample link" at the same bounds; the grab draws "A sample").
// The label is its own memoised element: focus, which only draws the ring, never re-renders it.
describe('Link: focus never re-renders the label (UI-new1)', () => {
  it('the label\'s element is the same before focus, while focused and after blur, and its words and underline are kept', () => {
    const view = mount({ label: 'A sample link', script: 'latin', onPress: () => undefined });
    const before = view.byId('.label').props;
    view.focus();
    expect(view.all('.focusRing')).toHaveLength(1);
    expect(view.byId('.label').props).toBe(before);
    view.blur();
    expect(view.byId('.label').props).toBe(before);
    expect(view.byId('.label').props.children).toBe('A sample link');
    expect(StyleSheet.flatten(view.byId('.label').props.style).textDecorationLine).toBe('underline');
    view.unmount();
  });
});
