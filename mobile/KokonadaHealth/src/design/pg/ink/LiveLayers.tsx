// The small living things round the pebble: the bloom of a tap (prototype bloomDraw :284), the genesis ring (:405) and the
// beads of the taps (beadsDraw :419). Each reads the scene's shared values and draws nothing (a radius or an alpha of 0) when
// it has nothing to show, so none of them costs a fill, or a React render, while it rests.
import React from 'react';
import { Circle, Group, RadialGradient, TwoPointConicalGradient, vec } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { rgbaString } from '../color/colour';
import type { Theme } from '../color/mood';
import { PEBBLE } from '../tokens/pebble.generated';
import type { InkPoint } from './inkSignals';
import { BLOOM_ALPHA, BLOOM_MAX, bloomAt } from './liveMotion';
import { css } from './moodLive';
import { PEBBLE_WHITE } from './pebbleColours';
import type { InkLive } from './useInkLive';

const blendOf = (theme: Theme) => (theme === 'night' ? 'plus' as const : 'srcOver' as const);
const CLEAR = rgbaString({ hex: PEBBLE_WHITE, alpha: 0 });

/** A slot with nothing in it: always the same object, so a resting slot wakes nothing that reads it. */
const NO_BLOOM = { x: 0, y: 0, r: 0, colors: [CLEAR, CLEAR, CLEAR] };

/** One slot of the blooms: a wash from the tap outwards, strongest at 55% of its radius. */
function Bloom({ live, slot, theme, scale }: { live: InkLive; slot: number; theme: Theme; scale: number }) {
  const { t, blooms } = live;
  const now = useDerivedValue(() => {
    const b = blooms.value[slot];
    const at = b ? bloomAt(t.value - b.t0) : null;
    if (!b || !at) return NO_BLOOM;
    return {
      x: b.x, y: b.y, r: at.r * scale,
      colors: [css(b.rgb, 0, BLOOM_ALPHA.centre * at.strength), css(b.rgb, 3, BLOOM_ALPHA.ring * at.strength), css(b.rgb, 6, 0)],
    };
  });
  const c = useDerivedValue(() => ({ x: now.value.x, y: now.value.y }));
  const r = useDerivedValue(() => now.value.r);
  const reach = useDerivedValue(() => Math.max(1, now.value.r));
  const colors = useDerivedValue(() => now.value.colors);
  return (
    <Circle c={c} r={r} blendMode={blendOf(theme)}>
      <RadialGradient c={c} r={reach} colors={colors} positions={[0, BLOOM_ALPHA.ringAt, 1]} />
    </Circle>
  );
}

/** Up to three blooms, each from its own tap. `scale` brings the 390 dp frame's lengths to this canvas. */
export function TapBlooms({ live, theme, scale }: { live: InkLive; theme: Theme; scale: number }) {
  return <>{Array.from({ length: BLOOM_MAX }, (_, slot) => <Bloom key={slot} live={live} slot={slot} theme={theme} scale={scale} />)}</>;
}

const RING_WIDTH = 1.2;

/** The ring that leaves the pebble while a set is being made. */
export function GenesisRing({ live, theme, scale }: { live: InkLive; theme: Theme; scale: number }) {
  const { place, look, genesis } = live;
  const c = useDerivedValue(() => ({ x: place.value.x, y: place.value.y }));
  const r = useDerivedValue(() => (genesis.value.ringAlpha > 0 && place.value.r > 3 ? place.value.r * genesis.value.grow + genesis.value.ringOut * scale : 0));
  const color = useDerivedValue(() => css(look.value.rgb, 6, genesis.value.ringAlpha));
  return <Circle c={c} r={r} style="stroke" strokeWidth={RING_WIDTH} color={color} blendMode={blendOf(theme)} />;
}

const BEAD = { r: 7, ring: 9, halo: 24, lit: 2, haloAlpha: { night: 0.5, day: 0.35 }, ringAlpha: { night: 0.9, day: 1 } } as const;
/** The beads appear only once the pebble has arrived (prototype:408). */
const ARRIVED_DP = 3;

/** The taps on the pebble: each a small lit sphere in the mood's colours, in a dark (by day white) ring, with a glow. */
export function TapBeads({ live, theme, beads, plateR, restY }: { live: InkLive; theme: Theme; beads: readonly InkPoint[]; plateR: number; restY: number }) {
  const { place, look } = live;
  const at = useDerivedValue(() => [{ translateX: place.value.x }, { translateY: place.value.y }]);
  const shown = useDerivedValue(() => (Math.abs(place.value.y - restY) < ARRIVED_DP ? 1 : 0));
  const glow = useDerivedValue(() => [css(look.value.rgb, 6, BEAD.haloAlpha[theme]), css(look.value.rgb, 6, 0)]);
  const ball = useDerivedValue(() => [css(look.value.rgb, 6, 1, 1, 1), css(look.value.rgb, 6, 1), css(look.value.rgb, 3, 1)]);
  const ring = theme === 'night' ? rgbaString(PEBBLE.themes.night.ground, BEAD.ringAlpha.night) : rgbaString({ hex: PEBBLE_WHITE, alpha: BEAD.ringAlpha.day });
  return (
    <Group transform={at} opacity={shown}>
      {beads.map((p, i) => (
        <Group key={`${i}:${p.x},${p.y}`} transform={[{ translateX: p.x * plateR }, { translateY: -p.y * plateR }]}>
          <Circle cx={0} cy={0} r={BEAD.halo}><RadialGradient c={vec(0, 0)} r={BEAD.halo} colors={glow} /></Circle>
          <Circle cx={0} cy={0} r={BEAD.ring} color={ring} />
          <Circle cx={0} cy={0} r={BEAD.r}><TwoPointConicalGradient start={vec(-BEAD.lit, -BEAD.lit)} startR={0} end={vec(0, 0)} endR={BEAD.r} colors={ball} positions={[0, 0.45, 1]} /></Circle>
        </Group>
      ))}
    </Group>
  );
}
