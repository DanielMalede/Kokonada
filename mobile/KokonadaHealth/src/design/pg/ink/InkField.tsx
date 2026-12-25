// The ink field on screen: the shader's frame at 82 by 178 cells, drawn once per step on the UI thread and upscaled over
// the canvas with a linear filter (the prototype's blur(6px) over it is the phone trial FIELD_BLUR). At night the layer adds to the
// ground ('plus', the prototype's 'lighter'); by day it lies over it. Nothing here runs on the JS thread once mounted:
// the phase is grown by the frame callback and the image rebuilt by a derived value, so no React state ticks at 30 fps.
// The derived value reads only the phase, a number assigned on the 30 fps steps alone; the time left over between steps lives in a
// shared value the derived value never reads, so a 60 Hz display wakes it 30 times a second, not 60. In the living scene the phase is
// stepped by the scene's one clock (useInkLive.ts) and this file runs none of its own (UI-1067).
// One offscreen surface, made by the first draw on the UI thread, serves every frame. The derived value's very first run is on
// the JS thread, while the component renders; it draws a still picture in memory and touches no GPU (UI-954).
import React, { useCallback, useEffect, useMemo } from 'react';
import { FilterMode, Group, Image, MipmapMode, Skia, type SkImage, type SkRuntimeEffect, type SkSurface } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useSharedValue, type FrameInfo } from 'react-native-reanimated';
import type { Palette, Theme } from '../color/mood';
import { cellBlur, onUIThread, renderInkImage, renderInkStill, type InkSkia, type SurfaceHolder } from './inkEffect';
import { advanceInkPhase } from './inkPhase';
import type { Live } from './PebbleShapes';
import { INK_CELLS, inkUniforms, packInkUniforms } from './inkShader';
import { FIELD_BLUR } from './phoneTrials';
import type { InkLive } from './useInkLive';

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
  /** The living scene: the ring's place, the colours and the opacity are read from it on the UI thread, and the props of the same name are only the first frame. */
  live?: InkLive;
  /** Draws what lies over the field; it is handed the same frame of the field, to show again through the lens at `strength`. */
  over?: (again: (strength: number) => React.ReactNode) => React.ReactNode;
  /** The phone trial FIELD_BLUR (phoneTrials.ts); a test sets it by hand. */
  blurred?: boolean;
  /** A test's Skia; the real one by default. */
  skia?: InkSkia;
};

export function InkField({ effect, width, height, theme, palette, pebble, opacity, speed, live, over, blurred = FIELD_BLUR, skia = Skia as unknown as InkSkia }: InkFieldProps) {
  const dark = theme === 'night';
  const args = { width, height, cx: pebble?.cx ?? width / 2, cy: pebble?.cy ?? height / 2, r: pebble?.r ?? 0, tt: 0, dark, palette };
  const params = useSharedValue<number[]>(inkUniforms(args));
  const ownPhase = useSharedValue(0);
  const pendingMs = useSharedValue(0);
  const surface = useSharedValue<SkSurface | null>(null);
  const drawn = useSharedValue<SkImage[]>([]);
  const ownSpeed = useSharedValue(speed);
  const phase = live ? live.ink : ownPhase;
  const speedValue = live ? live.speed : ownSpeed;
  // Named one by one: a worklet that says `live.place` captures all of `live`, and would wake for its every value.
  const livePlace = live?.place;
  const liveLook = live?.look;
  const { p, s, a } = palette;
  useEffect(() => {
    params.value = inkUniforms({ width, height, cx: pebble?.cx ?? width / 2, cy: pebble?.cy ?? height / 2, r: pebble?.r ?? 0, tt: 0, dark, palette: { p, s, a } });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the pebble is read by its numbers
  }, [width, height, pebble?.cx, pebble?.cy, pebble?.r, dark, p, s, a]);
  useEffect(() => {
    speedValue.value = speed;
  }, [speed, speedValue]);
  const step = useCallback((info: FrameInfo) => {
    'worklet';
    const next = advanceInkPhase({ phase: phase.value, pendingMs: pendingMs.value }, info.timeSincePreviousFrame ?? 0, speedValue.value);
    pendingMs.value = next.pendingMs;
    if (next.phase !== phase.value) phase.value = next.phase;
  }, [pendingMs, phase, speedValue]);
  const frame = useFrameCallback(step, !live && speed > 0);
  useEffect(() => {
    frame.setActive(!live && speed > 0);
  }, [frame, live, speed]);
  const soften = useMemo(() => (blurred ? cellBlur(skia, width, height) : undefined), [blurred, skia, width, height]);
  const image = useDerivedValue(() => {
    let u: number[];
    if (livePlace && liveLook) {
      const at = livePlace.value;
      u = packInkUniforms(width, height, at.x, at.y, at.r, phase.value, dark, liveLook.value.rgb);
    } else {
      u = params.value.slice();
      u[TT_INDEX] = phase.value;
    }
    if (!onUIThread()) return renderInkStill(skia, effect, u, INK_CELLS.width, INK_CELLS.height, soften);
    return renderInkImage(skia, effect, u, INK_CELLS.width, INK_CELLS.height, surface as SurfaceHolder, soften, drawn);
  });
  const strength = live ? live.opacity : opacity;
  const frameOfField = (key: string, at: Live<number>) => <Image key={key} image={image} x={0} y={0} width={width} height={height} fit="fill" sampling={SAMPLING} blendMode={dark ? 'plus' : 'srcOver'} opacity={at} />;
  return (
    <>
      {frameOfField('field', strength)}
      {over?.((weight) => <Group opacity={weight}>{frameOfField('again', strength)}</Group>)}
    </>
  );
}
