// What a page of "אישי" draws under its title while its data loads (prototype L919-L920, `SK`): four glass tiles 110, 64, 64 and 150
// high with the light passing over them, under one label for a screen reader. Drawn only while the store has not finished its first
// read and holds nothing of its own to show, and never offline (`S.loading&&!S.offline`). The same tiles as the body reading's (the
// shared Skeleton: still under reduced motion).
import React from 'react';
import { View } from 'react-native';
import { useT } from '../../../app/AppContext';
import { Skeleton } from '../../../app/ui/primitives';
import { radius, space } from '../../../app/theme/pebble';
import { LOADING_TILES } from './metrics';

export function LoadingTiles({ id }: { id: string }) {
  const tr = useT();
  return (
    <View testID={`${id}-loading`} accessible accessibilityLabel={tr('bodyScr.loading')} accessibilityLiveRegion="polite" style={{ gap: space.s12 }}>
      {LOADING_TILES.map((h, i) => <Skeleton key={i} testID="page-skeleton" heightDp={h} radius={radius.tile} />)}
    </View>
  );
}
