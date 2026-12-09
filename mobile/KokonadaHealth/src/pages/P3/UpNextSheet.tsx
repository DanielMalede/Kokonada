// P3 · Up Next (spec §3 "Up Next sheet"; it fades in place). The now-playing row is pinned above the scrolling rows,
// so Spotify metadata is never in view without the attribution (CA-B2-19, Policy II.4.1, compliance X3). Only items
// the provider can link back to are listed (RA-77, the adapter's filter), each with its own LinkBack; the text area
// jumps to the row. Disconnected: a notice at the top, rows not pressable, links still work.

import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { PlaybackPort } from '../../app/ports/playback.ts';
import {
  AttributionSlot,
  CoverArt,
  Heading,
  IconButton,
  LinkBack,
  Text,
  TrackMeta,
  TrackRow,
  type AttributionLogos,
  type TextScript,
} from '../../design/v2/components/index.ts';
import { InlineNotice } from '../../design/v2/components/InlineNotice/InlineNotice.tsx';
import { Sheet } from '../../design/v2/components/Sheet/Sheet.tsx';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import type { SystemInsets } from '../../design/v2/insets/systemInsets.ts';
import type { MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import type { LinkBackKind } from '../../playback/model/types.ts';
import { LOCKED, p3Text } from './copy/keys.ts';
import { upNextModel } from './model/upNextModel.ts';

export interface UpNextSheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly port: PlaybackPort;
  readonly logos: AttributionLogos;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly insets: Pick<SystemInsets, 'top' | 'bottom'>;
  readonly linkBack: LinkBackKind;
}

export function UpNextSheet({ visible, onClose, port, logos, script, tier, insets, linkBack }: UpNextSheetProps) {
  const tokens = useTokens();
  const copy = useCopy();
  const t = (key: string) => p3Text(copy, key);
  const model = upNextModel(visible ? (port.upNext?.() ?? []) : [], port.availability());
  const view = port.nowPlaying();
  const label = linkBack === 'open' ? LOCKED.open : linkBack === 'get' ? LOCKED.get : null;
  const hint = t(linkBack === 'get' ? 'linkBack.hint.store' : 'linkBack.hint.app');
  const fallback = { title: t('track.unknownTitle'), artist: t('track.unknownArtist') };
  return (
    <Sheet visible={visible} onClose={onClose} tier={tier} topInset={insets.top} bottomInset={insets.bottom} testID="upNext">
      <View style={styles.header}>
        <View style={styles.grow}>
          <Heading script={script} level="title" testID="upNext.title">{t('playing.upNext.title')}</Heading>
        </View>
        <IconButton name="close" label={t('shell.modal.close')} onPress={onClose} testID="upNext.close" />
      </View>
      {model.disconnected ? (
        <View style={{ marginTop: tokens.base.spacing['4'] }}>
          <InlineNotice body={t('playing.disconnected.body')} script={script} testID="upNext.notice" />
        </View>
      ) : null}
      {model.current !== null && view !== null ? (
        <View testID="upNext.current" style={[styles.current, { marginTop: tokens.base.spacing['5'] }]}>
          <View style={styles.currentRow}>
            <CoverArt cover={view.cover} side={tokens.base.target.min} decorative testID="upNext.current.cover" />
            <View style={[styles.grow, { marginStart: tokens.base.spacing['4'] }]}>
              <TrackMeta title={model.current.title} artist={model.current.artist} fallback={fallback} script={script} variant="strip" testID="upNext.current.meta" />
            </View>
          </View>
          <View style={[styles.credit, { minHeight: tokens.base.target.min }]}>
            <AttributionSlot size="s" logos={logos} label={LOCKED.provider} testID="upNext.current.attribution" />
            <LinkBack label={label} script={script} onPress={() => port.openInProvider()} accessibilityHint={hint} testID="upNext.current.link" />
          </View>
        </View>
      ) : null}
      <ScrollView style={{ marginTop: tokens.base.spacing['4'] }}>
        {model.rows.length === 0 ? (
          <Text role="body" script={script} tone="secondary" testID="upNext.empty">{t('playing.upNext.empty')}</Text>
        ) : (
          model.rows.map((row) => (
            <TrackRow
              key={row.id}
              title={row.title}
              artist={row.artist}
              fallback={fallback}
              script={script}
              accessibilityLabel={`${row.title ?? fallback.title}, ${row.artist ?? fallback.artist}`}
              onPress={() => port.jumpTo?.(row.id)}
              inert={model.inert}
              linkBack={<LinkBack label={label} script={script} onPress={() => port.openUpNextItem?.(row.id)} accessibilityHint={hint} testID={`upNext.row.${row.id}.link`} />}
              testID={`upNext.row.${row.id}`}
            />
          ))
        )}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  current: {},
  currentRow: { flexDirection: 'row', alignItems: 'center' },
  credit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
