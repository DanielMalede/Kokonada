// Whether the tree below is the Design Lab: only the lab root mounts LabModeProvider with true. Never read from __DEV__,
// or a debug app build would draw the lab's reserved outlines in navigation (B1-RA-122, P10 brief). Without a provider,
// it is not the lab.

import React, { createContext, useContext, type ReactNode } from 'react';

const LabModeContext = createContext(false);

export function LabModeProvider({ value, children }: { readonly value: boolean; readonly children?: ReactNode }) {
  return <LabModeContext.Provider value={value}>{children}</LabModeContext.Provider>;
}

export function useLabMode(): boolean {
  return useContext(LabModeContext);
}
