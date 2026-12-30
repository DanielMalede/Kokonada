// The pebble's room and the plate. The pebble itself is drawn by track 1's Pebble & Glass surface (PebbleRoot's
// ScreenSurface) where the contract places it for the screen (layout.pebblePlacement, the prototype's SCN table), in the
// surface's palette: neutral on the entry, legal and lock screens, the mood or the body word elsewhere (rule R-07). A screen
// keeps that band clear with PebbleSpace instead of drawing a second pebble.
// The plate turns a touch into a point in the unit circle: x = pleasant (right), y = more energy (up), always in physical
// coordinates (direction 'ltr': the dots are placed with left, which an RTL layout would mirror).
import React, { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { layout, rgba, stroke } from '../theme/pebble';
import { useUi } from './primitives';
import { placementFor, type PebblePlacement } from '../../design/pg/surface/screens';
import { SurfaceScreenContext } from './surfaceScreen';
import { GlassSinkContext } from '../../design/pg/glass/GlassPanel';
import { useSurfaceFrame, type SurfaceFrame } from '../../design/pg/surface/ScreenSurface';
import type { ScreenId } from '../../design/pg/surface/screens';
import { DOT_GLOW, WHITE } from '../../design/pg/components/paint';
import type { Tap } from '../../net/wire';

export { SurfaceScreenContext };

/** The room under a space that starts at `top` (window y): down to the bottom of the pebble and a gap. */
export function pebbleSpaceHeight(top: number, p: PebblePlacement, gap: number): number {
  if (p.r <= 0) return 0;
  return Math.max(0, Math.ceil(p.cy + p.r + gap - top));
}

type Measurable = {
  measureInWindow?: (cb: (x: number, y: number) => void) => void;
  measureLayout?: (root: unknown, ok: (x: number, y: number) => void, fail: () => void) => void;
};

/** Where the surface draws this screen's pebble: its own frame and settled place (which on Android include the navigation bar
 *  the window leaves out, and honour large text and the small-screen shrink); the window's numbers only outside a surface. */
export function spacePlacement(frame: SurfaceFrame | null, screen: ScreenId | null, win: { width: number; height: number }): PebblePlacement | null {
  if (frame) return frame.place;
  return screen ? placementFor(screen, win.width, win.height) : null;
}

/** What one measurement did: answered at once (the phone's new architecture does, inside a layout effect), not answered, or not asked yet
 *  because the surface's own view is not attached (a surface and its first screen mounted together; asked again after the commit). */
type Asked = 'answered' | 'silent' | 'early';

/**
 * Keeps the band of the surface's pebble clear: an empty spacer from where it sits down to `tail` under the pebble. It asks where it
 * starts before the first frame is drawn, against the surface's own view: that leaves out a transform, so a page still coming in
 * (10 dp low) gives the place it will rest at. Until it knows (and wherever it cannot measure) it takes no room and shows `fallback`
 * in the flow; inside a surface the fallback waits for the measurement, so it never flashes. `children` get the pebble's placement in
 * the spacer's own coordinates (the session plate sits on the pebble). The placement is the surface's own (useSurfaceFrame): on
 * Android the window leaves out the navigation bar the surface draws under. The window only without one.
 */
export function PebbleSpace({ children, fallback, tail = layout.gap }: { children?: (local: { cx: number; cy: number; r: number }) => React.ReactNode; fallback?: React.ReactNode; tail?: number }) {
  const screen = useContext(SurfaceScreenContext);
  const win = useWindowDimensions();
  const frame = useSurfaceFrame();
  const sink = useContext(GlassSinkContext);
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [silent, setSilent] = useState(false);
  const measure = useCallback((): Asked => {
    const node = ref.current as unknown as Measurable | null;
    if (!node) return 'silent';
    let asked: Asked = 'silent';
    const put = (x: number, y: number) => { asked = 'answered'; setAt((prev) => (prev && prev.x === x && prev.y === y ? prev : { x, y })); };
    const inWindow = () => node.measureInWindow?.((x, y) => { const o = sink?.origin() ?? { x: 0, y: 0 }; put(x - o.x, y - o.y); });
    const root = sink?.backdrop?.();
    if (root && node.measureLayout) node.measureLayout(root, put, inWindow);
    else if (sink?.backdrop) return 'early';
    else inWindow();
    return asked;
  }, [sink]);
  const early = useRef(false);
  useLayoutEffect(() => {
    const asked = measure();
    early.current = asked === 'early';
    if (asked === 'silent') setSilent(true);
  }, [measure]);
  // A surface and its first screen mounted in one commit: the surface's view is attached once the commit is done, so ask again then.
  useEffect(() => { if (early.current && measure() !== 'answered') setSilent(true); }, [measure]);
  const onLayout = useCallback(() => { measure(); }, [measure]);
  const p = spacePlacement(frame, screen, win);
  const height = at && p ? pebbleSpaceHeight(at.y, p, tail) : 0;
  const placed = !!(children && at && p && p.r > 0);
  const waits = !silent && frame !== null && p !== null && p.r > 0;
  return (
    <>
    {placed || waits ? null : fallback}
    <View ref={ref} testID="pebble-space" onLayout={onLayout} accessibilityElementsHidden={!children} importantForAccessibility={children ? 'auto' : 'no-hide-descendants'}
      style={{ height, alignSelf: 'stretch' }}>
      {placed && at && p ? children?.({ cx: p.cx - at.x, cy: p.cy - at.y, r: p.r }) : null}
    </View>
    </>
  );
}

/** Location inside a square plate of `size` → a unit-circle point. */
export function pointOf(locationX: number, locationY: number, size: number): Tap {
  const r = size / 2;
  return { x: (locationX - r) / r, y: (r - locationY) / r };
}

/** A press counts only inside the circle (:787): the corners of the square around it are not the plate. */
export const inPlate = (p: Tap): boolean => Math.hypot(p.x, p.y) <= 1;

const NO_LINE = 0;
/** `beads`: the ink's canvas draws the taps as glowing beads (useInkBeads), so the plate's own dots are there but not seen. */
export function Plate({ taps, onTap, label, hint, size = layout.plateMax, beads = false }: { taps: readonly Tap[]; onTap: (t: Tap) => void; label: string; /** Where the way without touch is (A11Y-04). */ hint?: string; size?: number; beads?: boolean }) {
  const { c } = useUi();
  const r = size / 2;
  return (
    // A button, not an adjustable (A11Y-04, UI-1121): TalkBack has no increment for it and a double tap has no point, so the hint
    // names the list, the way that works without touch.
    <Pressable testID="plate" accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}
      onPress={(e: GestureResponderEvent) => { const p = pointOf(e.nativeEvent.locationX, e.nativeEvent.locationY, size); if (inPlate(p)) onTap(p); }}
      style={{ direction: 'ltr', width: size, height: size, minWidth: layout.touchTargetMin, minHeight: layout.touchTargetMin, borderRadius: r, borderWidth: beads ? NO_LINE : stroke.hairline, borderColor: rgba(c.hairline), alignSelf: 'center' }}>
      {taps.map((t, i) => (
        <View key={`${i}-${t.x}-${t.y}`} testID="plate-dot"
          style={{ position: 'absolute', width: layout.dotSize, height: layout.dotSize, borderRadius: layout.dotSize / 2, backgroundColor: WHITE, boxShadow: DOT_GLOW, opacity: beads ? 0 : 1, left: r + t.x * r - layout.dotSize / 2, top: r - t.y * r - layout.dotSize / 2 }} />
      ))}
    </Pressable>
  );
}
