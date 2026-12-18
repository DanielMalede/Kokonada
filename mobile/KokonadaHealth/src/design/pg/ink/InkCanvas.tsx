// The one Skia canvas behind a screen: the ground, the ink, the dimmed quiet bands, the pebble, and the glass drawn over
// whatever is behind each registered panel (OPEN-21: blur 18 and saturate 1.3 in the same canvas as the ink, so there is
// something to blur). With blur off (battery saver) the glass layer draws nothing and the panels keep their fallback fill.
import React from 'react';
import { StyleSheet } from 'react-native';
import { BackdropFilter, Blur, Canvas, Circle, ColorMatrix, Fill, Group, LinearGradient, RadialGradient, RoundedRect, rect, rrect, vec } from '@shopify/react-native-skia';
import { rgbaString } from '../color/colour';
import type { Palette, Theme } from '../color/mood';
import { glassSpec, saturateMatrix, type GlassRect } from '../glass/glassModel';
import { PEBBLE } from '../tokens/pebble.generated';
import { inkBlobs, quietBands } from './inkModel';

export type PebbleDraw = { cx: number; cy: number; r: number; opacity: number };

export type InkCanvasProps = {
  width: number;
  height: number;
  theme: Theme;
  palette: Palette;
  /** The time in ms (see useInkClock); 0 and still when frozen. */
  tMs: number;
  frozen: boolean;
  pebble: PebbleDraw | null;
  glass: ReadonlyArray<GlassRect & { id: string }>;
  /** False in low-power mode: no backdrop blur is drawn. */
  blur: boolean;
};

const BLOB_BLUR_RATIO = 0.16;
const GLASS_ANGLE_RATIO = 0.5;

export function InkCanvas({ width, height, theme, palette, tMs, frozen, pebble, glass, blur }: InkCanvasProps) {
  const t = PEBBLE.themes[theme];
  const blobs = inkBlobs({ palette, theme, width, height, tMs, frozen });
  const bands = quietBands(height);
  const ground = rgbaString(t.ground);
  const env = { t, blur };
  return (
    <Canvas style={styles.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Fill color={ground} />
      {blobs.map((b) => (
        <Circle key={b.slot} cx={b.cx} cy={b.cy} r={b.r}>
          <RadialGradient c={vec(b.cx, b.cy)} r={b.r} colors={[b.color, rgbaString({ hex: b.hex, alpha: 0 })]} />
          <Blur blur={b.r * BLOB_BLUR_RATIO} />
        </Circle>
      ))}
      {bands.map((band, i) => (
        <RoundedRect key={i} x={0} y={band.from} width={width} height={band.to - band.from} r={0}>
          <LinearGradient
            start={vec(0, band.from)}
            end={vec(0, band.to)}
            colors={i === 0 ? [rgbaString({ hex: t.ground.hex, alpha: 0.5 }), rgbaString({ hex: t.ground.hex, alpha: 0 })] : [rgbaString({ hex: t.ground.hex, alpha: 0 }), rgbaString({ hex: t.ground.hex, alpha: 0.5 })]}
          />
        </RoundedRect>
      ))}
      {pebble ? (
        <Group opacity={pebble.opacity}>
          <Circle cx={pebble.cx} cy={pebble.cy} r={pebble.r}>
            <RadialGradient c={vec(pebble.cx - pebble.r * 0.3, pebble.cy - pebble.r * 0.35)} r={pebble.r * 1.4} colors={[palette.a, palette.p, palette.s]} positions={[0, 0.55, 1]} />
          </Circle>
        </Group>
      ) : null}
      {blur ? glass.map((g) => <GlassSheen key={g.id} g={g} env={env} />) : null}
    </Canvas>
  );
}

/** One panel's glass: the backdrop blurred and saturated inside its rounded rectangle, then the base colour, then the sheen gradient on top (a gradient over a colour, as the prototype stacks them). */
function GlassSheen({ g, env }: { g: GlassRect & { id: string }; env: Parameters<typeof glassSpec>[0] }) {
  const spec = glassSpec(env, g.usage);
  if (spec.kind !== 'blur') return null;
  const fill = spec.fill as { gradient?: { from: { hex: string; alpha?: number }; to: { hex: string; alpha?: number }; angleDeg: number }; base?: { hex: string; alpha?: number } };
  const clip = rrect(rect(g.x, g.y, g.width, g.height), g.radius, g.radius);
  return (
    <Group clip={clip}>
      <BackdropFilter filter={<Blur blur={spec.blurDp}><ColorMatrix matrix={saturateMatrix(spec.saturate)} /></Blur>} />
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

