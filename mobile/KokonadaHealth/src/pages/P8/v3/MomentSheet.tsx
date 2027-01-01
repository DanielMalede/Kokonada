// P8 moment sheet (prototype SH.moment L642, MOMX L1109, MOMAFTER L1271, MOMREC L1384) and the delete dialog (SH.mdelc L653).
// The sheet draws from what the list already holds (the points, the context, the time) the moment it opens, and fills the
// trail and the track list when the detail arrives. Its states are the store's `momentView`: loading (the head from the list),
// ready, gone (deleted on the site or on an earlier phone) and error (could not be read: try again), two different texts.
// The fit answer is changed here (the saved line's "לשנות", then the chips and the reasons) through the store's fit edit;
// "yes" saves at once. The words of the moment are the phone's own (OnPhoneWords): read only to draw them, never passed on.
// The share button is not drawn (it waits for the owner).
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Consequences, ConsequenceHead, ErasureDialog, GlassButton, GlassPanel, MiniPebble, QuietButton, Row, Sheet, Skeleton, ToggleRow, Txt, useUi } from '../../../app/ui/primitives';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { lastSetOf } from '../../../state/v3/boardHeader';
import { momentFacts } from '../../../state/v3/momentFacts';
import { trailKey } from '../../../state/v3/trailCopy';
import type { AppState, FitEdit, MomentViewState } from '../../../state/v3/appStore';
import type { Fit, MomentDetail, MomentSummary, Reason, Tap } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { isolated } from '../../../i18n/v3/format';
import { PGText } from '../../../design/pg/components/PGText';
import { PrimaryButton } from '../../../design/pg/components/Buttons';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { pointsOf } from '../../P3/v3/PageAvatar';
import { SpotifyLogo } from '../../P3/v3/SpotifyMark';
import { clockZoneOf, daysAgo, homeCity, subKeyOf, timeOf } from './archiveModel';
import { phoneZone } from '../../../state/v3/phoneZone';
import { PlayedList } from './PlayedList';
import { rgba, space } from '../../../app/theme/pebble';
import { pm } from '../../pageMetrics';
import { useSecureScreen } from '../../../native/secureScreen';

type WordsView = NonNullable<AppState['momentWords']>;
const TILE = 20;
const TILE_PAD = { paddingHorizontal: pm.n15, paddingVertical: pm.n13 } as const;
const FITS: Fit[] = ['yes', 'partial', 'no'];
const REASONS: Reason[] = ['too_soft', 'too_lively', 'not_style'];

/** A sheet's head with a cluster of our own (the moment's pebble, title and sub). L642-L644 draw no cross: the sheet closes by "סגירה", the scrim and back. */
function SheetHead({ children }: { children: React.ReactNode }) {
  return <View testID="sheet-head" style={{ minWidth: 0 }}>{children}</View>;
}

export type MomentViewProps = {
  /** The store's `momentView`: 'gone' and 'error' are two texts (L642 `GONE()`, and a moment that could not be read). */
  view: MomentViewState;
  summary: MomentSummary | null;
  detail: MomentDetail | null;
  /** The words of the moment, kept only on this phone, with the days left. */
  words?: WordsView | null;
  fitEdit?: FitEdit | null;
  playingFromIt: boolean;
  /** It was saved without a connection and went up when the connection came back (L1368). */
  offlineSaved?: boolean;
  now?: Date;
  /** What the last "new set from this moment" answered, when it stayed on the sheet. */
  retuneNote?: 'no_points' | 'gone' | null;
  onRetune?: () => void;
  /** "שיתוף הרגע": opens the share sheet of this moment (drawn only for a moment with points). */
  onShare?: () => void;
  /** The saved line's "לשנות" link opens the fit edit. */
  onFitEdit?: () => void;
  /** Answers the chips (the question is drawn when this is given and the moment has no answer yet). */
  onFitPick?: (fit: Fit) => void;
  onFitReason?: (r: Reason) => void;
  onFitSave?: () => void;
  onFitSkip?: () => void;
  onRetry?: () => void;
  onWhy: () => void;
  onDelete: () => void;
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
    <View testID={testID} style={{ alignItems: 'center', gap: space.s4 }}>
      <MiniPebble points={pointsOf(taps)} sizeDp={56} testID={`${testID}.pebble`} />
      <PGText step="caption" tone={2} weight={400}>{label}</PGText>
    </View>
  );
}

/** FITC: the question over three pills (yes, partly, no) in one row. */
function FitChips({ question, onPick, busy }: { question: string; onPick: (f: Fit) => void; busy?: boolean }) {
  const tr = useT();
  return (
    <GlassPanel usage="tiles" testID="fit-chips" radius={16} style={{ paddingHorizontal: pm.n14, paddingVertical: space.s8, gap: space.s8 }}>
      <PGText step="label" style={{ textAlign: 'left' }}>{question}</PGText>
      <View accessibilityRole="radiogroup" accessibilityLabel={question} style={{ flexDirection: 'row', gap: space.s8 }}>
        {FITS.map((f) => (
          <GlassButton key={f} testID={`fit-${f}`} size="pill" radio disabled={busy} label={tr(`fit.${f}` as StrKey)} onPress={() => onPick(f)} style={{ flex: 1 }} />
        ))}
      </View>
    </GlassPanel>
  );
}

/** ENDC's "what did not fit?" tile (L1265): the reasons to choose several of, the hint, save or skip. */
function WhyTile({ edit, noLearn, onReason, onSave, onSkip }: { edit: FitEdit; noLearn: boolean; onReason: (r: Reason) => void; onSave: () => void; onSkip: () => void }) {
  const tr = useT();
  return (
    <GlassPanel usage="tiles" testID="fit-reasons" radius={TILE} style={{ ...TILE_PAD, gap: space.s8 }}>
      <Txt v="label" style={{ fontWeight: '500' }}>{tr('end.whatNot')}</Txt>
      <Txt v="caption" tone={2}>{tr(noLearn ? 'end.whyNoLearn' : 'end.whyHint')}</Txt>
      <View accessibilityRole="none" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pm.n6 }}>
        {REASONS.map((r) => (
          <GlassButton key={r} testID={`reason-${r}`} size="chip" multi disabled={edit.saving} selected={edit.reasons.includes(r)} label={tr(`why.${r}` as StrKey)} onPress={() => onReason(r)} />
        ))}
      </View>
      {edit.reasons.includes('not_style') ? <Txt v="caption" tone={2}>{tr('end.notStyleNote')}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: space.s8 }}>
        <GlassButton testID="fit-save" size="cta" disabled={edit.saving} label={tr('common.save')} onPress={onSave} style={{ flex: 1 }} />
        <GlassButton testID="fit-skip" size="cta" disabled={edit.saving} label={tr('common.skip')} onPress={onSkip} style={{ flex: 1 }} />
      </View>
    </GlassPanel>
  );
}

export function MomentSheetView(p: MomentViewProps) {
  const { view, summary, detail, words, fitEdit, offlineSaved, now = new Date(), retuneNote, onRetune, onFitEdit, onFitPick, onFitReason, onFitSave, onFitSkip, onRetry, onShare, onWhy, onDelete } = p;
  const tr = useT();
  const a = useActions();
  const { c, theme, lang } = useUi();
  const sm = summary ?? (detail as unknown as MomentSummary | null);
  const day = useDayWord(sm?.createdAt, now);
  const close = <QuietButton testID="moment-close" underline label={tr('common.close')} onPress={() => a.closeSheet()} />;

  if (view === 'gone' || view === 'error') {
    return (
      <Sheet onClose={() => a.closeSheet()} testID="moment-sheet">
        <SheetHead><Txt v="voiceS" testID={view === 'gone' ? 'moment-gone' : 'moment-error'}>{tr(view === 'gone' ? 'moment.gone' : 'archive.error.title')}</Txt></SheetHead>
        <PGText step="label" tone={2} testID={view === 'gone' ? 'moment-gone-sub' : 'moment-error-sub'} style={{ lineHeight: pm.n21, textAlign: 'left' }}>{tr(view === 'gone' ? 'moment.goneSub' : 'archive.error.sub')}</PGText>
        {view === 'error' && onRetry ? <GlassButton size="cta" testID="moment-retry" label={tr('common.tryAgain')} onPress={onRetry} /> : null}
        <GlassButton size="cta" testID="moment-close" label={tr('common.close')} onPress={() => a.closeSheet()} />
      </Sheet>
    );
  }
  if (!sm) {
    return (
      <Sheet onClose={() => a.closeSheet()} testID="moment-sheet">
        <SheetHead><Skeleton heightDp={84} radius={16} testID="moment-skeleton" /></SheetHead>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.s24 }}>
          {close}
          <QuietButton testID="moment-delete" underline label={tr('moment.delete')} onPress={onDelete} />
        </View>
      </Sheet>
    );
  }

  const facts = momentFacts(sm, now.getTime());
  const taps = facts.start;
  const title = facts.moodKey ? tr(`mood.${facts.moodKey}` as StrKey) : tr('archive.newMoment');
  const sub = offlineSaved ? tr('archive.sub.onPhone') : [tr(subKeyOf(detail?.hrUsed ?? sm.hrUsed)), facts.contextKey ? tr(`ctx.${facts.contextKey}` as StrKey) : ''].filter(Boolean).join(' · ');
  const zone = clockZoneOf(detail?.tz ?? sm.tz, phoneZone());
  const when = `${day}, ${timeOf(sm.createdAt, zone)}${zone ? ` · ${tr('archive.homeClockIn', { city: isolated(homeCity(zone, lang)) })}` : ''}`;
  const reasons = facts.reasons.map((r: Reason) => tr(`why.${r}` as StrKey)).join(', ');
  const fitLine = facts.fit ? tr('moment.fitQ', { a: tr(`fit.${facts.fit}` as StrKey), r: reasons ? ` · ${reasons}` : '' }) : '';
  const trail = detail?.trail ?? [];
  const hasTracks = !!detail?.tracks?.length;
  const noLearn = !!detail?.plan?.noLearn;
  const editing = fitEdit && fitEdit.momentId === sm.momentId ? fitEdit : null;
  const askFit = !facts.fit && !facts.expired && sm.kind === 'set' && !noLearn && !!onFitPick;

  return (
    <Sheet onClose={() => a.closeSheet()} testID="moment-sheet">
      <SheetHead>
        <View testID="moment-head" style={{ flexDirection: 'row', alignItems: 'center', gap: space.s16, marginTop: pm.n6 }}>
          <MiniPebble points={pointsOf(taps)} erased={!facts.hasPoints} sizeDp={84} testID="moment-pebble" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt v="voiceS" testID="moment-title">{title}</Txt>
            <PGText step="label" tone={2} testID="moment-sub" style={{ textAlign: 'left' }}>{`${sub} · ${when}`}</PGText>
          </View>
        </View>
      </SheetHead>

      {offlineSaved ? <Txt v="label" tone={2} testID="moment-offline-note" line={1.55}>{tr('moment.savedOffline')}</Txt> : null}

      {facts.expired ? null : editing ? (
        editing.fit === null || editing.fit === 'yes'
          ? <FitChips question={tr('moment.fitAsk', { time: timeOf(sm.createdAt) })} busy={editing.saving} onPick={(f) => onFitPick?.(f)} />
          : <WhyTile edit={editing} noLearn={noLearn} onReason={(r) => onFitReason?.(r)} onSave={() => onFitSave?.()} onSkip={() => onFitSkip?.()} />
      ) : facts.fit ? (
        <GlassPanel usage="tiles" testID="fit-saved" radius={TILE} style={{ paddingHorizontal: pm.n15, paddingVertical: pm.n6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }}>
          <PGText step="label" tone={2} style={{ flex: 1, textAlign: 'left' }}>{fitLine}</PGText>
          {onFitEdit ? <GlassButton testID="fit-edit" size="pill" label={tr('moment.change')} onPress={onFitEdit} /> : null}
        </GlassPanel>
      ) : askFit ? <FitChips question={tr('moment.fitAsk', { time: timeOf(sm.createdAt) })} onPick={(f) => onFitPick?.(f)} /> : null}

      {facts.end && !facts.expired ? (
        <GlassPanel usage="tiles" testID="points-block" radius={TILE} style={TILE_PAD}>
          <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('moment.points')}</PGText>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', marginTop: space.s8 }}>
            <PointsColumn testID="points-start" taps={taps} label={tr('moment.atStart')} />
            <PointsColumn testID="points-end" taps={[facts.end]} label={tr('moment.atEnd')} />
          </View>
        </GlassPanel>
      ) : null}

      {facts.expired ? (
        <GlassPanel usage="tiles" testID="moment-expired" radius={TILE} style={TILE_PAD}>
          <Txt v="label" tone={2} style={{ lineHeight: pm.n21 }}>{tr('moment.expired')}</Txt>
        </GlassPanel>
      ) : null}

      {words && !facts.expired ? (
        <GlassPanel usage="tiles" testID="words-tile" radius={TILE} style={TILE_PAD}>
          <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('moment.words')}</PGText>
          <PGText step="body" testID="words-text" style={{ marginTop: space.s4, lineHeight: pm.n24, textAlign: 'left' }}>{words.words.read()}</PGText>
          <PGText step="caption" tone={3} style={{ marginTop: space.s4, textAlign: 'left' }}>{tr('moment.leftDays', { n: words.daysLeft })}</PGText>
        </GlassPanel>
      ) : null}

      {hasTracks && !facts.expired ? (
        <GlassPanel usage="tiles" testID="played-tile" radius={TILE} style={TILE_PAD}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: pm.n10, marginBottom: pm.n10 }}>
            <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('moment.whatPlayed')}</PGText>
            <SpotifyLogo on={theme === 'night' ? 'dark' : 'light'} height={20} />
          </View>
          <PlayedList momentId={sm.momentId} variant="tile" />
          <PGText step="caption" tone={3} style={{ textAlign: 'left', marginTop: space.s4 }}>{words ? tr('moment.leftDays', { n: words.daysLeft }) : tr('moment.keptUpTo30')}</PGText>
        </GlassPanel>
      ) : null}

      {trail.length ? (
        <GlassPanel usage="tiles" testID="trail-tile" radius={TILE} style={{ ...TILE_PAD, gap: space.s8 }}>
          <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('trail.title')}</PGText>
          {trail.map((r, i) => {
            const k = trailKey(r);
            return k ? (
              <View key={i} style={{ flexDirection: 'row', gap: pm.n10 }}>
                <PGText step="caption" tone={3} style={{ writingDirection: 'ltr', paddingTop: space.s2 }}>{timeOf(r.at)}</PGText>
                <PGText step="label" style={{ flex: 1, textAlign: 'left', lineHeight: pm.n20 }}>{tr(k)}</PGText>
              </View>
            ) : null;
          })}
        </GlassPanel>
      ) : null}

      {sm.kind === 'set' && !facts.expired ? <Row card testID="moment-why" title={tr('play.why')} chevron onPress={onWhy} accessibilityLabel={tr('play.why')} /> : null}

      {facts.hasPoints ? (onRetune ? <PrimaryButton testID="moment-retune" label={tr('moment.retune')} onPress={onRetune} /> : null)
        : <View testID="moment-noretune" accessible accessibilityState={{ disabled: true }} style={{ minHeight: 50, borderRadius: pm.n25, borderWidth: pm.n1, borderColor: rgba(c.hairline), alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16 }}><PGText step="label" tone={3} style={{ textAlign: 'center' }}>{tr('moment.retuneNoPoints')}</PGText></View>}
      {facts.hasPoints && onShare ? <GlassButton size="cta" testID="moment-share" label={tr('share.title')} onPress={onShare} /> : null}
      {retuneNote ? <Txt v="caption" tone={2} testID="retune-note" live style={{ textAlign: 'center' }}>{tr(retuneNote === 'gone' ? 'moment.gone' : 'moment.retuneNoPoints')}</Txt> : null}

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.s24 }}>
        {close}
        <QuietButton testID="moment-delete" underline label={tr('moment.delete')} onPress={onDelete} />
      </View>
    </Sheet>
  );
}

const DELETES: StrKey[] = ['mdel.item.points', 'mdel.item.activity', 'mdel.item.bodyWord', 'mdel.item.set', 'mdel.item.hr', 'mdel.item.words', 'mdel.item.end', 'mdel.item.answers', 'mdel.item.trail'];
const KEPT: StrKey[] = ['mdel.keep.body', 'mdel.keep.tracks', 'mdel.keep.learned'];

/** SH.mdelc (L653): what goes with the moment, what stays by its retention time (opened by "פרטים"), and the offline note. */
function DeleteWhat() {
  const tr = useT();
  return (
    <View style={{ gap: space.s8 }}>
      <ConsequenceHead>{tr('mdel.willDelete')}</ConsequenceHead>
      <Consequences columns={2} items={DELETES.map((k) => ({ text: tr(k), testID: 'mdel-item' }))} />
    </View>
  );
}

function DeleteKept({ online }: { online: boolean }) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: space.s8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
        <Txt v="label" tone={2}>{tr('mdel.keepNote')}</Txt>
        <Pressable48 testID="mdel-keep-toggle" accessibilityLabel={tr(open ? 'mdel.lessDetails' : 'mdel.details')} accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} visualStyle={{ paddingHorizontal: space.s4 }}>
          <PGText step="label" tone={2} style={{ textDecorationLine: 'underline' }}>{tr(open ? 'mdel.lessDetails' : 'mdel.details')}</PGText>
        </Pressable48>
      </View>
      {open ? <Consequences items={KEPT.map((k) => ({ text: tr(k), testID: 'mdel-kept' }))} /> : null}
      {online ? null : <Consequences ruled items={[{ text: tr('mdel.offlineNote'), testID: 'mdel-offline' }]} />}
    </View>
  );
}

export function MomentSheet({ momentId }: { momentId: string }) {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const { summary, detail, playingFromIt, view, words, fitEdit, latest, online, offlineSaved } = useApp(useShallow((s) => ({
    summary: s.moments.items.find((m) => m.momentId === momentId) ?? null,
    detail: s.momentDetail && s.momentDetail.momentId === momentId ? s.momentDetail : null,
    playingFromIt: s.set.momentId === momentId && s.set.phase === 'playing',
    view: s.momentView, words: s.momentWords, fitEdit: s.fitEdit, latest: lastSetOf(s) === momentId, online: s.online, offlineSaved: s.offlineSaved.includes(momentId),
  })));
  const [confirm, setConfirm] = useState(false);
  const [forget, setForget] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retuneNote, setRetuneNote] = useState<'no_points' | 'gone' | null>(null);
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
        busy={busy} onBusy={() => a.showToast('saving.wait')}
        busyLabel={tr('mdel.busy')}
        failedTitle={tr('mdel.failed')} failedClose={tr('common.cancel')} failed={failed ? tr('mdel.failedSub') : undefined}
        onConfirm={() => { void del(); }}
        onCancel={() => { setFailed(false); setConfirm(false); }} // RA-B28: the next "delete" asks the whole question again, not "try again"
      >
        <DeleteWhat />
        {/* L1317: the row is a glass card with the switch at its end (SWR: 46 x 28, the knob slides and the track fills in .3 s), on by default.
            MDSW (L653): a moment whose details are gone (a.exp) is asked about without it. */}
        {summary && momentFacts(summary, Date.now()).expired ? null : <ToggleRow card testID="mdel-forget" title={tr('mdel.forget')} value={forget} onChange={setForget} disabled={busy} />}
        <DeleteKept online={online} />
      </ErasureDialog>
    );
  }

  return (
    <MomentSheetView
      view={view} summary={summary} detail={detail} words={words} fitEdit={fitEdit} playingFromIt={playingFromIt} retuneNote={retuneNote} offlineSaved={offlineSaved}
      onRetune={async () => { const r = await a.retune(momentId); setRetuneNote(r === 'ok' ? null : r); }}
      onShare={() => a.openSheet({ kind: 'share', momentId })}
      onFitEdit={() => a.fitEditOpen(momentId)}
      onFitPick={latest || fitEdit?.momentId === momentId ? (f) => {
        if (fitEdit?.momentId !== momentId) a.fitEditOpen(momentId);
        void a.fitEditPick(f);
      } : undefined}
      onFitReason={(r) => a.fitEditReason(r)}
      onFitSave={() => { void a.fitEditSave(); }}
      onFitSkip={() => { void (async () => { if (fitEdit?.fit) await a.fitEditPick(fitEdit.fit); await a.fitEditSave(); })(); }}
      onRetry={() => { void a.openMoment(momentId); }}
      onWhy={() => { void a.openReceipt(momentId, 'archive'); }}
      onDelete={() => setConfirm(true)}
    />
  );
}
