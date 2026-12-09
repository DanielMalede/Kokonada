// The F10 stage's window insets (UI-522, UI-new5). React Native exports StatusBar.currentHeight once per process, and as 0
// when the activity's window had no insets attached yet (DisplayMetricsHolder.getStatusBarHeightPx), so a launch could lay
// every scene out under the status bar. react-native-safe-area-context's listener reports the window's insets as they
// attach and again when they change. It always renders its children (RA-1: the library's provider renders nothing until
// the first report, so a stage under it could never reach its own deadline), and the stage reads the insets from here:
// null until the first report.

import React, { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { SafeAreaListener, type EdgeInsets } from 'react-native-safe-area-context';

/** The window's top and bottom insets in dp, as the listener last reported them. */
export type StageInsets = { readonly top: number; readonly bottom: number };

export const StageInsetsContext = createContext<StageInsets | null>(null);

export function StageInsetsProvider({ children }: { readonly children?: ReactNode }) {
  const [insets, setInsets] = useState<StageInsets | null>(null);
  const onChange = useCallback(({ insets: next }: { insets: EdgeInsets }) => {
    setInsets((cur) => (cur !== null && cur.top === next.top && cur.bottom === next.bottom ? cur : { top: next.top, bottom: next.bottom }));
  }, []);
  return (
    <SafeAreaListener onChange={onChange}>
      <StageInsetsContext.Provider value={insets}>{children}</StageInsetsContext.Provider>
    </SafeAreaListener>
  );
}

/** The window's insets, or null where none were reported yet. */
export function useStageInsets(): StageInsets | null {
  return useContext(StageInsetsContext);
}

/** The window's top inset in dp (0 for a window below the status bar), or null where none was reported. */
export function useStageTop(): number | null {
  return useStageInsets()?.top ?? null;
}
