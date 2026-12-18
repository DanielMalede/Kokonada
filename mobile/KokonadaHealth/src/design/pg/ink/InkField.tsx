// The ink field on screen: the shader's frame at 82 by 178 cells, drawn once per step on the UI thread and upscaled over
// the canvas with a linear filter (the prototype's blur(6px) over its upscaled cells). At night the layer adds to the
// ground ('plus', the prototype's 'lighter'); by day it lies over it. Nothing here runs on the JS thread once mounted:
// the phase is grown by the frame callback and the image rebuilt by a derived value, so no React state ticks at 30 fps.
// The derived value reads only the phase, a number the frame callback assigns on the 30 fps steps alone; the time left over
// between steps lives in a shared value the derived value never reads, so a 60 Hz display wakes it 30 times a second, not 60.
// One offscreen surface, made on the first draw, serves every frame.
import React, { useEffect } from 'react';
import { FilterMode, Image, MipmapMode, Skia, type SkRuntimeEffect, type SkSurface } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import type { Palette, Theme } from '../color/mood';
import { renderInkImage, type InkSkia, type SurfaceHolder } from './inkEffect';
import { advanceInkPhase } from './inkPhase';
import { INK_CELLS, inkUniforms } from './inkShader';

/** Where the tt phase sits in the packed uniforms (inkUniforms: cell(2) centre(2) ro floorA tt dark ...). */
const TT_INDEX = 6;
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None } as const;

export type InkFieldProps = {
  effect: SkRuntimeEffect;
  width: number;
  height: number;
  theme: Theme;
  palette: Palette;
  /** The pebble's centre and radius in dp, or null: the ring around it stays clear of ink. */
  pebble: { cx: number; cy: number; r: number } | null;
  /** The layer's opacity (inkOpacity). */
  opacity: number;
  /** How fast the field turns, from inkSpeed: 0 holds one still frame and wakes nothing. */
  speed: number;
  /** A test's Skia; the real one by default. */
  skia?: InkSkia;
};

export function InkField({ effect, width, height, theme, palette, pebble, opacity, speed, skia = Skia as unknown as InkSkia }: InkFieldProps) {
  const dark = theme === 'night';
  const args = { width, height, cx: pebble?.cx ?? width / 2, cy: pebble?.cy ?? height / 2, r: pebble?.r ?? 0, tt: 0, dark, palette };
  const params = useSharedValue<number[]>(inkUniforms(args));
  const phase = useSharedValue(0);
  const pendingMs = useSharedValue(0);
  const surface = useSharedValue<SkSurface | null>(null);
  const speedValue = useSharedValue(speed);
  const { p, s, a } = palette;
  useEffect(() => {
    params.value = inkUniforms({ width, height, cx: pebble?.cx ?? width / 2, cy: pebble?.cy ?? height / 2, r: pebble?.r ?? 0, tt: 0, dark, palette: { p, s, a } });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the pebble is read by its numbers
  }, [width, height, pebble?.cx, pebble?.cy, pebble?.r, dark, p, s, a]);
  useEffect(() => {
    speedValue.value = speed;
  }, [speed, speedValue]);
  const frame = useFrameCallback((info) => {
    'worklet';
    const next = advanceInkPhase({ phase: phase.value, pendingMs: pendingMs.value }, info.timeSincePreviousFrame ?? 0, speedValue.value);
    pendingMs.value = next.pendingMs;
    if (next.phase !== phase.value) phase.value = next.phase;
  }, speed > 0);
  useEffect(() => {
    frame.setActive(speed > 0);
  }, [frame, speed]);
  const image = useDerivedValue(() => {
    const u = params.value.slice();
    u[TT_INDEX] = phase.value;
    return renderInkImage(skia, effect, u, INK_CELLS.width, INK_CELLS.height, surface as SurfaceHolder);
  }, [params, phase, surface, effect, skia]);
  return <Image image={image} x={0} y={0} width={width} height={height} fit="fill" sampling={SAMPLING} blendMode={dark ? 'plus' : 'srcOver'} opacity={opacity} />;
}
