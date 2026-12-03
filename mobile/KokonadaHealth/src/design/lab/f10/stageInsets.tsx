// The F10 stage's window insets (UI-522). React Native exports StatusBar.currentHeight once per process, and as 0 when the
// activity's window had no insets attached yet (DisplayMetricsHolder.getStatusBarHeightPx), so a launch could lay every
// scene out under the status bar. react-native-safe-area-context's provider reports the window's insets as they attach
// and again when they change; its children mount only once it has them. The stage reads the top one from here.

import React, { useContext, type ReactNode } from 'react';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';

export function StageInsetsProvider({ children }: { readonly children?: ReactNode }) {
  return <SafeAreaProvider>{children}</SafeAreaProvider>;
}

/** The window's top inset in dp (0 for a window below the status bar), or null where no provider has reported one. */
export function useStageTop(): number | null {
  return useContext(SafeAreaInsetsContext)?.top ?? null;
}
