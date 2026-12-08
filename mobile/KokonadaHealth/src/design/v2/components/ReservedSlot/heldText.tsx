// TEST BUILD ONLY (the owner's ruling of 2026-12-08, never to main): the draft words a held slot draws. The full test
// build's composition root mounts HeldTextProvider over the draft overlay (src/app/testBuildCopy.ts); a heldCopy
// ReservedSlot whose key it words draws those words in the slot's role instead of the strut. Without a provider (the lab,
// main, every test that does not mount one) nothing changes: the slot holds its budget, as F3-B rules.

import React, { createContext, useContext, type ReactNode } from 'react';

export type HeldTextLookup = (key: string) => string | null;

const NONE: HeldTextLookup = () => null;
const HeldTextContext = createContext<HeldTextLookup>(NONE);

export function HeldTextProvider({ lookup, children }: { readonly lookup: HeldTextLookup; readonly children?: ReactNode }) {
  return <HeldTextContext.Provider value={lookup}>{children}</HeldTextContext.Provider>;
}

export function useHeldText(): HeldTextLookup {
  return useContext(HeldTextContext);
}
