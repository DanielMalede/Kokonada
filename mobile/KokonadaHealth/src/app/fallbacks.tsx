// The boot routes' stand-ins (the full test build only): while P11, P10 or P6 has not landed, its boot
// route still works end to end on the real services, so the app runs before every lane lands. Each is
// plain v2: the frame, one Button, catalog N keys only. The integrator's own pages replace them through
// AppComposition (a route with that boot name, or `fallbacks`).
//   signIn      "Sign in with Google" through the real SignInPort (the pass, the latch, the exchange)
//   onboarding  "Begin" through the shell's flags port (C8's per-account flag, ONBOARDING_DONE)
//   connect     "Mood only" through the connect store's one-way setMoodOnly (CONNECT_RESOLVED)

import React, { createContext, useContext, useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import { Button, ScreenFrame } from '../design/v2/components/index.ts';
import { useCopy } from '../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../design/v2/insets/systemInsets.ts';
import { useTokens } from '../design/v2/tokens/useTokens.ts';
import { useMotionPolicy } from '../design/v2/motion/useMotionPolicy.ts';
import type { BootRouteName } from '../pages/P1/navigation/contract.ts';
import type { ShellServices } from './composition.ts';

export const ServicesContext = createContext<(ShellServices & { readonly resolveConnect: () => void }) | null>(null);

function useServices() {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('a fallback screen was rendered with no services above it');
  return s;
}

function Frame({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const tokens = useTokens();
  const insets = useSystemInsets();
  const { shell } = useServices();
  const tier = useMotionPolicy(shell.motion);
  return (
    <ScreenFrame insets={{ top: insets.top, bottom: insets.bottom }} footer={
      <View style={{ paddingBottom: tokens.base.spacing['7'] }}>
        <Button label={label} variant="ink" height="cta" align="center" script="latin" tier={tier} onPress={onPress} testID={testID} />
      </View>
    } testID={`${testID}.frame`}>
      <View />
    </ScreenFrame>
  );
}

export function SignInFallback() {
  const copy = useCopy();
  const { signIn, shell } = useServices();
  // Back on sign-in is a pre-sign-in exit (item 81) and is never prevented.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { shell.age.exit('back'); return false; });
    return () => sub.remove();
  }, [shell.age]);
  return <Frame label={copy.text('signIn.google.a11y' as never)} onPress={() => { void signIn.start({ language: 'en' }); }} testID="fallback.signIn" />;
}

export function OnboardingFallback() {
  const copy = useCopy();
  const { onboarding } = useServices();
  return <Frame label={copy.text('onboarding.begin' as never)} onPress={() => { void onboarding.flags.markOnboardingSeen(); }} testID="fallback.onboarding" />;
}

export function ConnectFallback() {
  const copy = useCopy();
  const { resolveConnect } = useServices();
  return <Frame label={copy.text('connect.moodOnly.name' as never)} onPress={resolveConnect} testID="fallback.connect" />;
}

export const DEFAULT_FALLBACKS: Partial<Record<BootRouteName, React.ComponentType<object>>> = {
  signIn: SignInFallback,
  onboarding: OnboardingFallback,
  connect: ConnectFallback,
};
