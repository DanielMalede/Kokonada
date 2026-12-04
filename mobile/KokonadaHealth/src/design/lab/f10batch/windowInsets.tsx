// The batch stage's window insets (UI-522's lesson, as #345 reads them for B1's stage). React Native exports
// StatusBar.currentHeight once per process, and as 0 when the activity's window had no insets attached yet, so a launch
// could lay a scene out under the status bar. react-native-safe-area-context's native view reports the window's insets as
// they attach and again when they change. The stage reads the top one; the Dialog, which draws under both system bars in
// its own window, takes the top and the bottom one from its caller, as the app's composition root measures them.
//
// RA-1 (PR348_resilience_ship_70785ed): built on SafeAreaListener, which always renders its children, never on
// SafeAreaProvider, which renders nothing until the native view reports. So the stage mounts at once with no insets (null)
// and its deadline can fire when they never arrive, instead of the harness's generic READY timeout.

import React, { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { SafeAreaListener, type EdgeInsets } from 'react-native-safe-area-context';

export type WindowInsets = { readonly top: number; readonly bottom: number };

/** The window's insets as the native view last reported them, or null until it first has. */
export const WindowInsetsContext = createContext<WindowInsets | null>(null);

export function WindowInsetsProvider({ children }: { readonly children?: ReactNode }) {
  const [insets, setInsets] = useState<WindowInsets | null>(null);
  const onChange = useCallback(({ insets: next }: { insets: EdgeInsets }) => {
    setInsets((prev) => (prev !== null && prev.top === next.top && prev.bottom === next.bottom ? prev : { top: next.top, bottom: next.bottom }));
  }, []);
  return (
    <SafeAreaListener onChange={onChange}>
      <WindowInsetsContext.Provider value={insets}>{children}</WindowInsetsContext.Provider>
    </SafeAreaListener>
  );
}

/** The window's top and bottom insets in dp (0 for a window inside the bars), or null until the native view reports. */
export function useWindowInsets(): WindowInsets | null {
  return useContext(WindowInsetsContext);
}
