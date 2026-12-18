// The pebble as the canvas draws it (prototype pebble() :412-418, clearGlass() :303-309). With colour it is a halo, a slight
// ellipse shaded from a lit focus up and to the left, and a 1px rim line. Without colour (the entry and legal screens, a
// screen before any mood) it is a clear lens: the blurred canvas behind it inside the circle, an edge shade, a rim, a
// highlight and a glint over a soft contact shadow. The two cross-fade by the colour weight mk.
//
// The 6 s breath runs from Skia's own clock on the UI thread (a derived value feeding the group transform), so nothing in
// React ticks; under reduced motion no clock is read at all and the pebble holds still.
//
// Not drawn: the lens's flip and 1.35x magnification of what is behind it. The Skia the app ships has no matrix image
// filter to put in a BackdropFilter, so the lens blurs the backdrop and does not refract it.
import React from 'react';
import { BackdropFilter, Blur, Circle, Group, Oval, Path, RadialGradient, TwoPointConicalGradient, rect, rrect, useClock, vec } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { Palette, Theme } from '../color/mood';
import { ELLIPSE, breathScale, lensLook, lensRadius, pebbleLook } from './pebbleModel';

export type PebbleProps = {
  cx: number;
  cy: number;
  r: number;
  theme: Theme;
  palette: Palette;
  /** How much colour the pebble wears, 0..1: 1 the coloured pebble, 0 the clear lens. */
  mk: number;
  /** The 6 s breath; false under reduced motion. */
  breathing: boolean;
  /** False in battery saver: the lens keeps its edges and highlight and gives up the backdrop blur. */
  blur: boolean;
};

const COLOUR_GONE = 0.002;
const COLOUR_FULL = 0.999;

export function Pebble({ cx, cy, r, theme, palette, mk, breathing, blur }: PebbleProps) {
  const body = mk > COLOUR_GONE;
  const lens = mk < COLOUR_FULL;
  return (
    <>
      {lens ? (
        <Group opacity={1 - mk}>
          {breathing ? <Breathing cx={cx} cy={cy} r={r} lens><Lens r={r} theme={theme} blur={blur} /></Breathing> : <Still cx={cx} cy={cy}><Lens r={r} theme={theme} blur={blur} /></Still>}
        </Group>
      ) : null}
      {body ? (
        <Group opacity={mk}>
          {breathing ? <Breathing cx={cx} cy={cy} r={r}><Coloured r={r} theme={theme} palette={palette} /></Breathing> : <Still cx={cx} cy={cy}><Coloured r={r} theme={theme} palette={palette} /></Still>}
        </Group>
      ) : null}
    </>
  );
}

function Still({ cx, cy, children }: { cx: number; cy: number; children: React.ReactNode }) {
  return <Group transform={[{ translateX: cx }, { translateY: cy }]}>{children}</Group>;
}

/** The only place the clock is read: the pebble's scale about its centre, one number per frame on the UI thread. */
function Breathing({ cx, cy, r, lens = false, children }: { cx: number; cy: number; r: number; lens?: boolean; children: React.ReactNode }) {
  const clock = useClock();
  const transform = useDerivedValue(() => {
    const seconds = clock.value / 1000;
    const scale = lens ? lensRadius(r, seconds) / r : breathScale(seconds);
    return [{ translateX: cx }, { translateY: cy }, { scale }];
  }, [clock, cx, cy, r, lens]);
  return <Group transform={transform}>{children}</Group>;
}

/** The coloured pebble in a frame whose origin is its centre. */
function Coloured({ r, theme, palette }: { r: number; theme: Theme; palette: Palette }) {
  const look = pebbleLook(theme, palette);
  const h = r * ELLIPSE.ratio;
  // The lit focus is placed in the pebble's own (turned) frame; the group below turns the ellipse, so the focus is turned back.
  const cos = Math.cos(-ELLIPSE.rotation);
  const sin = Math.sin(-ELLIPSE.rotation);
  const fx = look.body.focus.x * r;
  const fy = look.body.focus.y * r;
  const focus = vec(fx * cos - fy * sin, fx * sin + fy * cos);
  return (
    <>
      <Circle cx={0} cy={0} r={2 * r} blendMode={look.halo.blend}>
        <RadialGradient c={vec(0, 0)} r={look.halo.outerRadii * r} colors={look.halo.colors} positions={[look.halo.innerRatio, 1]} />
      </Circle>
      <Group transform={[{ rotate: ELLIPSE.rotation }]}>
        <Oval x={-r} y={-h} width={2 * r} height={2 * h}>
          <TwoPointConicalGradient start={focus} startR={look.body.focus.r * r} end={vec(0, 0)} endR={r} colors={look.body.stops.map((s) => s.color)} positions={look.body.stops.map((s) => s.at)} />
        </Oval>
        <Oval x={-r} y={-h} width={2 * r} height={2 * h} style="stroke" strokeWidth={look.rim.widthDp} color={look.rim.color} />
      </Group>
    </>
  );
}

/** The clear lens in a frame whose origin is its centre. */
function Lens({ r, theme, blur }: { r: number; theme: Theme; blur: boolean }) {
  const look = lensLook(theme);
  const clip = rrect(rect(-r, -r, 2 * r, 2 * r), r, r);
  const glintR = look.glint.radius * r;
  const glint = `M ${glintR * Math.cos(look.glint.from)} ${glintR * Math.sin(look.glint.from)} A ${glintR} ${glintR} 0 0 1 ${glintR * Math.cos(look.glint.to)} ${glintR * Math.sin(look.glint.to)}`;
  return (
    <>
      <Group transform={[{ translateY: r * 1.05 }, { scaleY: 0.18 }]}>
        <Circle cx={0} cy={0} r={0.8 * r}>
          <RadialGradient c={vec(0, 0)} r={0.8 * r} colors={[look.contactShadow, look.contactShadowFade]} />
        </Circle>
      </Group>
      <Group clip={clip}>
        {blur ? <BackdropFilter filter={<Blur blur={look.backdropBlurDp} />} /> : null}
        <Circle cx={0} cy={0} r={r}>
          <RadialGradient c={vec(0, 0)} r={r} colors={[...look.shade.colors]} positions={[...look.shade.at]} />
        </Circle>
      </Group>
      <Circle cx={0} cy={0} r={r} style="stroke" strokeWidth={look.rim.widthDp} color={look.rim.color} />
      <Group transform={[{ translateX: look.highlight.dx * r }, { translateY: look.highlight.dy * r }, { rotate: look.highlight.rotation }, { scaleY: look.highlight.squash }]}>
        <Circle cx={0} cy={0} r={look.highlight.radius * r}>
          <RadialGradient c={vec(0, 0)} r={look.highlight.radius * r} colors={[...look.highlight.colors]} />
        </Circle>
      </Group>
      <Path path={glint} style="stroke" strokeWidth={look.glint.widthDp} strokeCap="round" color={look.glint.color} />
    </>
  );
}
