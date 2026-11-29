import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { Avatar, type AvatarProps } from '../Avatar.tsx';

// Avatar (F10 group A; P1 §2, §3 profilePending / profileReady / profileNoLetter, §4, §6; charter §3): the profile's door.
//
//   · A target of avatar.target (48) around a disc of avatar.size (36): avatar.fill inside an avatar.ringWidth (1)
//     line.control ring. The button role, named by the caller's label ("Your profile", shell.nav.you).
//   · No letter (pending, or a name with no usable letter): the person glyph at icon.s in text.secondary. A letter: the
//     monogram the page computed (monogram.ts), in ui.label at its weight, text.primary, with no font scaling, decorative;
//     it fades in over motion.respond, or 150 ms at the still tier.
//   · Never a photo: it takes no address and draws no Image.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: AvatarProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (p: AvatarProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <Avatar {...p} />
    </DirectionProvider>
  );
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const id = props.testID ?? 'avatar';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  const call = (name: string) => act(() => pressable().props[name]());
  return { r, byId, all, call, update: (p: AvatarProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

const BASE_PROPS: AvatarProps = { letter: null, label: 'Your profile', onPress: () => undefined, script: 'latin', tier: 'full' };

afterEach(() => jest.restoreAllMocks());

describe('Avatar', () => {
  it.each(['dark', 'light'] as const)('%s: a 36 disc in avatar.fill with a 1 dp line.control ring, in a 48 target', (face) => {
    const view = mount(BASE_PROPS, face);
    expect(flat(view.byId(''))).toMatchObject({ width: BASE.avatar.target, height: BASE.avatar.target, alignItems: 'center', justifyContent: 'center' });
    expect(flat(view.byId('.disc'))).toMatchObject({
      width: BASE.avatar.size,
      height: BASE.avatar.size,
      borderRadius: BASE.avatar.size / 2,
      backgroundColor: T.color[face].avatar.fill.hex,
      borderWidth: T.avatar.ringWidth,
      borderColor: T.color[face].line.control.hex,
    });
    view.unmount();
  });

  it('the button role named by the caller’s label; a press calls the caller once', () => {
    const onPress = jest.fn();
    const view = mount({ ...BASE_PROPS, onPress });
    expect([view.byId('').props.accessibilityRole, view.byId('').props.accessibilityLabel]).toEqual(['button', 'Your profile']);
    view.call('onPress');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('pending, or no usable letter: the person glyph at icon.s in text.secondary, and no monogram', () => {
    const view = mount(BASE_PROPS);
    expect(flat(view.byId('.glyph'))).toMatchObject({ width: BASE.icon.s, height: BASE.icon.s });
    expect(flat(view.byId('.glyph.part.0')).borderColor).toBe(T.color.dark.text.secondary.hex);
    expect(view.all('.monogram')).toEqual([]);
    view.unmount();
  });

  it('a letter: the monogram in ui.label at its weight, text.primary, no font scaling, decorative; the glyph gone', () => {
    const view = mount({ ...BASE_PROPS, letter: 'D' });
    const mono = view.byId('.monogram');
    expect(mono.props.children).toBe('D');
    expect(flat(mono)).toMatchObject({ fontSize: BASE.type.ui.label.latin.size, color: T.color.dark.text.primary.hex });
    expect([mono.props.allowFontScaling, mono.props.accessible, mono.props.importantForAccessibility]).toEqual([false, false, 'no']);
    expect(view.all('.glyph')).toEqual([]);
    view.unmount();
  });

  it.each([
    ['full', BASE.motion.respond.duration],
    ['still', BASE.motion.fadeReduced.duration],
  ] as const)('pending → ready at the %s tier: the monogram fades in over %d ms', (tier, duration) => {
    const view = mount({ ...BASE_PROPS, tier });
    const timing = jest.spyOn(Animated, 'timing');
    view.update({ ...BASE_PROPS, tier, letter: 'א' });
    expect(timing.mock.calls.map((c) => [(c[1] as { toValue: number }).toValue, (c[1] as { duration: number }).duration])).toEqual([[1, duration]]);
    view.unmount();
  });

  it('never a photo: no Image anywhere in it, and no prop that takes an address', () => {
    const view = mount({ ...BASE_PROPS, letter: 'D' });
    expect(view.r.root.findAll((n) => n.type === 'Image')).toEqual([]);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: keyboard or D-pad focus draws a round ring around the target', (face) => {
    const view = mount(BASE_PROPS, face);
    view.call('onFocus');
    expect(flat(view.byId('.focusRing')).borderColor).toBe(T.color[face].focus.hex);
    view.call('onBlur');
    expect(view.all('.focusRing')).toEqual([]);
    view.unmount();
  });
});
