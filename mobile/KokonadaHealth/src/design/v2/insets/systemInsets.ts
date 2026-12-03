// The one inset port (UI-528). Insets are measured once per window by one adapter (the app's
// src/app/SystemInsetsRoot.tsx) and read here; v2 components never measure, they take props.
// This module imports react only, so the Design Lab may adopt the same port.

import { createContext, useContext } from 'react';

/** The window's system insets in dp, by logical side: the status bar, the navigation bar, the cutout and the keyboard. */
export interface SystemInsets {
  readonly top: number;
  readonly bottom: number;
  readonly start: number;
  readonly end: number;
  /** How much of the window the on-screen keyboard covers; 0 when it is closed or the window shrank above it. */
  readonly keyboard: number;
}

export const SystemInsetsContext = createContext<SystemInsets | null>(null);

export function useSystemInsets(): SystemInsets {
  const insets = useContext(SystemInsetsContext);
  if (!insets) {
    throw new Error('useSystemInsets needs a SystemInsetsContext provider above it');
  }
  return insets;
}

/**
 * How much of a window of `windowHeight` dp the keyboard covers, given its top in screen dp. 0 when the
 * window already ends above it (a fitted window the system resized), so the same formula holds edge to edge.
 */
export function keyboardOverlap(windowHeight: number, keyboardTopScreenY: number): number {
  if (!Number.isFinite(windowHeight) || !Number.isFinite(keyboardTopScreenY) || windowHeight <= 0) {
    return 0;
  }
  return Math.min(windowHeight, Math.max(0, windowHeight - keyboardTopScreenY));
}
