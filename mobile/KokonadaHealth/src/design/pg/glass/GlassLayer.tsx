// The canvas half of the glass: the ink behind every tile, blurred at 18 and saturated at 1.3. The tile's own View paints the
// rest (fill, sheen, border, highlight, shadow), so what a person sees as the tile is one native view that scrolls as one,
// and this layer only softens what shows through it. All tiles share one clip and one backdrop filter: the blur costs at
// most one pass over the screen, whatever their number. The clip follows each list's offset on the UI thread.
import React, { useMemo } from 'react';
import { BackdropFilter, Blur, ColorMatrix, Group, Skia } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { PEBBLE } from '../tokens/pebble.generated';
import { glassClip, saturateMatrix, type ClipSkia, type GlassRect, type MovingTile } from './glassModel';

const { radiusDp, saturate } = PEBBLE.elevation.glassBlur;
const SATURATE = saturateMatrix(saturate);

export function GlassLayer({ tiles }: { tiles: readonly GlassRect[] }) {
  return tiles.length > 0 ? <Blurred tiles={tiles} /> : null;
}

function Blurred({ tiles }: { tiles: readonly GlassRect[] }) {
  const skia = Skia as ClipSkia;
  // Held between renders: Reanimated takes what the worklet closes over as its dependencies, and restarts it when that changes.
  const moving = useMemo<MovingTile[]>(() => tiles.map(({ x, y, width, height, radius, clipTop, clipBottom, link }) => ({ x, y, width, height, radius, clipTop, clipBottom, offset: link ? link.offset : null })), [tiles]);
  const clip = useDerivedValue(() => {
    'worklet';
    return glassClip(skia, moving);
  });
  return (
    <Group clip={clip}>
      <BackdropFilter filter={<Blur blur={radiusDp}><ColorMatrix matrix={SATURATE} /></Blur>} />
    </Group>
  );
}
