// What a screen tells the ink behind it: a tap that blooms, the taps to draw on the pebble, the genesis running. The canvas is
// drawn by the surface, far from the screens, so these go through one small channel instead of props through the root.
// Screens call the hooks and `inkTapBloom`; only InkCanvas listens. No body signal has a way in (DEC-207).
import { useEffect } from 'react';

/** A point on the plate: x pleasant, y more energy, each -1..1 inside the unit circle (the store's Tap). */
export type InkPoint = { readonly x: number; readonly y: number };
export type InkBloom = { readonly id: number; readonly at: InkPoint; readonly mood: InkPoint };
export type InkSignals = {
  /** The taps drawn on the pebble, or empty. */
  readonly beads: readonly InkPoint[];
  /** The last bloom asked for, or null. */
  readonly bloom: InkBloom | null;
  /** Counts the geneses started; 0 when none runs. */
  readonly genesis: number;
  /** How high, in dp from the bottom edge, an open layer hides everything behind it; 0 when none does. */
  readonly cover: number;
};

const NONE: InkSignals = { beads: [], bloom: null, genesis: 0, cover: 0 };
let now: InkSignals = NONE;
let ids = 0;
const listeners = new Set<() => void>();
/** The layers that hide the ink now, each with its height. */
const hiding = new Set<{ readonly heightDp: number }>();
const tell = (next: Partial<InkSignals>) => { now = { ...now, ...next }; listeners.forEach((l) => l()); };

export const inkSignals = {
  read: (): InkSignals => now,
  subscribe(listener: () => void): () => void { listeners.add(listener); return () => { listeners.delete(listener); }; },
  /** A test starts from nothing. */
  reset(): void { hiding.clear(); tell(NONE); },
};

/** The plate holds this many taps; the oldest goes first (prototype:788). */
const MAX_TAPS = 3;

/**
 * The tap bloom (prototype:788): call it in the plate's onTap, before the store takes the tap. `at` is the tap, `before` the
 * taps already on the plate; the bloom wears the mood of all of them together.
 */
export function inkTapBloom(at: InkPoint, before: readonly InkPoint[]): void {
  if (Math.hypot(at.x, at.y) > 1) return;
  const taps = [...before, at].slice(-MAX_TAPS);
  const mean = taps.reduce((s, p) => ({ x: s.x + p.x / taps.length, y: s.y + p.y / taps.length }), { x: 0, y: 0 });
  ids += 1;
  tell({ bloom: { id: ids, at: { x: at.x, y: at.y }, mood: mean } });
}

/** The taps drawn on the pebble while this screen is up (prototype beadsDraw :419): glowing beads in the mood's colours. */
export function useInkBeads(taps: readonly InkPoint[]): void {
  const key = taps.map((p) => `${p.x},${p.y}`).join(' ');
  useEffect(() => {
    tell({ beads: taps.map((p) => ({ x: p.x, y: p.y })) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the taps are read by their numbers
  }, [key]);
  useEffect(() => () => tell({ beads: [] }), []);
}

/** The genesis (prototype:405): the pebble swells and sends out a ring from the moment `running` turns true. */
export function useInkGenesis(running: boolean): void {
  useEffect(() => {
    if (!running) return undefined;
    ids += 1;
    tell({ genesis: ids });
    return () => tell({ genesis: 0 });
  }, [running]);
}

/**
 * A layer through and beside which nothing of the ink is seen says how high it stands (UI-1069): when that is the whole canvas the
 * scene holds still, and goes on when the layer leaves. 0: something is in sight, a strip or a corner, so the ink lives on as the prototype's does.
 */
export function useInkCover(heightDp: number): void {
  useEffect(() => {
    if (heightDp <= 0) return undefined;
    const layer = { heightDp };
    const highest = () => Math.max(0, ...[...hiding].map((l) => l.heightDp));
    hiding.add(layer);
    tell({ cover: highest() });
    return () => { hiding.delete(layer); tell({ cover: highest() }); };
  }, [heightDp]);
}
