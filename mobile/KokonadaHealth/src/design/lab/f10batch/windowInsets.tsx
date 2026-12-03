// The batch stage's window insets (UI-522's lesson, as #345 reads them for B1's stage). React Native exports
// StatusBar.currentHeight once per process, and as 0 when the activity's window had no insets attached yet, so a launch
// could lay a scene out under the status bar. react-native-safe-area-context's provider reports the window's insets as
// they attach and again when they change. The stage reads the top one; the Dialog, which draws under both system bars in
// its own window, takes the top and the bottom one from its caller, as the app's composition root measures them.

import React, { useContext, type ReactNode } from 'react';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';

export function WindowInsetsProvider({ children }: { readonly children?: ReactNode }) {
  return <SafeAreaProvider>{children}</SafeAreaProvider>;
}

/** The window's top and bottom insets in dp (0 for a window inside the bars), or null where no provider has reported. */
export function useWindowInsets(): { top: number; bottom: number } | null {
  const insets = useContext(SafeAreaInsetsContext);
  return insets === null ? null : { top: insets.top, bottom: insets.bottom };
}
