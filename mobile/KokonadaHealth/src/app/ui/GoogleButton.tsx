// Google's official button (CMP-099; assets/brand/google/README.md): the pre-approved image, dark by night and light by day, at the
// file's own size, centred in a 48 dp target, never drawn, tinted, scaled or mirrored (orchestrator ruling 6, 2026-12-23). While busy a
// press does nothing and TalkBack hears busy; nothing else changes (a status line beside it says so).
// Its accessible name is the words Google drew on it, in every language (WCAG 2.5.3, DEC-104, UI-1138); `hint` says, in the app's
// language, what the press does on this screen.
import React from 'react';
import { Image } from 'react-native';
import { Pressable48 } from '../../design/pg/components/Pressable48';
import { useUi } from './primitives';

const GOOGLE_IMAGES = {
  night: require('../../../assets/brand/google/google_signin_pill_dark.png'),
  day: require('../../../assets/brand/google/google_signin_pill_light.png'),
} as const;
/** Read from the picture (its README, "Words drawn"); the kit in the repo has this one text, in English only. */
export const GOOGLE_WORDS = 'Sign in with Google';
const GOOGLE_FALLBACK = { width: 180, height: 40 };

export function GoogleButton({ hint, busy, onPress, testID = 'primary' }: { hint: string; busy: boolean; onPress: () => void; testID?: string }) {
  const { theme } = useUi();
  const source = GOOGLE_IMAGES[theme];
  const own = Image.resolveAssetSource(source);
  const size = own && own.width && own.height ? { width: own.width, height: own.height } : GOOGLE_FALLBACK;
  return (
    <Pressable48 testID={testID} onPress={busy ? undefined : onPress} accessibilityLabel={GOOGLE_WORDS} accessibilityHint={hint} accessibilityState={{ busy }} scaleOnPress={false}
      style={{ alignSelf: 'center', minHeight: Math.max(48, size.height), minWidth: size.width }}>
      <Image testID="google-image" source={source} accessible={false} importantForAccessibility="no" style={{ width: size.width, height: size.height }} />
    </Pressable48>
  );
}
