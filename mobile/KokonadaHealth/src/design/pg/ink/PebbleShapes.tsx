// The two bodies of the pebble as shapes round their own centre (prototype pebble() :412-418, clearGlass() :303-309). Every
// colour and stroke may be a plain value or a shared one: Pebble.tsx draws a still pebble with them (the share card), and
// LivePebble.tsx the one behind the screens, whose colours and size change on the UI thread. No motion lives here.
import React from 'react';
import { BackdropFilter, Blur, Circle, Group, Oval, Path, RadialGradient, TwoPointConicalGradient, rect, rrect, vec } from '@shopify/react-native-skia';
import type { SharedValue } from 'react-native-reanimated';
import type { Theme } from '../color/mood';
import { ELLIPSE, HALO, lensLook } from './pebbleModel';

/** A value, or one the UI thread changes. */
export type Live<T> = T | SharedValue<T>;

export type BodyShapeProps = {
  r: number;
  halo: { colors: Live<string[]>; blend: 'plus' | 'srcOver' };
  body: { colors: Live<string[]>; at: number[] };
  rim: { color: string; width: Live<number> };
};

/** The lit focus, in radii in the pebble's own frame (prototype:415), turned back into the ellipse's turned one. */
const FOCUS = { x: -0.3, y: -0.35, r: 0.1 };
const COS = Math.cos(-ELLIPSE.rotation);
const SIN = Math.sin(-ELLIPSE.rotation);

export function BodyShape({ r, halo, body, rim }: BodyShapeProps) {
  const h = r * ELLIPSE.ratio;
  const focus = vec((FOCUS.x * COS - FOCUS.y * SIN) * r, (FOCUS.x * SIN + FOCUS.y * COS) * r);
  return (
    <>
      <Circle cx={0} cy={0} r={2 * r} blendMode={halo.blend}>
        <RadialGradient c={vec(0, 0)} r={HALO.outerRadii * r} colors={halo.colors} positions={[HALO.innerRatio, 1]} />
      </Circle>
      <Group transform={[{ rotate: ELLIPSE.rotation }]}>
        <Oval x={-r} y={-h} width={2 * r} height={2 * h}>
          <TwoPointConicalGradient start={focus} startR={FOCUS.r * r} end={vec(0, 0)} endR={r} colors={body.colors} positions={body.at} />
        </Oval>
        <Oval x={-r} y={-h} width={2 * r} height={2 * h} style="stroke" strokeWidth={rim.width} color={rim.color} />
      </Group>
    </>
  );
}

export type LensShapeProps = {
  r: number;
  theme: Theme;
  /** The rim's and the glint's line widths. */
  rim: Live<number>;
  glint: Live<number>;
  /** What shows through the lens, clipped to it, or `blur` of whatever the canvas already holds, or nothing. */
  through?: React.ReactNode;
  blur?: boolean;
};

export function LensShape({ r, theme, rim, glint, through, blur = false }: LensShapeProps) {
  const look = lensLook(theme);
  const clip = rrect(rect(-r, -r, 2 * r, 2 * r), r, r);
  const glintR = look.glint.radius * r;
  const arc = `M ${glintR * Math.cos(look.glint.from)} ${glintR * Math.sin(look.glint.from)} A ${glintR} ${glintR} 0 0 1 ${glintR * Math.cos(look.glint.to)} ${glintR * Math.sin(look.glint.to)}`;
  return (
    <>
      <Group transform={[{ translateY: r * 1.05 }, { scaleY: 0.18 }]}>
        <Circle cx={0} cy={0} r={0.8 * r}>
          <RadialGradient c={vec(0, 0)} r={0.8 * r} colors={[look.contactShadow, look.contactShadowFade]} />
        </Circle>
      </Group>
      <Group clip={clip}>
        {through ?? (blur ? <BackdropFilter filter={<Blur blur={look.backdropBlurDp} />} /> : null)}
        <Circle cx={0} cy={0} r={r}>
          <RadialGradient c={vec(0, 0)} r={r} colors={[...look.shade.colors]} positions={[...look.shade.at]} />
        </Circle>
      </Group>
      <Circle cx={0} cy={0} r={r} style="stroke" strokeWidth={rim} color={look.rim.color} />
      <Group transform={[{ translateX: look.highlight.dx * r }, { translateY: look.highlight.dy * r }, { rotate: look.highlight.rotation }, { scaleY: look.highlight.squash }]}>
        <Circle cx={0} cy={0} r={look.highlight.radius * r}>
          <RadialGradient c={vec(0, 0)} r={look.highlight.radius * r} colors={[...look.highlight.colors]} />
        </Circle>
      </Group>
      <Path path={arc} style="stroke" strokeWidth={glint} strokeCap="round" color={look.glint.color} />
    </>
  );
}
