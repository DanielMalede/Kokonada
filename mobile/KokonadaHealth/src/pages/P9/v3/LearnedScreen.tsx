// P9 "מה Kokonada למדה" (V.learned, prototype.html line 1273; DEC-213, ADR-0019): the server sends facets with a copy key
// and counts; the sentence is the app's: one for each key of the server's grammar (strings.learned.ts, drafted for the
// owner), and learned.row.unknown for a key the app does not know, each with its counts and, for a facet the heart rate informed, its note. "לשכוח" per row (H-10) and the reset (H-11) through an erasure dialog; offline,
// nothing changes. Drawn as the prototype draws it: a back bar to the music settings, the title, the intro, the rows as
// a glass group with a glass "לשכוח" pill at the end of each, the retention note and the full-width glass reset button.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, BackBar, Skeleton } from '../../../app/ui/primitives';
import { FirstRead } from '../../../app/ui/FirstRead';
import { PGText } from '../../../design/pg/components/PGText';
import { useLeaveLayer } from '../../../design/pg/components/layers';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { radius, space, spacing } from '../../../app/theme/pebble';
import { GlassCta, Group, PageScroll, Pill, Row } from './kit';
import { SKELETON_ROW, SKELETON_ROWS } from './metrics';
import { isLearnedKey } from '../../../i18n/v3/strings.learned';

/** A note on a glass tile (`.gs.tile`): 14/1.5 at text.2. */
function Tile({ text, live, testID, line = 1.5 }: { text: string; live?: boolean; testID?: string; line?: number }) {
  return (
    <GlassPanel usage="tiles" radius={radius.tile} testID={testID} style={{ paddingHorizontal: spacing.row.padX - space.s2, paddingVertical: space.s12 }}>
      <PGText step="label" tone={2} accessibilityLiveRegion={live ? 'polite' : undefined} style={{ textAlign: 'left', lineHeight: 14 * line }}>{text}</PGText>
    </GlassPanel>
  );
}

export function LearnedScreen() {
  const tr = useT();
  const a = useActions();
  /** The dialog falls as it stands, and is let go when it is down (T-7). */
  const { leave } = useLeaveLayer();
  const { learned, online, serverDown } = useApp(useShallow((s) => ({ learned: s.learned, online: s.online, serverDown: s.serverDown })));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const reachable = online && !serverDown;
  useEffect(() => { void a.loadLearned(); }, [a]);

  const reset = async () => {
    setBusy(true);
    await a.resetLearned();
    setBusy(false);
    setConfirm(false);
  };

  const keep = (
    <PGText step="caption" tone={3} style={{ textAlign: 'left', lineHeight: 12 * 1.45 }}>
      {tr('learned.keep')} {tr('learned.rowsNote')}
    </PGText>
  );

  return (
    <View style={{ flex: 1 }}>
      <PageScroll testID="learned" covered={confirm}>
        {/* The prototype's back bar leads to the music settings (go:music), where this page is opened from. */}
        <BackBar label={tr('music.title')} onPress={() => a.go('music')} />
        <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('learned.title')}</PGText>
        <PGText step="label" tone={2} style={{ textAlign: 'left', lineHeight: 14 * 1.55, marginTop: -space.s4 - space.s2 }}>{tr('learned.intro')}</PGText>
        {!reachable ? <Tile text={tr('learned.offline')} live /> : null}
        {/* Loading: the tiles with the light passing over them; a failed load says so and offers the retry; both only while there is nothing held to show. */}
        <FirstRead waiting={(learned.state === 'idle' || learned.state === 'loading') && !learned.facets.length}
          skeleton={(
            <>
              <View testID="learned-loading" style={{ gap: space.s8 }}>
                {Array.from({ length: SKELETON_ROWS }, (_, i) => <Skeleton key={i} testID="learned-skeleton" heightDp={SKELETON_ROW} radius={radius.tile} />)}
              </View>
              {keep}
            </>
          )}>
          {learned.state === 'error' ? (
            <View testID="learned-error" style={{ gap: space.s8 }}>
              <Tile text={tr('learned.error')} live />
              <GlassCta small testID="learned-retry" label={tr('common.tryAgain')} onPress={() => { void a.loadLearned(); }} />
            </View>
          ) : null}
          {learned.state === 'empty' ? <Tile text={tr('learned.empty')} line={1.55} /> : null}
          {learned.facets.length > 0 && learned.state !== 'empty' ? (
            <Group testID="learned-rows">
              {learned.facets.map((f) => (
                <Row key={f.facetKey} title={isLearnedKey(f.copyKey) ? tr(f.copyKey) : tr('learned.row.unknown')}
                  sub={[f.fromMoments ? tr('learned.fromMoments', { n: f.fromMoments }) : '', f.fromAnswers ? tr('learned.fromAnswers', { n: f.fromAnswers }) : '', f.fromHeart ? tr('learned.fromHeart.note') : ''].filter(Boolean).join(' · ')}
                  trailing={<Pill testID="learned-forget" label={tr('learned.forget')} disabled={!reachable} onPress={() => { void a.forgetFacet(f.facetKey); }} />} />
              ))}
            </Group>
          ) : null}
          {keep}
          {learned.state === 'list' ? <GlassCta testID="learned-reset" label={tr('learned.resetAll')} disabled={!reachable} onPress={() => setConfirm(true)} /> : null}
        </FirstRead>
      </PageScroll>
      {confirm ? (
        <ErasureDialog
          title={tr('lrnreset.title')}
          lines={[]}
          cannotRestore={tr('lrnreset.body')}
          confirm={tr('lrnreset.go')}
          cancel={tr('common.cancel')}
          busy={busy} onBusy={() => a.showToast('saving.wait')}
          onConfirm={() => { void reset(); }}
          onCancel={() => leave(() => setConfirm(false))}
        />
      ) : null}
    </View>
  );
}
