// The surface's own frame as a context, in a module of its own so a screen that must draw with nothing else loaded (the crash
// screen) can read it without pulling in the canvas, the glass and Skia. ScreenSurface re-exports all three names.
import { createContext, useContext } from 'react';
import type { Placement } from '../ink/useInkClock';

/** The surface's own frame and where it puts this screen's pebble: a screen that lays itself out round the pebble (the board)
 *  reads this, never the window, whose height on an edge-to-edge Android leaves out the navigation bar. */
export type SurfaceFrame = { width: number; height: number; place: Placement };
export const SurfaceFrameContext = createContext<SurfaceFrame | null>(null);
export const useSurfaceFrame = (): SurfaceFrame | null => useContext(SurfaceFrameContext);
