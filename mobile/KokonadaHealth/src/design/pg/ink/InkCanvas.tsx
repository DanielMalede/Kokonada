// The one Skia canvas behind a screen: the ground, the ink, the dimmed quiet bands, the pebble, and the glass drawn over
// whatever is behind each registered panel (OPEN-21: blur 18 and saturate 1.3 in the same canvas as the ink, so there is
// something to blur). With blur off (battery saver) the glass layer draws nothing and the panels keep their fallback fill.
import React from 'react';
import { StyleSheet } from 'react-native';
import { BackdropFilter, Blur, Canvas, Circle, ColorMatrix, Fill, Group, LinearGradient, RadialGradient, RoundedRect, rect, rrect, vec, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { rgbaString } from '../color/colour';
import type { Palette, Theme } from '../color/mood';
import { glassSpec, saturateMatrix, type GlassRect } from '../glass/glassModel';
import { PEBBLE } from '../tokens/pebble.generated';
import { InkField } from './InkField';
import { inkBlobs, quietAlpha, quietBandStops } from './inkModel';
import { Pebble } from './Pebble';
import { VIGNETTE_BLACK } from './pebbleColours';

export type PebbleDraw = { cx: number; cy: number; r: number; opacity: number };

/** The shader field: its compiled effect, how fast it turns and the layer's opacity. Null draws the three-blob fallback. */
export type FieldDraw = { effect: SkRuntimeEffect; speed: number; opacity: number };

export type InkCanvasProps = {
  width: number;
  height: number;
  theme: Theme;
  palette: Palette;
  /** The shader field, or null for the blob fallback (the shader could not be compiled). */
  field: FieldDraw | null;
  /** An entry screen: its bands are dimmed only as far as the neutral ink needs. */
  entry: boolean;
  /** How much colour the pebble wears, 0..1; 0 is the clear lens. */
  mk: number;
  /** The pebble's 6 s breath; false under reduced motion. */
  breathing: boolean;
  /** The blob fallback's time in ms (see useInkClock); 0 and still when frozen. */
  tMs: number;
  frozen: boolean;
  pebble: PebbleDraw | null;
  glass: ReadonlyArray<GlassRect & { id: string }>;
  /** False in low-power mode: no backdrop blur is drawn. */
  blur: boolean;
};

/** The night vignette (prototype vign :301): clear to 360, black at 30% by 700, in the 844 high frame. */
const VIGNETTE_INNER = 360;
const VIGNETTE_OUTER = 700;
const BASE_HEIGHT = PEBBLE.layout.baseScreen.heightDp;
const BLOB_BLUR_RATIO = 0.16;
const GLASS_ANGLE_RATIO = 0.5;

export function InkCanvas({ width, height, theme, palette, field, entry, mk, breathing, tMs, frozen, pebble, glass, blur }: InkCanvasProps) {
  const t = PEBBLE.themes[theme];
  const blobs = field ? [] : inkBlobs({ palette, theme, width, height, tMs, frozen });
  const qa = quietAlpha(theme, entry ? 'entry' : 'mood');
  const bands = quietBandStops(height, qa);
  const ground = rgbaString(t.ground);
  const env = { t, blur };
  return (
    <Canvas style={styles.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Fill color={ground} />
      {field ? <InkField effect={field.effect} width={width} height={height} theme={theme} palette={palette} pebble={pebble && pebble.r > 3 ? pebble : null} opacity={field.opacity} speed={field.speed} /> : null}
      {blobs.map((b) => (
        <Circle key={b.slot} cx={b.cx} cy={b.cy} r={b.r}>
          <RadialGradient c={vec(b.cx, b.cy)} r={b.r} colors={[b.color, rgbaString({ hex: b.hex, alpha: 0 })]} />
          <Blur blur={b.r * BLOB_BLUR_RATIO} />
        </Circle>
      ))}
      {qa > 0 ? bands.map((band, i) => (
        <RoundedRect key={i} x={0} y={band.from} width={width} height={band.to - band.from} r={0}>
          <LinearGradient start={vec(0, band.from)} end={vec(0, band.to)} colors={band.alphas.map((alpha) => rgbaString({ hex: t.ground.hex, alpha }))} positions={band.positions} />
        </RoundedRect>
      )) : null}
      {pebble && pebble.r > 3 ? <Pebble cx={pebble.cx} cy={pebble.cy} r={pebble.r} theme={theme} palette={palette} mk={mk} breathing={breathing} blur={blur} /> : null}
      {theme === 'night' ? (
        <Fill>
          <RadialGradient c={vec(width / 2, height / 2)} r={VIGNETTE_OUTER * (height / BASE_HEIGHT)} colors={[rgbaString({ hex: VIGNETTE_BLACK, alpha: 0 }), rgbaString({ hex: VIGNETTE_BLACK, alpha: 0.3 })]} positions={[VIGNETTE_INNER / VIGNETTE_OUTER, 1]} />
        </Fill>
      ) : null}
      {blur ? glass.map((g) => <GlassSheen key={g.id} g={g} env={env} />) : null}
    </Canvas>
  );
}

/** One panel's glass: the backdrop blurred and saturated inside its rounded rectangle, then the ground scrim that keeps text at 4.5:1 over the brightest ink, then the base colour, then the sheen gradient on top (a gradient over a colour, as the prototype stacks them). */
function GlassSheen({ g, env }: { g: GlassRect & { id: string }; env: Parameters<typeof glassSpec>[0] }) {
  const spec = glassSpec(env, g.usage);
  if (spec.kind !== 'blur') return null;
  const fill = spec.fill as { gradient?: { from: { hex: string; alpha?: number }; to: { hex: string; alpha?: number }; angleDeg: number }; base?: { hex: string; alpha?: number } };
  const clip = rrect(rect(g.x, g.y, g.width, g.height), g.radius, g.radius);
  return (
    <Group clip={clip}>
      <BackdropFilter filter={<Blur blur={spec.blurDp}><ColorMatrix matrix={saturateMatrix(spec.saturate)} /></Blur>} />
      {(spec.scrim.alpha ?? 0) > 0 ? <RoundedRect x={g.x} y={g.y} width={g.width} height={g.height} r={g.radius} color={rgbaString(spec.scrim)} /> : null}
      {fill.base ? <RoundedRect x={g.x} y={g.y} width={g.width} height={g.height} r={g.radius} color={rgbaString(fill.base)} /> : null}
      {fill.gradient ? (
        <RoundedRect x={g.x} y={g.y} width={g.width} height={g.height} r={g.radius}>
          <LinearGradient start={vec(g.x, g.y)} end={vec(g.x + g.width * GLASS_ANGLE_RATIO, g.y + g.height)} colors={[rgbaString(fill.gradient.from), rgbaString(fill.gradient.to)]} />
        </RoundedRect>
      ) : null}
    </Group>
  );
}

const styles = StyleSheet.create({ fill: StyleSheet.absoluteFill });

