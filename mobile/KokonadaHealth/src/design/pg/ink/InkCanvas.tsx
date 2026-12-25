// The one Skia canvas behind a screen: the ground, the ink, the dimmed quiet bands, the pebble, and the glass drawn over
// whatever is behind each registered panel (OPEN-21: blur 18 and saturate 1.3 in the same canvas as the ink, so there is
// something to blur). With blur off (battery saver) nothing is blurred: the glass layer only holds the light behind text down.
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Blur, Canvas, Circle, Fill, Group, LinearGradient, Paint, RadialGradient, RoundedRect, vec, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { rgbaString } from '../color/colour';
import type { Palette, Theme } from '../color/mood';
import type { MoodTarget } from '../color/moodField';
import { GlassLayer } from '../glass/GlassLayer';
import type { GlassRect } from '../glass/glassModel';
import { PEBBLE } from '../tokens/pebble.generated';
import { InkField } from './InkField';
import { inkBlobs, quietAlpha, quietBandStops } from './inkModel';
import { inkSignals } from './inkSignals';
import { GenesisRing, TapBeads, TapBlooms } from './LiveLayers';
import { LivePebble } from './LivePebble';
import { VIGNETTE_BLACK } from './pebbleColours';
import { useInkLive } from './useInkLive';

export type PebbleDraw = { cx: number; cy: number; r: number; opacity: number };

/** The shader field: its compiled effect, how fast it turns and the layer's opacity. Null draws the three-blob fallback. */
export type FieldDraw = { effect: SkRuntimeEffect; speed: number; opacity: number };

/** Where the scene is going: the canvas makes the glide and the colour change itself, on the UI thread. */
export type InkSceneTarget = {
  /** The screen's own placement, also when it has no pebble (r 0): the field's strength and the way the pebble leaves come from it. */
  place: PebbleDraw;
  mood: MoodTarget;
};

export type InkCanvasProps = {
  /** With it `palette`, `mk`, `pebble` and the field's opacity are read only where there is no scene; without it they are drawn as they come. */
  scene?: InkSceneTarget;
  /** The person's own "living background" switch (prototype S.fieldOn :398, :400). Off: the field stands still and fainter; the pebble lives on. */
  fieldOn?: boolean;
  /** The phone's battery saver is on: a tap does not bloom (prototype:403), and a resting scene is drawn 15 times a second (UI-1068). */
  saver?: boolean;
  width: number;
  height: number;
  theme: Theme;
  palette: Palette;
  /** The shader field, or null for the blob fallback (the shader could not be compiled). */
  field: FieldDraw | null;
  /** An entry screen: its bands are dimmed only as far as the neutral ink needs. */
  entry: boolean;
  /** Where the screen's top text ends and its footer starts, on a phone where the bands follow them (UI-714). */
  quietTop?: number;
  quietBottom?: number;
  /** How much colour the pebble wears, 0..1; 0 is the clear lens. */
  mk: number;
  /** The pebble's 6 s breath; false under reduced motion. */
  breathing: boolean;
  /** The blob fallback's time in ms (see useInkClock); 0 and still when frozen. */
  tMs: number;
  frozen: boolean;
  pebble: PebbleDraw | null;
  glass: ReadonlyArray<GlassRect & { id: string }>;
  /** False in low-power mode: no backdrop blur is drawn, only the light ceiling behind the tiles. */
  blur: boolean;
};

/** The night vignette (prototype vign :301): clear to 360, black at 30% by 700, round (195, 400) in the 390 by 844 frame. */
const VIGNETTE_INNER = 360;
const VIGNETTE_OUTER = 700;
const VIGNETTE_Y = 400;
const BASE_HEIGHT = PEBBLE.layout.baseScreen.heightDp;
const BLOB_BLUR_RATIO = 0.16;
/** The plate's radius, the unit circle of a tap: the pebble's own, inside the plate's sizes (118 on a pebble of 124, prototype RI :235). */
const { minDiameterDp: PLATE_MIN, maxDiameterDp: PLATE_MAX } = PEBBLE.layout.plate;
const plateRadius = (r: number) => Math.min(PLATE_MAX, Math.max(PLATE_MIN, 2 * r)) / 2;

/** The taps a screen asks the canvas to draw. */
function useBeads() {
  const [beads, setBeads] = useState(() => inkSignals.read().beads);
  useEffect(() => {
    const hear = () => setBeads(inkSignals.read().beads);
    hear();
    return inkSignals.subscribe(hear);
  }, []);
  return beads;
}

const SCENE_ONLY: ReadonlySet<string> = new Set(['scene', 'field', 'palette', 'mk', 'pebble']);
const sameValues = (a: Record<string, unknown>, b: Record<string, unknown>): boolean => Object.keys({ ...a, ...b }).every((k) => a[k] === b[k]);

/**
 * Whether two sets of props draw the same canvas. With a scene and the shader, the colour, the pebble and the field's strength live
 * on the UI thread, so a palette on its way re-renders nothing here, only the field's speed does (UI-955); without either, every prop is drawn as it comes.
 */
export function sameCanvas(a: InkCanvasProps, b: InkCanvasProps): boolean {
  if (!a.scene || !b.scene || !a.field || !b.field) return sameValues(a, b);
  const keys = Object.keys({ ...a, ...b }) as (keyof InkCanvasProps)[];
  return keys.every((k) => SCENE_ONLY.has(k) || a[k] === b[k])
    && a.field.effect === b.field.effect && a.field.speed === b.field.speed
    && sameValues(a.scene.place, b.scene.place) && sameValues(a.scene.mood, b.scene.mood);
}

export function InkCanvas(props: InkCanvasProps) {
  return <DrawnCanvas {...props} />;
}

const DrawnCanvas = React.memo(function DrawnCanvas({ scene, fieldOn = true, saver = false, width, height, theme, palette, field, entry, quietTop, quietBottom, mk, breathing, tMs, frozen, pebble, glass, blur }: InkCanvasProps) {
  const t = PEBBLE.themes[theme];
  const blobs = field ? [] : inkBlobs({ palette, theme, width, height, tMs, frozen });
  const qa = quietAlpha(theme, entry ? 'entry' : 'mood');
  const bands = quietBandStops(height, qa, { topEnd: quietTop, bottomStart: quietBottom });
  const ground = rgbaString(t.ground);
  const at = scene ? scene.place : pebble;
  const place = { x: at?.cx ?? width / 2, y: at?.cy ?? height / 2, r: at?.r ?? 0, ink: scene ? scene.place.opacity : 1 };
  const plateR = plateRadius(place.r);
  const live = useInkLive({ theme, place, mood: scene ? scene.mood : null, palette, mk, opacity: field?.opacity ?? 0, fieldOn, animate: breathing, blooms: breathing && !frozen && !saver, saver, height, plateR });
  const beads = useBeads();
  const scale = Math.min(width / PEBBLE.layout.baseScreen.widthDp, height / BASE_HEIGHT);

  /** What lies over the field and under the pebble; it is drawn once on the screen and once more, turned over, inside the lens. */
  const behind = (
    <>
      <TapBlooms live={live} theme={theme} scale={scale} />
      {qa > 0 ? bands.map((band, i) => (
        <RoundedRect key={i} x={0} y={band.from} width={width} height={band.to - band.from} r={0}>
          <LinearGradient start={vec(0, band.from)} end={vec(0, band.to)} colors={band.alphas.map((alpha) => rgbaString({ hex: t.ground.hex, alpha }))} positions={band.positions} />
        </RoundedRect>
      )) : null}
    </>
  );
  const overField = (again: (strength: number) => React.ReactNode) => (
    <>
      {behind}
      <GenesisRing live={live} theme={theme} scale={scale} />
      <LivePebble live={live} theme={theme} through={(strength) => <>{again(strength)}{behind}</>} />
      {beads.length > 0 ? <TapBeads live={live} theme={theme} beads={beads} plateR={plateR} restY={place.y} /> : null}
    </>
  );
  const blobField = blobs.map((b) => (
    <Circle key={b.slot} cx={b.cx} cy={b.cy} r={b.r}>
      <RadialGradient c={vec(b.cx, b.cy)} r={b.r} colors={[b.color, rgbaString({ hex: b.hex, alpha: 0 })]} />
      <Blur blur={b.r * BLOB_BLUR_RATIO} />
    </Circle>
  ));
  return (
    <Canvas style={styles.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* MB-481: the whole scene draws into one offscreen layer, so each backdrop filter below reads that layer. Read straight
          from the window surface, near its edge, the owner's phone (Adreno 730) drew the screen tiled with bands of noise. */}
      <Group layer={<Paint />}>
      <Fill color={ground} />
      {field ? (
        <InkField effect={field.effect} width={width} height={height} theme={theme} palette={palette} pebble={pebble && pebble.r > 3 ? pebble : null} opacity={field.opacity} speed={fieldOn ? field.speed : 0} live={live} over={overField} />
      ) : <>{blobField}{overField(() => null)}</>}
      {theme === 'night' ? (
        <Fill>
          <RadialGradient c={vec(width / 2, VIGNETTE_Y * (height / BASE_HEIGHT))} r={VIGNETTE_OUTER * (height / BASE_HEIGHT)} colors={[rgbaString({ hex: VIGNETTE_BLACK, alpha: 0 }), rgbaString({ hex: VIGNETTE_BLACK, alpha: 0.3 })]} positions={[VIGNETTE_INNER / VIGNETTE_OUTER, 1]} />
        </Fill>
      ) : null}
      <GlassLayer tiles={glass} theme={theme} blur={blur} />
      </Group>
    </Canvas>
  );
}, sameCanvas);

const styles = StyleSheet.create({ fill: StyleSheet.absoluteFill });

