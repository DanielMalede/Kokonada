// The pebble as the canvas draws it (prototype pebble() :412-418, clearGlass() :303-309). With colour it is a halo, a slight
// ellipse shaded from a lit focus up and to the left, and a 1px rim line. Without colour (the entry and legal screens, a
// screen before any mood) it is a clear lens: the blurred canvas behind it inside the circle, an edge shade, a rim, a
// highlight and a glint over a soft contact shadow. The two cross-fade by the colour weight mk.
//
// The 6 s breath runs from Skia's own clock on the UI thread (a derived value feeding the group transform), so nothing in
// React ticks; under reduced motion no clock is read at all and the pebble holds still.
//
// This is the pebble that stands alone (the share card's moment). The one behind the screens, which glides, changes colour and
// turns over what is behind it, is LivePebble.tsx; both draw the shapes of PebbleShapes.tsx.
import React from 'react';
import { Group, useClock } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { Palette, Theme } from '../color/mood';
import { BodyShape, LensShape } from './PebbleShapes';
import { breathScale, lensLook, lensRadius, pebbleLook } from './pebbleModel';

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
  });
  return <Group transform={transform}>{children}</Group>;
}

/** The coloured pebble in a frame whose origin is its centre. */
function Coloured({ r, theme, palette }: { r: number; theme: Theme; palette: Palette }) {
  const look = pebbleLook(theme, palette);
  return (
    <BodyShape
      r={r}
      halo={{ colors: look.halo.colors, blend: look.halo.blend }}
      body={{ colors: look.body.stops.map((s) => s.color), at: look.body.stops.map((s) => s.at) }}
      rim={{ color: look.rim.color, width: look.rim.widthDp }}
    />
  );
}

/** The clear lens in a frame whose origin is its centre. */
function Lens({ r, theme, blur }: { r: number; theme: Theme; blur: boolean }) {
  const look = lensLook(theme);
  return <LensShape r={r} theme={theme} rim={look.rim.widthDp} glint={look.glint.widthDp} blur={blur} />;
}
