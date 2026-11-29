// P1's focus seam (B1 P1 charter §5 "Focus": a running field stops on blur; PR-SEAMS). Every page may
// import it (§0.1), so it imports only react and the contract: no @react-navigation. Each of P1's screen
// layouts provides a ScreenFocusSource from its navigator's focus; a page reads it here, and passes
// `active = focused && appActive` to FieldView (P10 §3, RA-151; P2 §3).

import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import type { ScreenFocusSource } from './contract.ts';

/** Provided by P1's screen layouts; null with no layout above. */
export const ScreenFocusContext = createContext<ScreenFocusSource | null>(null);

/** Whether this screen is focused. Throws with no screen layout above (fail closed, as the copy port does). */
export function useScreenFocus(): boolean {
  const source = useContext(ScreenFocusContext);
  if (source === null) throw new Error('useScreenFocus was read with no screen-focus provider above (a P1 screen layout provides it)');
  const subscribe = useMemo(() => (onChange: () => void) => source.subscribe(onChange), [source]);
  return useSyncExternalStore(subscribe, () => source.get());
}
