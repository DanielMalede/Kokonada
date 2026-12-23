// P8 moment sheet (prototype SH.moment L642, MOMX L1109, MOMAFTER L1271, MOMREC L1384) and the delete dialog (SH.mdelc L653).
// The sheet draws from what the list already holds (the points, the context, the time) the moment it opens, and fills the
// trail and the track list when the detail arrives. The parts that need a handler the state does not have yet
// (a new set from this moment, changing the fit answer, "gone") are typed props: drawn when given, never a dead button.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { CheckRow } from '../../../app/ui/forms';
import { ErasureDialog, IconButton, Sheet, Txt } from '../../../app/ui/primitives';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { trailKey } from '../../../state/v3/trailCopy';
import type { Fit, MomentDetail, MomentSummary, Reason, Tap } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { PGText } from '../../../design/pg/components/PGText';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { MiniPebble } from '../../P3/v3/MiniPebble';
import { Glyph } from '../../P3/v3/glyphs';
import { SpotifyLogo, isLinkable } from '../../P3/v3/SpotifyMark';
import { GlassCard, GlassCardButton, GlassCta, GlassPill } from '../../P3/v3/pageGlass';
import { timeOf, daysAgo } from './archiveModel';
import { useUi } from '../../../app/ui/primitives';
import { rgba } from '../../../app/theme/pebble';

/** A sheet's head with a cluster of our own (the moment's pebble, title and sub) and the 48dp close cross at the end. */
function SheetHead({ children }: { children: React.ReactNode; align?: 'center' | 'flex-start' }) {
  const tr = useT();
  const a = useActions();
  return (
    <View testID="sheet-head" style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      <IconButton testID="sheet-close" icon="close" accessibilityLabel={tr('common.close')} onPress={() => a.closeSheet()} />
    </View>
  );
}

const FITS: Fit[] = ['yes', 'partial', 'no'];

export type MomentViewProps = {
  summary: MomentSummary | null;
  detail: MomentDetail | null;
  /** The moment cannot be read (deleted on the site or on an earlier phone): the GONE variant (L642 `GONE()`). */
  gone?: boolean;
  playingFromIt: boolean;
  now?: Date;
  /** "New set from this moment" (state: retune). Drawn only when given and the moment has points. */
  onRetune?: () => void;
  /** Change the saved fit answer (state: fit edit). The saved line's "לשנות" link; the chips draw when `onFitPick` is given. */
  onFitEdit?: () => void;
  onFitPick?: (fit: Fit) => void;
  onWhy: () => void;
  onDelete: () => void;
  onOpenTrack: (uri: string) => void;
};

function useDayWord(iso: string | undefined, now: Date) {
  const tr = useT();
  const { lang } = useUi();
  if (!iso) return '';
  const ago = daysAgo(iso, now);
  const d = new Date(iso);
  if (ago === 0) return tr('archive.today');
  if (ago === 1) return tr('archive.yesterday');
  const loc = lang === 'he' ? 'he-IL' : 'en-GB';
  return ago < 7 ? d.toLocaleDateString(loc, { weekday: 'long' }) : d.toLocaleDateString(loc, { day: 'numeric', month: 'short' });
}

/** The mini pebble over a label (`MOMAFTER`'s column: 56dp, a 12sp caption under it). */
function PointsColumn({ taps, label, testID }: { taps: readonly Tap[]; label: string; testID: string }) {
  return (
    <View testID={testID} style={{ alignItems: 'center', gap: 4 }}>
      <MiniPebble taps={taps} size={56} testID={`${testID}.pebble`} />
      <PGText step="caption" tone={2} weight={400}>{label}</PGText>
    </View>
  );
}

function FitChips({ question, onPick }: { question: string; onPick: (f: Fit) => void }) {
  const tr = useT();
  return (
    <GlassCard testID="fit-chips" radius={16} style={{ paddingHorizontal: 14, paddingVertical: 8, gap: 8 }}>
      <PGText step="label" style={{ textAlign: 'left' }}>{question}</PGText>
      <View accessibilityRole="radiogroup" accessibilityLabel={question} style={{ flexDirection: 'row', gap: 8 }}>
        {FITS.map((f) => (
          <View key={f} style={{ flex: 1 }}>
            <GlassPill testID={`fit-${f}`} label={tr(`fit.${f}` as StrKey)} onPress={() => onPick(f)} padStart={16} style={{ alignSelf: 'stretch' }} />
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

export function MomentSheetView({ summary, detail, gone, playingFromIt, now = new Date(), onRetune, onFitEdit, onFitPick, onWhy, onDelete, onOpenTrack }: MomentViewProps) {
  const tr = useT();
  const a = useActions();
  const { c, theme } = useUi();
  const sm = summary ?? (detail as unknown as MomentSummary | null);
  const day = useDayWord(sm?.createdAt, now);
  void playingFromIt;

  if (!gone && !sm) {
    return (
      <Sheet onClose={() => a.closeSheet()} testID="moment-sheet">
        <SheetHead align="flex-start"><View style={{ height: 84 }} /></SheetHead>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24 }}>
          <GlassLink testID="moment-close" label={tr('common.close')} onPress={() => a.closeSheet()} />
          <GlassLink testID="moment-delete" label={tr('moment.delete')} onPress={onDelete} />
        </View>
      </Sheet>
    );
  }
  if (gone || !sm) {
    return (
      <Sheet onClose={() => a.closeSheet()} testID="moment-sheet">
        <SheetHead align="flex-start"><Txt v="voiceS">{tr('moment.gone')}</Txt></SheetHead>
        <PGText step="label" tone={2} testID="moment-gone-sub" style={{ lineHeight: 21, textAlign: 'left' }}>{tr('moment.goneSub')}</PGText>
        <GlassCta testID="moment-close" label={tr('common.close')} onPress={() => a.closeSheet()} />
      </Sheet>
    );
  }

  const taps = sm.taps;
  const word = taps.length ? tr(`mood.${moodAnchorOf(taps)}` as StrKey) : '';
  const title = word || tr('archive.newMoment');
  const sub = [tr('archive.sub.taps'), sm.contextKey ? tr(`ctx.${sm.contextKey}` as StrKey) : ''].filter(Boolean).join(' · ');
  const when = `${day}, ${timeOf(sm.createdAt)}`;
  const answers = detail?.answers ?? sm.answers;
  const reasons = answers.reasons.map((r: Reason) => tr(`why.${r}` as StrKey)).join(', ');
  const fitLine = answers.fit ? tr('moment.fitQ', { a: tr(`fit.${answers.fit}` as StrKey), r: reasons ? ` · ${reasons}` : '' }) : '';
  const after = answers.howNow;
  const trail = detail?.trail ?? [];
  const tracks = detail?.tracks ?? null;

  return (
    <Sheet onClose={() => a.closeSheet()} testID="moment-sheet">
      <SheetHead align="flex-start">
        <View testID="moment-head" style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 6 }}>
          <MiniPebble taps={taps} size={84} testID="moment-pebble" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt v="voiceS" testID="moment-title">{title}</Txt>
            <PGText step="label" tone={2} testID="moment-sub" style={{ textAlign: 'left' }}>{`${sub} · ${when}`}</PGText>
          </View>
        </View>
      </SheetHead>

      {answers.fit ? (
        <GlassCard testID="fit-saved" radius={20} style={{ paddingHorizontal: 15, paddingLeft: 15, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <PGText step="label" tone={2} style={{ flex: 1, textAlign: 'left' }}>{fitLine}</PGText>
          {onFitEdit ? <GlassPill testID="fit-edit" label={tr('moment.change')} onPress={onFitEdit} /> : null}
        </GlassCard>
      ) : onFitPick ? <FitChips question={tr('moment.fitAsk', { time: timeOf(sm.createdAt) })} onPick={onFitPick} /> : null}

      {after ? (
        <GlassCard testID="points-block" radius={20} style={{ paddingHorizontal: 15, paddingVertical: 13 }}>
          <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('moment.points')}</PGText>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', marginTop: 8 }}>
            <PointsColumn testID="points-start" taps={taps} label={tr('moment.atStart')} />
            <PointsColumn testID="points-end" taps={[after]} label={tr('moment.atEnd')} />
          </View>
        </GlassCard>
      ) : null}

      {tracks?.length ? (
        <GlassCard testID="played-tile" radius={20} style={{ paddingHorizontal: 15, paddingVertical: 13 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('moment.whatPlayed')}</PGText>
            <SpotifyLogo on={theme === 'night' ? 'dark' : 'light'} height={18} />
          </View>
          {tracks.map((t) => {
            const uri = `spotify:track:${t.id}`;
            const label = `${t.title}${t.artist ? ` — ${t.artist}` : ''}`;
            return (
              <Pressable48 key={t.id} testID="played-row" accessibilityLabel={tr('moment.played', { title: label })} disabled={!isLinkable(uri)} onPress={() => onOpenTrack(uri)} style={{ alignSelf: 'stretch' }} visualStyle={{ alignSelf: 'stretch' }}>
                <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <PGText step="label" style={{ flex: 1, writingDirection: 'ltr', textAlign: 'left' }}>{label}</PGText>
                  <Glyph name="chevronEnd" size={12} color={rgba(c.text3)} />
                </View>
              </Pressable48>
            );
          })}
          <PGText step="caption" tone={3} style={{ textAlign: 'left', marginTop: 4 }}>{tr('moment.keptUpTo30')}</PGText>
        </GlassCard>
      ) : null}

      {trail.length ? (
        <GlassCard testID="trail-tile" radius={20} style={{ paddingHorizontal: 15, paddingVertical: 13, gap: 8 }}>
          <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('trail.title')}</PGText>
          {trail.map((r, i) => {
            const k = trailKey(r);
            return k ? (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <PGText step="caption" tone={3} style={{ writingDirection: 'ltr', paddingTop: 2 }}>{timeOf(r.at)}</PGText>
                <PGText step="label" style={{ flex: 1, textAlign: 'left', lineHeight: 20 }}>{tr(k)}</PGText>
              </View>
            ) : null;
          })}
        </GlassCard>
      ) : null}

      {sm.kind === 'set' ? (
        <GlassCardButton testID="moment-why" onPress={onWhy} accessibilityLabel={tr('play.why')} style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <PGText step="label" weight={500}>{tr('play.why')}</PGText>
          <Glyph name="chevronEnd" size={14} color={rgba(c.text2)} />
        </GlassCardButton>
      ) : null}

      {taps.length ? (onRetune ? <GlassCta testID="moment-retune" label={tr('moment.retune')} onPress={onRetune} /> : null)
        : <View testID="moment-noretune" style={{ minHeight: 50, borderRadius: 25, borderWidth: 1, borderColor: rgba(c.hairline), alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}><PGText step="label" tone={3} style={{ textAlign: 'center' }}>{tr('moment.retuneNoPoints')}</PGText></View>}

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24 }}>
        <GlassLink testID="moment-close" label={tr('common.close')} onPress={() => a.closeSheet()} />
        <GlassLink testID="moment-delete" label={tr('moment.delete')} onPress={onDelete} />
      </View>
    </Sheet>
  );
}

/** `.link` (L89): a quiet text button, 48dp high, 12dp of padding either side. */
function GlassLink({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable48 testID={testID} accessibilityLabel={label} onPress={onPress}>
      <View style={{ height: 48, paddingHorizontal: 12, justifyContent: 'center' }}><PGText step="label" weight={500}>{label}</PGText></View>
    </Pressable48>
  );
}

export function MomentSheet({ momentId }: { momentId: string }) {
  const tr = useT();
  const a = useActions();
  const { summary, detail, playingFromIt } = useApp(useShallow((s) => ({
    summary: s.moments.items.find((m) => m.momentId === momentId) ?? null,
    detail: s.momentDetail && s.momentDetail.momentId === momentId ? s.momentDetail : null,
    playingFromIt: s.set.momentId === momentId && s.set.phase === 'playing',
  })));
  const [confirm, setConfirm] = useState(false);
  const [forget, setForget] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const day = useDayWord(summary?.createdAt, new Date());

  const del = async () => {
    setBusy(true);
    setFailed(false);
    const r = await a.deleteMoment(momentId, { forget });
    setBusy(false);
    if (r === 'failed') setFailed(true);
  };

  if (confirm) {
    const word = summary?.taps.length ? tr(`mood.${moodAnchorOf(summary.taps)}` as StrKey) : tr('archive.newMoment');
    const which = summary ? `${word}, ${day} ${timeOf(summary.createdAt)}.` : '';
    return (
      <ErasureDialog
        title={tr('mdel.title')}
        lines={[...(which ? [which] : []), ...(playingFromIt ? [tr('mdel.stopsSet')] : [])]}
        cannotRestore={tr('mdel.cannot')}
        confirm={tr('mdel.go')}
        cancel={tr('common.cancel')}
        busy={busy}
        busyLabel={tr('mdel.busy')}
        failed={failed ? `${tr('mdel.failed')} ${tr('mdel.failedSub')}` : undefined}
        onConfirm={() => { void del(); }}
        onCancel={() => setConfirm(false)}
      >
        <CheckRow label={tr('mdel.forget')} checked={forget} onChange={setForget} disabled={busy} />
      </ErasureDialog>
    );
  }

  return (
    <MomentSheetView
      summary={summary} detail={detail} playingFromIt={playingFromIt}
      onWhy={() => { void a.openReceipt(momentId, 'archive'); }}
      onDelete={() => setConfirm(true)}
      onOpenTrack={(uri) => { void a.spotifyOpenApp(uri); }}
    />
  );
}
