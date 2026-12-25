// A page of "אישי" while its data loads (prototype L919-L920, `SK`): the back bar, the title, and four glass tiles 110, 64, 64 and 150 high with
// the light passing over them. Drawn only while the store has not finished its first read and holds nothing of its own to show, and never offline
// (`S.loading&&!S.offline`). The same tiles as the body reading's (the shared Skeleton: still under reduced motion).
import React from 'react';
import { View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { BackBar, Skeleton } from '../../../app/ui/primitives';
import { PGText } from '../../../design/pg/components/PGText';
import { radius, space } from '../../../app/theme/pebble';
import { PageScroll } from './kit';
import { LOADING_TILES } from './metrics';
import type { StrKey } from '../../../i18n/v3/t';

export function LoadingPage({ id, title }: { id: string; title: StrKey }) {
  const tr = useT();
  const a = useActions();
  return (
    <PageScroll testID={id}>
      <BackBar label={tr('nav.you')} onPress={() => a.back()} />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr(title)}</PGText>
      <View testID={`${id}-loading`} accessible accessibilityLabel={tr('bodyScr.loading')} accessibilityLiveRegion="polite" style={{ gap: space.s12 }}>
        {LOADING_TILES.map((h, i) => <Skeleton key={i} testID="page-skeleton" heightDp={h} radius={radius.tile} />)}
      </View>
    </PageScroll>
  );
}
