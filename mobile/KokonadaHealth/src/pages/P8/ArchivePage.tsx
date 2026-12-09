// P8 · Archive (B3; spec.md v2 round 2, charter §1–§6). The ONE JOB: show past moments as they began them (when, and
// whether from the person's own points or from heart rate), and let them begin again from one, never naming a guess
// as a fact. A main tab, laid out between P1's chrome rects.
//
//   · States (spec §3): first load (nothing for progressDelay, then a static skeleton); populated; empty (a wired
//     action to the Session tab, QA-002); first-load error (inline under the heading with a secondary retry, never empty, QA-003); a refresh that fails
//     while rows exist (the rows stay, a quiet line, suppressed while P1's down banner shows, RA-113); loading more,
//     its error and the end (a quiet marker, archive.end).
//   · Refresh on focus through archiveFeed (epoch, de-duplication, replace, kept objects); an account switch discards
//     the list; no device cache.
//   · Begin again (P8-A B): a row with real points is one single-flight button that hands P2 exactly its taps through
//     the navigation port; P8 emits nothing else. The latch opens on the next focus.
//   · Virtualised (FlatList); a row re-renders only when its own row changes (QA-151).
//   · No state word, no tint, no note, no activity, no track metadata (P8-B, P8-C, P8-D B).

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FlatList, StyleSheet, View, type ListRenderItemInfo } from 'react-native';
import type { ArchivePorts } from '../../app/ports/archive.ts';
import { Announcer } from '../../design/v2/components/Announcer/Announcer.tsx';
import { Button } from '../../design/v2/components/Button/Button.tsx';
import { Heading } from '../../design/v2/components/Heading/Heading.tsx';
import { ProgressText } from '../../design/v2/components/ProgressText/ProgressText.tsx';
import { Skeleton } from '../../design/v2/components/Skeleton/Skeleton.tsx';
import { Text, type TextScript } from '../../design/v2/components/Text/Text.tsx';
import { VoiceText } from '../../design/v2/components/VoiceText/VoiceText.tsx';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import { useMotionPolicy } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { useScreenFocus } from '../P1/navigation/useScreenFocus.ts';
import { ArchiveFeed } from './archiveFeed.ts';
import { clockText, dayLabel, listItems, rowLabel, type ListItem } from './archiveFormat.ts';
import type { ArchiveRowView } from './archiveParse.ts';
import type { ArchiveCopySpec } from './copy/keys.ts';
import { SessionRow } from './SessionRow.tsx';

/** Provided by the composition root above P8's route (P1's AppRoot), from the archive adapter and the shell ports. */
export const ArchivePortsContext = createContext<ArchivePorts | null>(null);

/** The route component: P1's focus seam and the ports from context. Throws with no ports above (fail closed). */
export function ArchiveScreen() {
  const ports = useContext(ArchivePortsContext);
  if (ports === null) throw new Error('ArchiveScreen was rendered with no ArchivePortsContext above (the composition root provides it)');
  const focused = useScreenFocus();
  return <ArchivePage ports={ports} focused={focused} />;
}

export interface ArchivePageProps {
  readonly ports: ArchivePorts;
  readonly focused: boolean;
}

/** The column on large screens (B1: 560). */
const COLUMN = 560;
const SKELETON_ROWS = [0, 1, 2];

export function ArchivePage({ ports, focused }: ArchivePageProps) {
  const tokens = useTokens();
  const copy = useCopy<ArchiveCopySpec>();
  const tier = useMotionPolicy(ports.motion);
  const script: TextScript = copy.locale.startsWith('he') ? 'hebrew' : 'latin';
  const { spacing } = tokens.base;

  const feed = useMemo(() => new ArchiveFeed(ports.archive, ports.now), [ports.archive, ports.now]);
  useEffect(() => () => feed.dispose(), [feed]);
  const subscribeFeed = useCallback((l: () => void) => feed.subscribe(l), [feed]);
  const state = useSyncExternalStore(subscribeFeed, () => feed.getState());

  const subscribeConnection = useCallback((l: () => void) => ports.connection.subscribe(l), [ports.connection]);
  const bannerDown = useSyncExternalStore(subscribeConnection, () => ports.connection.view().status === 'down');

  // Begin again is single-flight: the latch opens on the next focus.
  const latch = useRef(false);
  useEffect(() => {
    if (!focused) return;
    latch.current = false;
    feed.focus();
  }, [focused, feed]);

  const beginAgain = ports.navigation.beginAgain;
  const onBegin = useCallback((row: ArchiveRowView) => {
    if (latch.current || row.taps.length === 0) return;
    latch.current = true;
    beginAgain(row.taps.map(t => ({ x: t.x, y: t.y })));
  }, [beginAgain]);

  // Nothing for progressDelay, then the static skeleton.
  const [skeleton, setSkeleton] = useState(false);
  useEffect(() => {
    if (state.first !== 'loading') {
      setSkeleton(false);
      return;
    }
    const timer = setTimeout(() => setSkeleton(true), tokens.base.feedback.progressDelay);
    return () => clearTimeout(timer);
  }, [state.first, tokens.base.feedback.progressDelay]);

  const now = ports.now();
  const items = useMemo(() => listItems(state.rows, now), [state.rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const canBegin = state.rows.some(r => r.source === 'points');

  const text = useCallback((key: string, args?: { readonly [name: string]: string | number }) => copy.text(key as never, args), [copy]);
  // Line 2 is the source the row can truthfully name. A row with no points and no heart rate draws only its time:
  // archive.row.noStart is TalkBack's words (rowLabel), never a visible line (B3 designer review, P8 P1).
  const sourceOf = useCallback((row: ArchiveRowView) =>
    row.source === 'points' ? copy.text('archive.source.points') : row.source === 'heartRate' ? copy.text('archive.source.heartRate') : null, [copy]);
  // TEST BUILD: archive.end is a draft key the catalogs do not carry (src/i18n/testBuildDraft.en.ts); a port without it draws no marker.
  const endText = useMemo(() => {
    try {
      return copy.text('archive.end' as never);
    } catch {
      return null;
    }
  }, [copy]);

  const renderItem = useCallback(({ item }: ListRenderItemInfo<ListItem>) => {
    if (item.kind === 'day') {
      return (
        <View style={{ marginTop: spacing['7'], marginBottom: spacing['3'] }}>
          <Text testID={`archive.${item.key}`} role="label" script={script} tone="secondary">
            {dayLabel(item.at, ports.now(), copy.locale, k => copy.text(k))}
          </Text>
        </View>
      );
    }
    const { row } = item;
    return (
      <SessionRow
        testID={`archive.row.${row.id}`}
        row={row}
        time={row.at === null ? null : clockText(row.at)}
        source={sourceOf(row)}
        label={rowLabel(row, text)}
        hint={copy.text('archive.row.begin.hint')}
        script={script}
        onBegin={row.source === 'points' ? onBegin : undefined}
      />
    );
  }, [copy, onBegin, ports, script, sourceOf, spacing, text]);

  const onEndReached = useCallback(() => feed.loadMore(), [feed]);
  const retry = useCallback(() => feed.retry(), [feed]);

  const heading = (
    <View style={{ marginTop: spacing['7'] }}>
      <Heading level="display" script={script} testID="archive.heading">{copy.text('archive.heading')}</Heading>
    </View>
  );

  let body: React.ReactNode;
  let announce: string | null = null;
  if (state.first === 'idle' || state.first === 'loading') {
    body = (
      <View testID="archive.loading" accessibilityLabel={copy.text('archive.loading.a11y')}>
        {heading}
        {skeleton ? (
          <View testID="archive.skeleton" style={{ marginTop: spacing['7'] }}>
            <Skeleton shape="bar" width={64} height={12} />
            {SKELETON_ROWS.map(i => (
              <View key={i} style={[styles.skeletonRow, { minHeight: tokens.base.row.twoLine }]}>
                <Skeleton shape="disc" size={spacing['9']} />
                <View style={{ marginStart: spacing['5'] }}>
                  <Skeleton shape="bar" width={96} height={14} />
                  <View style={{ height: spacing['2'] }} />
                  <Skeleton shape="bar" width={144} height={12} />
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  } else if (state.first === 'error') {
    body = (
      <View testID="archive.error">
        {heading}
        <View style={{ marginTop: spacing['7'] }}>
          <Text testID="archive.error.title" role="body" script={script} tone="secondary">{copy.text('archive.error.title')}</Text>
          <View style={{ marginTop: spacing['5'], alignItems: 'flex-start' }}>
            <Button testID="archive.error.retry" variant="secondary" label={copy.text('archive.error.retry')} script={script} tier={tier} onPress={retry} />
          </View>
        </View>
      </View>
    );
  } else if (state.rows.length === 0) {
    body = (
      <View testID="archive.empty">
        {heading}
        <View style={{ marginTop: spacing['8'] }}>
          <VoiceText script={script} size="m" align="start" testID="archive.empty.title">{copy.text('archive.empty.title')}</VoiceText>
          <View style={{ marginTop: spacing['3'] }}>
            <Text role="body" script={script} tone="secondary">{copy.text('archive.empty.body')}</Text>
          </View>
          <View style={{ marginTop: spacing['7'] }}>
            <Button testID="archive.empty.action" variant="secondary" label={copy.text('archive.empty.action')} script={script} tier={tier} onPress={ports.navigation.openSession} />
          </View>
        </View>
      </View>
    );
  } else {
    const refreshFailed = state.refresh === 'error' && !bannerDown;
    if (refreshFailed) announce = copy.text('archive.refresh.error');
    else if (state.more === 'error') announce = copy.text('archive.more.error');
    const header = (
      <View>
        {heading}
        {canBegin ? (
          <View style={{ marginTop: spacing['3'] }}>
            <Text testID="archive.hint" role="body" script={script} tone="secondary">{copy.text('archive.hint')}</Text>
          </View>
        ) : null}
        {refreshFailed ? (
          <View testID="archive.refresh" style={{ marginTop: spacing['3'] }}>
            <Text role="legal" script={script} tone="secondary">{copy.text('archive.refresh.error')}</Text>
            <Button testID="archive.refresh.retry" variant="text" label={copy.text('archive.error.retry')} script={script} tier={tier} onPress={retry} />
          </View>
        ) : null}
      </View>
    );
    const footer = (
      <View style={{ paddingBottom: spacing['8'] }}>
        {state.more === 'loading' ? (
          <ProgressText testID="archive.more.loading" label={copy.text('archive.more.loading')} script={script} tier={tier} />
        ) : null}
        {state.more === 'error' ? (
          <View testID="archive.more.error">
            <Text role="legal" script={script} tone="secondary">{copy.text('archive.more.error')}</Text>
            <Button testID="archive.more.retry" variant="text" label={copy.text('archive.more.retry')} script={script} tier={tier} onPress={retry} />
          </View>
        ) : null}
        {state.more === 'end' && endText !== null ? (
          <View style={{ marginTop: spacing['7'] }}>
            <Text testID="archive.end" role="legal" script={script} tone="secondary" align="center">{endText}</Text>
          </View>
        ) : null}
      </View>
    );
    body = (
      <FlatList
        testID="archive.list"
        data={items}
        keyExtractor={keyOf}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        initialNumToRender={12}
        windowSize={7}
        style={styles.fill}
      />
    );
  }

  return (
    <View testID="archive" style={[styles.fill, { paddingHorizontal: tokens.direction.layout.gutter }]}>
      <View style={[styles.fill, styles.column]}>{body}</View>
      <Announcer message={announce} />
    </View>
  );
}

const keyOf = (item: ListItem) => item.key;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  skeletonRow: { flexDirection: 'row', alignItems: 'center' },
});
