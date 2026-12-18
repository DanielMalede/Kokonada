// A glass panel: a tile, the secondary CTA, the tab bar, a sheet, a dialog. A tile registers its rectangle with the surface's
// glass registry, so the ink canvas can draw the blurred backdrop behind it (and measures again whenever the list it is in
// scrolls or its layout changes); a sheet, a dialog and the tab bar never use the canvas, they paint their own sheet fill.
// When blur is off it is a plain View with the fallback fill (T-20); so it is until the surface has accepted the tile (before its
// first measurement, with no surface, or when the surface refuses it), because only an accepted tile is drawn by the canvas.
import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { glassLook, overlayLook } from '../components/glassStyle';
import { usePG } from '../theme/PGProvider';
import { glassSpec, type GlassRect, type GlassUsage } from './glassModel';

/** Where a tile reports its rectangle. `set` says whether the surface took it: only a tile it took is drawn by the canvas. */
export type GlassSink = { set(id: string, rect: GlassRect): boolean; remove(id: string): void; origin(): { x: number; y: number } };
export const GlassSinkContext = createContext<GlassSink | null>(null);

/** A scroll signal: a list in the surface tells the tiles in it that they moved. */
export type GlassScrollBus = { subscribe(listener: () => void): () => void };
export const GlassScrollContext = createContext<GlassScrollBus | null>(null);
/** What a list calls when it scrolls (the surface provides it): every tile in the surface measures again. */
export const GlassScrollNotifyContext = createContext<(() => void) | null>(null);

/** The props a ScrollView in a screen spreads, so the glass tiles in it follow the scroll: <ScrollView {...useGlassScroll()} />. */
export function useGlassScroll(): { onScroll: () => void; scrollEventThrottle: number } {
  const notify = useContext(GlassScrollNotifyContext);
  return { onScroll: notify ?? (() => undefined), scrollEventThrottle: SCROLL_THROTTLE_MS };
}
const SCROLL_THROTTLE_MS = 16;

export type GlassPanelProps = {
  usage: GlassUsage;
  radius: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
};

export function GlassPanel({ usage, radius, style, testID, children }: GlassPanelProps) {
  const env = usePG();
  const spec = glassSpec(env, usage);
  const sink = useContext(GlassSinkContext);
  const scroll = useContext(GlassScrollContext);
  const id = useId();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const size = useRef<{ width: number; height: number } | null>(null);
  const registers = spec.kind === 'blur';
  const [accepted, setAccepted] = useState(false);

  const measure = useCallback(() => {
    const node = ref.current;
    const last = size.current;
    if (!sink || !registers || !last || !node || typeof node.measureInWindow !== 'function') return;
    node.measureInWindow((x, y) => {
      const o = sink.origin();
      setAccepted(sink.set(id, { x: x - o.x, y: y - o.y, width: last.width, height: last.height, radius, usage }) === true);
    });
  }, [sink, registers, id, radius, usage]);

  useEffect(() => () => sink?.remove(id), [sink, id]);
  // A panel in a list moves when the list scrolls: measure again on every signal.
  useEffect(() => (registers && scroll ? scroll.subscribe(measure) : undefined), [registers, scroll, measure]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    size.current = { width, height };
    measure();
  };

  // A tile the canvas draws: the canvas paints the fill, the View only the border and its children. Any other tile keeps the
  // fallback fill. An overlay: its own sheet fill.
  const drawnByCanvas = registers && accepted;
  const look = spec.kind === 'solid' ? overlayLook(env, radius) : glassLook(drawnByCanvas ? env : { t: env.t, blur: false }, radius);
  return (
    <View
      ref={ref}
      testID={testID}
      onLayout={onLayout}
      style={[
        look,
        drawnByCanvas ? { backgroundColor: 'transparent' } : null,
        env.theme === 'night' ? shadowFor(env.t.glass.shadow) : null,
        styles.clip,
        style,
      ]}
    >
      {children}
    </View>
  );
}

function shadowFor(s: { color: { hex: string; alpha?: number }; offsetX: number; offsetY: number; blur: number }): ViewStyle {
  return { shadowColor: rgbaString({ hex: s.color.hex }), shadowOpacity: s.color.alpha ?? 1, shadowOffset: { width: s.offsetX, height: s.offsetY }, shadowRadius: s.blur / 2 };
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
