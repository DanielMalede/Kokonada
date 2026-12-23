// The canvas half of the glass: the ink behind every tile, blurred at 18 and saturated at 1.3. The tile's own View paints the
// rest (fill, sheen, border, highlight, shadow), so what a person sees as the tile is one native view that scrolls as one,
// and this layer only softens what shows through it. All tiles share one clip and one backdrop filter: the blur costs at
// most one pass over the screen, whatever their number. The clip follows each list's offset on the UI thread.
// One shader ends the filter (ceiling.ts): the saturation, and the light ceiling that keeps the tiles' text readable. With blur
// off (battery saver) only the ceiling is drawn. Without the shader (it did not compile) the blur is drawn alone.
import React, { useMemo } from 'react';
import { BackdropFilter, Blur, Group, RuntimeShader, Skia } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { Theme } from '../color/mood';
import { PEBBLE } from '../tokens/pebble.generated';
import { ceilingEdge, ceilingEffect } from './ceiling';
import { glassClip, type ClipSkia, type GlassRect, type MovingTile } from './glassModel';

const { radiusDp, saturate } = PEBBLE.elevation.glassBlur;

type Props = { tiles: readonly GlassRect[]; theme: Theme; blur: boolean };

export function GlassLayer({ tiles, theme, blur }: Props) {
  return tiles.length > 0 && (blur || ceilingEffect()) ? <Behind tiles={tiles} theme={theme} blur={blur} /> : null;
}

function Behind({ tiles, theme, blur }: Props) {
  const skia = Skia as ClipSkia;
  const ceiling = ceilingEffect();
  // Held between renders: Reanimated takes what the worklet closes over as its dependencies, and restarts it when that changes.
  const moving = useMemo<MovingTile[]>(() => tiles.map(({ x, y, width, height, radius, clipTop, clipBottom, link }) => ({ x, y, width, height, radius, clipTop, clipBottom, offset: link ? link.offset : null })), [tiles]);
  const clip = useDerivedValue(() => {
    'worklet';
    return glassClip(skia, moving);
  });
  const uniforms = useMemo(() => ({ edge: ceilingEdge(theme, blur ? 'blur' : 'fallback'), day: theme === 'day' ? 1 : 0, vivid: blur ? saturate : 1 }), [theme, blur]);
  const blurred = blur ? <Blur blur={radiusDp} /> : null;
  return (
    <Group clip={clip}>
      <BackdropFilter filter={ceiling ? <RuntimeShader source={ceiling} uniforms={uniforms}>{blurred}</RuntimeShader> : blurred} />
    </Group>
  );
}
