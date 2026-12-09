import React from 'react';
import { ActivityIndicator, I18nManager, StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { GoogleSignInButton, type GoogleSignInButtonProps, type GoogleSignInImages } from '../GoogleSignInButton.tsx';

// GoogleSignInButton (F10 group G; P11 S.1 item 6, §I; CMP-099, CMP-127): Google's pre-approved image, image-only.
//
//   · The face picks the file (Light on the light face, Dark on the dark), shown at its own size (the @1x file is 180 × 40,
//     assets/brand/google/README.md) centred in a target as wide as the image and target.min (48) tall.
//   · Never tinted, dimmed, padded, scaled or mirrored: no tintColor, no opacity, no transform, in RTL too. Busy changes
//     nothing that shows: presses are ignored and TalkBack hears busy. No spinner (R5).
//   · Its name is the caller's signIn.google.a11y ("Sign in with Google", DEC-051); the image itself is hidden.
//
// The images are the composition root's Metro assets (src/design/v2 imports nothing outside itself), so here they are
// stand-ins of the same shape: a source with the file's own size.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

const IMAGES: GoogleSignInImages = {
  light: { uri: 'google_signin_pill_light.png', width: 180, height: 40 },
  dark: { uri: 'google_signin_pill_dark.png', width: 180, height: 40 },
};

function mount(props: GoogleSignInButtonProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <GoogleSignInButton {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'googleSignIn';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  const call = (name: string) => act(() => pressable().props[name]());
  return { r, byId, all, call, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('GoogleSignInButton', () => {
  it.each(['dark', 'light'] as const)('%s: the face picks the file', (face) => {
    const view = mount({ images: IMAGES, label: 'Sign in with Google', onPress: jest.fn() }, face);
    expect(view.byId('.image').props.source).toBe(IMAGES[face]);
    view.unmount();
  });

  it('the image at its own size, centred in a target as wide as it and target.min tall', () => {
    const view = mount({ images: IMAGES, label: 'Sign in with Google', onPress: jest.fn() });
    expect(flat(view.byId('.image'))).toMatchObject({ width: 180, height: 40 });
    expect(flat(view.byId(''))).toMatchObject({ width: 180, height: BASE.target.min, alignItems: 'center', justifyContent: 'center' });
    view.unmount();
  });

  it('never tinted, dimmed, padded, scaled or mirrored, in LTR and RTL', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount({ images: IMAGES, label: 'Sign in with Google', onPress: jest.fn() });
      const img = view.byId('.image');
      const s = flat(img);
      expect([rtl, img.props.tintColor, s.tintColor, s.opacity, s.transform, s.padding, s.margin]).toEqual([rtl, undefined, undefined, undefined, undefined, undefined, undefined]);
      for (const n of [view.byId('')]) expect([flat(n).opacity, flat(n).transform]).toEqual([undefined, undefined]);
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  it('the button role, named by the caller’s label; the image hidden', () => {
    const view = mount({ images: IMAGES, label: 'Sign in with Google', onPress: jest.fn() });
    expect([view.byId('').props.accessibilityRole, view.byId('').props.accessibilityLabel]).toEqual(['button', 'Sign in with Google']);
    expect([view.byId('.image').props.accessible, view.byId('.image').props.importantForAccessibility]).toEqual([false, 'no']);
    view.unmount();
  });

  it('a press calls the caller once; busy ignores presses, tells TalkBack, and draws the same image', () => {
    const onPress = jest.fn();
    const view = mount({ images: IMAGES, label: 'Sign in with Google', onPress });
    const before = flat(view.byId('.image'));
    view.call('onPress');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
    const busy = mount({ images: IMAGES, label: 'Sign in with Google', onPress, busy: true });
    busy.call('onPress');
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(busy.byId('').props.accessibilityState).toEqual({ busy: true });
    expect(flat(busy.byId('.image'))).toEqual(before);
    expect(busy.r.root.findAllByType(ActivityIndicator)).toEqual([]);
    busy.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: keyboard or D-pad focus draws the ring around the target; blur removes it', (face) => {
    const view = mount({ images: IMAGES, label: 'Sign in with Google', onPress: jest.fn() }, face);
    view.call('onFocus');
    expect(flat(view.byId('.focusRing'))).toMatchObject({ borderWidth: BASE.focus.width, borderColor: T.color[face].focus.hex });
    view.call('onBlur');
    expect(view.all('.focusRing')).toEqual([]);
    view.unmount();
  });
});

// Page lanes build a nextFocusForward chain (P1 A.1, P11 S.1): the ref reaches the focusable target itself, the pressable
// host view that carries the role and the name, so a page can read its native tag. Absent, nothing changes.
describe('GoogleSignInButton ref', () => {
  it('forwards a ref to the pressable target’s host node', () => {
    const ref = React.createRef<React.ComponentRef<typeof View>>();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <GoogleSignInButton images={IMAGES} label="L" onPress={() => undefined} ref={ref} />
        </DirectionProvider>,
      );
    });
    // the jest preset's View is a class mock: the ref is that View, with the Pressable's props
    expect((ref.current as unknown as { props: { testID: string } } | null)?.props.testID).toBe('googleSignIn');
    act(() => r.unmount());
    expect(ref.current).toBeNull();
  });
});
