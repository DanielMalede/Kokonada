// Glass from the first frame of the rise (UI-1148). A sheet, a dialog and a toast lie over native views, so their glass is a picture
// of the screen that takes some tens of milliseconds to make (FrostLayer). The layer waits for it out of sight, under the window's
// edge or at opacity 0, and sets off when it is on it. The wait is short and has a ceiling: a layer whose picture is late sets off
// with the solid fill, and the frost fades in over that. Where no picture is coming (blur off, no surface, one of Android's own
// sheets) nobody says so here, and the layer sets off at once; under reduced motion there is no rise to wait for.
import { createContext, useEffect, useMemo, useRef } from 'react';
import { Animated } from 'react-native';
import type { Curve } from '../motion/motion';
import { EASE } from '../motion/motion';
import { run } from '../motion/anim';

/** The longest a layer waits for its picture, from its mount: under a tenth of a second, a press still reads as answered at once. */
export const FROST_CEILING_MS = 90;

export type FrostGate = {
  /** A picture is being taken for this layer (FrostLayer, before the layer's own effects run). Only the first one counts. */
  expect(): void;
  /** The picture is on the layer, or will never be. */
  settle(): void;
  /** Whether the layer has not set off yet, because of the picture. */
  waiting(): boolean;
};
/** Given by a layer to the frost in it; null for a layer that does not wait. */
export const FrostGateContext = createContext<FrostGate | null>(null);

type FrostFirst = {
  gate: FrostGate | null;
  /** Runs `go` once the picture is there, or at once when none is awaited. A later call takes the place of an earlier one that still waits. */
  after(go: () => void): void;
  /** The layer is going: what waits is forgotten. */
  forget(): void;
};

/** For a layer that comes in with a motion; `moves` false (reduced motion) waits for nothing. */
export function useFrostFirst(moves: boolean): FrostFirst {
  const first = useMemo(() => {
    let state: 'unasked' | 'coming' | 'open' = 'unasked';
    let next: (() => void) | null = null;
    let ceiling: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      if (state !== 'coming') return;
      state = 'open';
      clearTimeout(ceiling);
      const go = next;
      next = null;
      go?.();
    };
    const gate: FrostGate = {
      expect: () => { if (state === 'unasked') { state = 'coming'; ceiling = setTimeout(settle, FROST_CEILING_MS); } },
      settle,
      waiting: () => state === 'coming',
    };
    return {
      gate,
      after: (go: () => void) => { if (state === 'coming') { next = go; return; } state = 'open'; go(); },
      forget: () => { next = null; },
      end: () => { next = null; clearTimeout(ceiling); },
    };
  }, []);
  useEffect(() => first.end, [first]);
  return { gate: moves ? first.gate : null, after: first.after, forget: first.forget };
}

/** 0 to 1, once, from the moment the layer's picture is there: a dialog's and a toast's pop. `onSetOff`: what starts in the same turn (its scrim). */
export function usePopOnFrost(durationMs: number, curve: Curve = EASE, onSetOff?: () => void): { p: Animated.Value; gate: FrostGate | null; forget(): void } {
  const { gate, after, forget } = useFrostFirst(durationMs > 0);
  const p = useRef(new Animated.Value(durationMs === 0 ? 1 : 0)).current;
  useEffect(() => {
    if (durationMs > 0) after(() => { onSetOff?.(); run(p, 1, durationMs, curve); });
    else onSetOff?.();
    return () => p.stopAnimation();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one pop per mount: a later change of the plan replays nothing
  }, []);
  return { p, gate, forget };
}
