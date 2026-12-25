// The canvas half of the glass: the ink behind every tile, blurred at 18 and saturated at 1.3. The tile's own View paints the
// rest (fill, sheen, border, highlight, shadow), so what a person sees as the tile is one native view that scrolls as one,
// and this layer only softens what shows through it. All tiles share one clip and one backdrop filter: the blur costs at
// most one pass over the screen, whatever their number (two for the .45 s in which a screen comes in over glass that stands). A tile
// with a blur of its own (the legal plate, 14) has a small pass of its own, over that tile alone.
// The clip follows each list's offset on the UI thread.
// One shader ends the filter (ceiling.ts): the saturation, and the light ceiling that keeps the tiles' text readable. With blur
// off (battery saver) only the ceiling is drawn. Without the shader (it did not compile) the blur is drawn alone.
import React, { useMemo } from 'react';
import { BackdropFilter, Blur, Group, RuntimeShader, Skia } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { Theme } from '../color/mood';
import { PEBBLE } from '../tokens/pebble.generated';
import { ceilingAt, ceilingEdge, ceilingEffect, type CeilingUniforms } from './ceiling';
import { glassClip, type ClipSkia, type GlassEnterLink, type GlassRect, type MovingTile } from './glassModel';

const { radiusDp, saturate } = PEBBLE.elevation.glassBlur;

/** Skia makes no filter at all from a blur of 0, so an entrance starts just above it. */
const LEAST_BLUR_DP = 0.1;

type Props = { tiles: readonly GlassRect[]; theme: Theme; blur: boolean };
type Live<T> = T | SharedValue<T>;

const fullCeiling = (theme: Theme, blur: boolean): CeilingUniforms => ({ edge: ceilingEdge(theme, blur ? 'blur' : 'fallback'), day: theme === 'day' ? 1 : 0, vivid: blur ? saturate : 1 });

export function GlassLayer({ tiles, theme, blur }: Props) {
  const groups = useMemo(() => byBlur(tiles).map((g) => ({ ...g, ...apart(g.tiles) })), [tiles]);
  if (!blur && !ceilingEffect()) return null;
  return (
    <>
      {groups.map(({ dp, standing, entering }) => (
        <React.Fragment key={dp}>
          {standing.length > 0 ? <Standing dp={dp} tiles={standing} theme={theme} blur={blur} /> : null}
          {entering.map(({ enter, tiles: own }) => <Entering key={enter.id} dp={dp} enter={enter} tiles={own} theme={theme} blur={blur} />)}
        </React.Fragment>
      ))}
    </>
  );
}

/** The tiles that share a blur, the glass's own first. */
function byBlur(tiles: readonly GlassRect[]): { dp: number; tiles: GlassRect[] }[] {
  const groups = new Map<number, GlassRect[]>([[radiusDp, []]]);
  for (const tile of tiles) {
    const dp = tile.blurDp ?? radiusDp;
    const same = groups.get(dp);
    if (same) same.push(tile); else groups.set(dp, [tile]);
  }
  return [...groups].map(([dp, own]) => ({ dp, tiles: own }));
}

/** The tiles that stand, and those of each screen that is coming in. */
function apart(tiles: readonly GlassRect[]) {
  const standing: GlassRect[] = [];
  const entering: { enter: GlassEnterLink; tiles: GlassRect[] }[] = [];
  for (const tile of tiles) {
    const { enter } = tile;
    if (!enter) { standing.push(tile); continue; }
    const same = entering.find((e) => e.enter.id === enter.id);
    if (same) same.tiles.push(tile); else entering.push({ enter, tiles: [tile] });
  }
  // Parts that share an entrance move together, or, the pulsing cards (Moments.tsx), a step apart: the one filter behind them follows the middle one.
  return { standing, entering: entering.map((e) => ({ enter: e.tiles[Math.floor((e.tiles.length - 1) / 2)].enter ?? e.enter, tiles: e.tiles })) };
}

function Standing({ dp, tiles, theme, blur }: Props & { dp: number }) {
  const uniforms = useMemo(() => fullCeiling(theme, blur), [theme, blur]);
  return <Behind tiles={tiles} blurDp={blur ? dp : null} uniforms={uniforms} />;
}

/**
 * The glass of a screen that is coming in. A backdrop filter cannot be made transparent (Skia lays it down whole, whatever the
 * opacity of its group), so the filter itself grows from nothing to the full glass, as the tile's View goes from clear to opaque.
 */
function Entering({ dp, enter, tiles, theme, blur }: Props & { dp: number; enter: GlassEnterLink }) {
  const { progress } = enter;
  const full = useMemo(() => fullCeiling(theme, blur), [theme, blur]);
  const blurDp = useDerivedValue(() => {
    'worklet';
    return Math.max(LEAST_BLUR_DP, dp * progress.value);
  });
  const uniforms = useDerivedValue(() => {
    'worklet';
    return ceilingAt(progress.value, full);
  });
  return <Behind tiles={tiles} blurDp={blur ? blurDp : null} uniforms={uniforms} />;
}

function Behind({ tiles, blurDp, uniforms }: { tiles: readonly GlassRect[]; blurDp: Live<number> | null; uniforms: Live<CeilingUniforms> }) {
  const skia = Skia as ClipSkia;
  const ceiling = ceilingEffect();
  // Held between renders: Reanimated takes what the worklet closes over as its dependencies, and restarts it when that changes.
  const moving = useMemo<MovingTile[]>(() => tiles.map(({ x, y, width, height, radius, clipTop, clipBottom, link, enter }) => ({ x, y, width, height, radius, clipTop, clipBottom, offset: link ? link.offset : null, enter: enter ? { progress: enter.progress, fromTranslateYDp: enter.fromTranslateYDp } : null })), [tiles]);
  const clip = useDerivedValue(() => {
    'worklet';
    return glassClip(skia, moving);
  });
  const blurred = blurDp === null ? null : <Blur blur={blurDp} />;
  return (
    <Group clip={clip}>
      <BackdropFilter filter={ceiling ? <RuntimeShader source={ceiling} uniforms={uniforms}>{blurred}</RuntimeShader> : blurred} />
    </Group>
  );
}
