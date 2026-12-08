// GoogleSignInButton (F10 group G; P11 S.1 item 6 and §I; CMP-099, CMP-127): the one official Google button, image-only.
//
//   · It IS Google's pre-approved image (assets/brand/google/README.md: the source, the SHA-256 of each file, and the
//     guideline text). Nothing here draws the button, the words or the "G": a button drawn in code is a custom button,
//     bound by every rule of Google's "Create a custom Sign in with Google Button" section.
//   · The face picks the file: Light on the light face, Dark on the dark (Google's own Dark theme, unmodified). The images
//     are passed in, the composition root's Metro assets, because src/design/v2 imports nothing outside itself.
//   · Shown at the file's own size (Image.resolveAssetSource; the @1x file is 180 × 40, @2x and @3x exact multiples), in dp,
//     so font scale never changes it (QA-159), centred in a target as wide as the image and target.min (48) tall.
//   · Never tinted, dimmed, padded, scaled, cropped or mirrored: no tintColor, no opacity, no transform, in RTL too, where
//     its words stay English (DEC-051). Every settled frame is at opacity 1; the crossfade into it is the Well's.
//   · busy (the port-module latch, RA-33) changes nothing that shows: presses are ignored and TalkBack hears busy. No
//     spinner (R5; P11 §I "no ActivityIndicator").
//   · Its accessible name is the caller's signIn.google.a11y, the words on the image; the image is hidden. Keyboard or
//     D-pad focus draws the focus ring around the target. ref reaches the pressable target's host view, so a page can
//     chain nextFocusForward through it.

import React, { type Ref } from 'react';
import { Image, Pressable, StyleSheet, type ImageSourcePropType, type View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';

/** One pre-approved file per face. */
export interface GoogleSignInImages {
  readonly light: ImageSourcePropType;
  readonly dark: ImageSourcePropType;
}

export interface GoogleSignInButtonProps {
  readonly images: GoogleSignInImages;
  /** The accessible name, resolved by the caller (signIn.google.a11y). */
  readonly label: string;
  readonly onPress: () => void;
  /** The port's latch: presses ignored, TalkBack hears busy, nothing looks different. */
  readonly busy?: boolean;
  /** The pressable target's host view (a page's nextFocusForward chain). */
  readonly ref?: Ref<React.ComponentRef<typeof View>>;
  readonly testID?: string;
}

/** The file's own size in dp, from the asset itself. */
function imageSize(source: ImageSourcePropType): { readonly width: number; readonly height: number } {
  const resolved = Image.resolveAssetSource(source);
  if (resolved === null || resolved === undefined || !resolved.width || !resolved.height) {
    throw new Error('the Google sign-in image has no intrinsic size: pass the pre-approved asset itself');
  }
  return { width: resolved.width, height: resolved.height };
}

export function GoogleSignInButton({ images, label, onPress, busy = false, ref, testID = 'googleSignIn' }: GoogleSignInButtonProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  const source = images[tokens.face];
  const size = imageSize(source);
  const target = tokens.base.target.min;
  return (
    <Pressable
      ref={ref}
      testID={testID}
      onPress={() => {
        if (!busy) onPress();
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={busy ? { busy: true } : undefined}
      style={[styles.target, { width: size.width, height: Math.max(target, size.height) }]}
    >
      <Image testID={`${testID}.image`} source={source} accessible={false} importantForAccessibility="no" style={{ width: size.width, height: size.height }} />
      <FocusRing visible={focused} radius={target / 2} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { alignItems: 'center', justifyContent: 'center' },
});
