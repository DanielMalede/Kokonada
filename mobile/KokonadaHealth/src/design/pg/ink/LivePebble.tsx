// The pebble behind the screens (prototype draw :402-407): the clear lens and the coloured body, crossfaded by how much colour
// it wears, at the glide's place, breathing, swollen by the genesis. The shapes are drawn once at a fixed size about the
// origin; the UI thread moves one transform and, while the mood changes, a few colours, so no React render follows the motion.
//
// The lens shows what is behind it turned over and 1.35 times larger, as the prototype's does (:305). What is behind it is only
// the ground, the field, the blooms and the quiet bands, so `through` draws those again under the lens's own turned matrix,
// clipped to it: one more textured draw of the field's frame, and no filter over the backdrop. The prototype's 1.5 px blur of
// that picture is the phone trial LENS_BLUR (phoneTrials.ts), off until its cost is measured.
import React from 'react';
import { Blur, Circle, Fill, Group, Paint } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { rgbaString } from '../color/colour';
import type { Theme } from '../color/mood';
import { PEBBLE } from '../tokens/pebble.generated';
import { LENS_BLUR } from './phoneTrials';
import { BodyShape, LensShape } from './PebbleShapes';
import { BODY_AT, breathScale, lensLook, lensRadius, livePebbleColours, pebbleRim } from './pebbleModel';
import type { InkLive } from './useInkLive';

/** The size the shapes are drawn at; the transform brings them to the pebble's own. */
const UNIT = 100;
/** A pebble this small is not drawn (prototype hasP :399). */
const NO_PEBBLE = 3;
const COLOUR_GONE = 0.002;
const COLOUR_FULL = 0.999;

export type LivePebbleProps = {
  live: InkLive;
  theme: Theme;
  /** Draws what is behind the lens, at `strength`. */
  through: (strength: number) => React.ReactNode;
  /** The phone trial LENS_BLUR; a test sets it by hand. */
  blurred?: boolean;
};

export function LivePebble({ live, theme, through, blurred = LENS_BLUR }: LivePebbleProps) {
  const { t, place, look, genesis } = live;
  const day = theme === 'day';
  const lens = lensLook(theme);
  const magnify = lens.magnify;

  const lensScale = useDerivedValue(() => (place.value.r > NO_PEBBLE && look.value.mk < COLOUR_FULL ? lensRadius(place.value.r * genesis.value.grow, t.value) / UNIT : 0));
  const bodyScale = useDerivedValue(() => (place.value.r > NO_PEBBLE && look.value.mk > COLOUR_GONE ? (place.value.r * genesis.value.grow * breathScale(t.value)) / UNIT : 0));
  const lensAt = useDerivedValue(() => [{ translateX: place.value.x }, { translateY: place.value.y }, { scale: lensScale.value }]);
  const bodyAt = useDerivedValue(() => [{ translateX: place.value.x }, { translateY: place.value.y }, { scale: bodyScale.value }]);
  // Inside the lens's frame: undo its scale, turn over, enlarge, and put the screen's own origin back.
  const turned = useDerivedValue(() => [{ scale: lensScale.value > 0 ? -magnify / lensScale.value : 0 }, { translateX: -place.value.x }, { translateY: -place.value.y }]);
  const lensShown = useDerivedValue(() => 1 - look.value.mk);
  const bodyShown = useDerivedValue(() => look.value.mk);
  // Lines keep their width in dp whatever the size.
  const hairLens = useDerivedValue(() => lens.rim.widthDp / Math.max(0.01, lensScale.value));
  const glintLens = useDerivedValue(() => lens.glint.widthDp / Math.max(0.01, lensScale.value));
  const soft = useDerivedValue(() => lens.backdropBlurDp / Math.max(0.01, lensScale.value));
  const hairBody = useDerivedValue(() => 1 / Math.max(0.01, bodyScale.value));
  const halo = useDerivedValue(() => livePebbleColours(look.value.rgb, day, genesis.value.glow).halo);
  const body = useDerivedValue(() => livePebbleColours(look.value.rgb, day, 1).body);

  return (
    <>
      <Group opacity={lensShown}>
        <Group transform={lensAt}>
          <LensShape
            r={UNIT}
            theme={theme}
            rim={hairLens}
            glint={glintLens}
            through={blurred ? (
              // The whole picture first, opaque, then blurred and laid down once at its strength (prototype:305).
              <Group layer={<Paint opacity={lens.throughAlpha}><Blur blur={soft} /></Paint>}>
                <Fill color={rgbaString(PEBBLE.themes[theme].ground)} />
                <Group transform={turned}>{through(1)}</Group>
              </Group>
            ) : (
              <>
                <Circle cx={0} cy={0} r={UNIT} color={rgbaString(PEBBLE.themes[theme].ground, lens.throughAlpha)} />
                <Group transform={turned}>{through(lens.throughAlpha)}</Group>
              </>
            )}
          />
        </Group>
      </Group>
      <Group opacity={bodyShown}>
        <Group transform={bodyAt}>
          <BodyShape r={UNIT} halo={{ colors: halo, blend: day ? 'srcOver' : 'plus' }} body={{ colors: body, at: BODY_AT[theme] }} rim={{ color: pebbleRim(theme), width: hairBody }} />
        </Group>
      </Group>
    </>
  );
}
