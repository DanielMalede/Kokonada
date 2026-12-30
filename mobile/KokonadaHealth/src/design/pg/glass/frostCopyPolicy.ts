// MB-886: when the glass may picture the screen from Android's copy of the window. The copy is what was last drawn, so it can hold
// something that is not behind the layer any more: a layer still falling, or one that left in this commit (sign-out to the export,
// support to rights to delete, a moment to its share, a toast after a closing sheet) (RA-A33); and the lock screen, or the screen
// of an account that just changed (SP-27, MB-1004). Then, and under reduced motion, where layers come and go without a fall, the
// glass pictures the screen the old way, which draws the tree as it now stands. A dialog over a sheet that stays open may use the
// copy: that sheet is what lies behind it. A toast that stands or is leaving is in the window too, so a layer with a scrim (a sheet,
// a dialog) does not copy while one is there (RA-A40); a toast does not count itself. Android's illustrated sheets (SystemSheet)
// have no FrostLayer and are not counted: the app's build always has the native dialogs (deviceServices: systemDialogs 'native'),
// so they are drawn only in tests and the lab.
import React, { createContext, useContext, useLayoutEffect, useRef } from 'react';
import type { WindowCopier } from './windowCopy';

/** How long after a layer left, or after the lock or the account changed, the last drawn frame may still show it: a few frames. */
export const FROST_RECENT_MS = 250;

let falling = 0;
let toasts = 0;
let leftAt = Number.NEGATIVE_INFINITY;
let leaves = 0;
let changedAt = Number.NEGATIVE_INFINITY;
let rootLeftAt = Number.NEGATIVE_INFINITY;
/** How long after a root went the next root's first key still counts as a change: it may take that long to come (RA-A44). */
export const FROST_ROOT_GAP_MS = 2000;
/** A clock that moved back (the phone's time was set) never makes something "just now" (RA-A41). */
const within = (at: number, ms: number) => { const d = Date.now() - at; return d >= 0 && d < ms; };
const recent = (at: number) => within(at, FROST_RECENT_MS);

/**
 * Said by every FrostLayer in a layout effect, so a layer that left in a commit is counted before a layer of the same commit asks
 * (the passive effects, where it asks, run after every layout effect). Gives back what its cleanup says.
 */
export function frostLayerPresent(going: boolean, toast: boolean): () => void {
  if (going) falling += 1;
  if (toast) toasts += 1;
  return () => {
    if (going) falling -= 1;
    if (toast) toasts -= 1;
    leftAt = Date.now();
    leaves += 1;
  };
}

type Hold = { held: boolean; copier: WindowCopier | null };
/** Without the root's hold (the lab, a bare mount) there is no copier, and the glass pictures the screen the old way. */
const HoldContext = createContext<Hold>({ held: false, copier: null });

/** The copier the root handed in, or null. */
export function useWindowCopier(): WindowCopier | null {
  return useContext(HoldContext).copier;
}

/** Whether a layer is falling now, and how many have left so far: a layer that waits for the window to be drawn without them counts by it. */
export const frostLeaving = () => ({ falling: falling > 0, leaves });

/**
 * Whether the copy may be asked for: 'now'; 'soon', when only another layer that is going stands in the way, which is over once the
 * window has been drawn without it; or 'no'. `dimmed`: the asking layer has a scrim (a sheet, a dialog), and a toast stands in its way.
 */
export function useFrostCopyAllowed(): (reducedMotion: boolean, dimmed: boolean) => 'now' | 'soon' | 'no' {
  const { held } = useContext(HoldContext);
  return (reducedMotion, dimmed) => {
    if (reducedMotion || held || (dimmed && toasts > 0) || recent(changedAt)) return 'no';
    return falling > 0 || recent(leftAt) ? 'soon' : 'now';
  };
}

/**
 * Given by the root: the window copier (src/native, N-15; null without the module), `held` while the app is locked or covered, and
 * `stateKey`, which changes whenever the lock state or the account does. A change is noted in a layout effect, before the layers of
 * the same commit ask; the app's first key is no change, the first key of a root that took another's place is.
 */
export function FrostCopyHoldProvider({ copier, held, stateKey, children }: { copier: WindowCopier | null; held: boolean; stateKey: string; children: React.ReactNode }) {
  const seen = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (seen.current !== null && seen.current !== stateKey) changedAt = Date.now();
    // The first key of a root that came after another went (the next account, PebbleApp), even a second or two later.
    if (seen.current === null && within(rootLeftAt, FROST_ROOT_GAP_MS)) changedAt = Date.now();
    seen.current = stateKey;
  }, [stateKey]);
  // A root that goes (the next account comes with its own, PebbleApp) is a change too: its last frame may still stand in the window.
  useLayoutEffect(() => () => { changedAt = Date.now(); rootLeftAt = Date.now(); }, []);
  const value = React.useMemo(() => ({ held, copier }), [held, copier]);
  return React.createElement(HoldContext.Provider, { value }, children);
}

/**
 * The root's word for FrostCopyHoldProvider: held while the lock is up or shown or the app is covered, keyed by lock and account.
 * The key holds the session's id, so one account straight to another is a change (MB-1008); it is compared, never printed.
 */
export function frostHoldOf(s: { locked: boolean; applock: boolean; covered: boolean; sessionId: string | null }): { held: boolean; stateKey: string } {
  const held = s.locked || s.applock || s.covered;
  return { held, stateKey: `${held ? 'held' : 'open'}|${s.sessionId === null ? 'out' : `in:${s.sessionId}`}` };
}
