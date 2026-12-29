// MB-886: when the glass may picture the screen from Android's copy of the window. The copy is what was last drawn, so it can hold
// something that is not behind the layer any more: a layer still falling, or one that left in this commit (sign-out to the export,
// support to rights to delete, a moment to its share, a toast after a closing sheet) (RA-A33); and the lock screen, or the screen
// of an account that just changed (SP-27, MB-1004). Then, and under reduced motion, where layers come and go without a fall, the
// glass pictures the screen the old way, which draws the tree as it now stands. A dialog over a sheet that stays open may use the
// copy: that sheet is what lies behind it.
import React, { createContext, useContext, useLayoutEffect } from 'react';

/** How long after a layer left, or after the lock or the account changed, the last drawn frame may still show it: a few frames. */
export const FROST_RECENT_MS = 250;

let falling = 0;
let leftAt = Number.NEGATIVE_INFINITY;
let changedAt = Number.NEGATIVE_INFINITY;
const recent = (at: number) => Date.now() - at < FROST_RECENT_MS;

/**
 * Said by every FrostLayer in a layout effect, so a layer that left in a commit is counted before a layer of the same commit asks
 * (the passive effects, where it asks, run after every layout effect). Gives back what its cleanup says.
 */
export function frostLayerPresent(going: boolean): () => void {
  if (going) falling += 1;
  return () => {
    if (going) falling -= 1;
    leftAt = Date.now();
  };
}

type Hold = { held: boolean };
const HoldContext = createContext<Hold>({ held: false });

/** True when the copy may be asked for now. */
export function useFrostCopyAllowed(): (reducedMotion: boolean) => boolean {
  const { held } = useContext(HoldContext);
  return (reducedMotion) => !reducedMotion && !held && falling === 0 && !recent(leftAt) && !recent(changedAt);
}

/**
 * Given by the root: `held` while the app is locked or covered, and `stateKey`, which changes whenever the lock state or the
 * account does. A change is noted in a layout effect, before the layers of the same commit ask.
 */
export function FrostCopyHoldProvider({ held, stateKey, children }: { held: boolean; stateKey: string; children: React.ReactNode }) {
  useLayoutEffect(() => { changedAt = Date.now(); }, [stateKey]);
  const value = React.useMemo(() => ({ held }), [held]);
  return React.createElement(HoldContext.Provider, { value }, children);
}

/** The root's word for FrostCopyHoldProvider: held while the lock is up or shown or the app is covered, keyed by lock and account. */
export function frostHoldOf(s: { locked: boolean; applock: boolean; covered: boolean; signedIn: boolean }): { held: boolean; stateKey: string } {
  const held = s.locked || s.applock || s.covered;
  return { held, stateKey: `${s.signedIn ? 'in' : 'out'}|${held ? 'held' : 'open'}` };
}
