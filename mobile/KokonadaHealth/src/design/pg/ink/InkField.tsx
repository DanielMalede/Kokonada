// The ink field on screen: the shader's frame at 82 by 178 cells, drawn once per step on the UI thread and upscaled over
// the canvas with a linear filter (the prototype's blur(6px) over its upscaled cells). At night the layer adds to the
// ground ('plus', the prototype's 'lighter'); by day it lies over it. Nothing here runs on the JS thread once mounted:
// the phase is grown by the frame callback and the image rebuilt by a derived value, so no React state ticks at 30 fps.
import React, { useEffect } from 'react';
import { FilterMode, Image, MipmapMode, Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import type { Palette, Theme } from '../color/mood';
import { renderInkImage, type InkSkia } from './inkEffect';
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
  const state = useSharedValue({ phase: 0, pendingMs: 0 });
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
    state.value = advanceInkPhase(state.value, info.timeSincePreviousFrame ?? 0, speedValue.value);
  }, speed > 0);
  useEffect(() => {
    frame.setActive(speed > 0);
  }, [frame, speed]);
  const image = useDerivedValue(() => {
    const u = params.value.slice();
    u[TT_INDEX] = state.value.phase;
    return renderInkImage(skia, effect, u, INK_CELLS.width, INK_CELLS.height);
  }, [params, state, effect, skia]);
  return <Image image={image} x={0} y={0} width={width} height={height} fit="fill" sampling={SAMPLING} blendMode={dark ? 'plus' : 'srcOver'} opacity={opacity} />;
}
