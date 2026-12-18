// P8 archive: the moments list (empty, error, list), the moment sheet and the delete dialog (an erasure dialog:
// two equal buttons, "אי אפשר לשחזר", "גם לשכוח" ticked by default; prototype A.mdelgo, H-08).
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, GlassButton, PrimaryButton, QuietButton, ScreenFrame, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { layout, radius, rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { trailKey } from '../../../state/v3/trailCopy';
import type { MomentSummary } from '../../../net/wire';
import type { PendingMoment } from '../../../state/v3/appStore';
import type { StrKey } from '../../../i18n/v3/t';

function dateOf(iso: string, lang: 'he' | 'en') {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short' });
}

function MomentRow({ m }: { m: MomentSummary }) {
  const tr = useT();
  const a = useActions();
  const { c, lang } = useUi();
  const word = m.taps.length ? tr(`mood.${moodAnchorOf(m.taps)}` as StrKey) : '';
  const label = [dateOf(m.createdAt, lang), word, m.answers.fit ? tr(`fit.${m.answers.fit}`) : ''].filter(Boolean).join(' · ');
  return (
    <Pressable testID="moment-row" accessibilityRole="button" accessibilityLabel={label} onPress={() => { void a.openMoment(m.momentId); }}
      style={{ minHeight: spacing.row.minHeight, minWidth: layout.touchTargetMin, paddingHorizontal: spacing.row.padX, paddingVertical: spacing.row.padY, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline), justifyContent: 'center' }}>
      <Txt v="body">{label}</Txt>
    </Pressable>
  );
}

/** A moment saved while offline: it is on the phone only and uploads when the connection is back (SH.pmoment). */
function PendingRow({ m }: { m: PendingMoment }) {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const word = m.taps.length ? tr(`mood.${moodAnchorOf(m.taps)}` as StrKey) : '';
  const label = [tr('archive.pendingRow'), word].filter(Boolean).join(' · ');
  return (
    <Pressable testID="pending-row" accessibilityRole="button" accessibilityLabel={label} onPress={() => a.openSheet({ kind: 'pmoment', clientId: m.clientId })}
      style={{ minHeight: spacing.row.minHeight, minWidth: layout.touchTargetMin, paddingHorizontal: spacing.row.padX, paddingVertical: spacing.row.padY, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline), justifyContent: 'center' }}>
      <Txt v="body">{label}</Txt>
      <Txt v="caption" tone={2}>{tr('archive.pendingWhen')}</Txt>
    </Pressable>
  );
}

function PendingDialog({ clientId }: { clientId: string }) {
  const tr = useT();
  const a = useActions();
  return (
    <ErasureDialog title={tr('pm.title')} lines={[tr('pm.body')]} cannotRestore={tr('pm.cannot')} confirm={tr('pm.go')} cancel={tr('common.cancel')}
      onConfirm={() => a.deletePending(clientId)} onCancel={() => a.closeSheet()} />
  );
}

function MomentSheet({ momentId }: { momentId: string }) {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const { detail, playingFromIt } = useApp(useShallow((s) => ({
    detail: s.momentDetail, playingFromIt: s.set.momentId === momentId && s.set.phase === 'playing',
  })));
  const [confirm, setConfirm] = useState(false);
  const [forget, setForget] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const del = async () => {
    setBusy(true);
    setFailed(false);
    const r = await a.deleteMoment(momentId, { forget });
    setBusy(false);
    if (r === 'failed') setFailed(true);
  };

  return (
    <>
      <Sheet onClose={() => a.closeSheet()} testID="moment-sheet">
        <Txt v="label" tone={2}>{tr('moment.points')}</Txt>
        {detail?.trail.length ? (
          <View style={{ gap: spacing.chip.gap }}>
            <Txt v="label" tone={2}>{tr('trail.title')}</Txt>
            {detail.trail.map((r, i) => { const k = trailKey(r); return k ? <Txt key={i} v="caption">{tr(k)}</Txt> : null; })}
          </View>
        ) : null}
        <GlassButton label={tr('play.why')} onPress={() => { void a.openReceipt(momentId, 'archive'); }} />
        <GlassButton label={tr('moment.delete')} onPress={() => setConfirm(true)} />
        <QuietButton label={tr('common.close')} onPress={() => a.closeSheet()} />
      </Sheet>
      {confirm ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          <ErasureDialog
            title={tr('mdel.title')}
            lines={playingFromIt ? [tr('mdel.stopsSet')] : []}
            cannotRestore={tr('mdel.cannot')}
            confirm={tr('mdel.go')}
            cancel={tr('common.cancel')}
            busy={busy}
            busyLabel={tr('mdel.busy')}
            failed={failed ? `${tr('mdel.failed')} ${tr('mdel.failedSub')}` : undefined}
            onConfirm={() => { void del(); }}
            onCancel={() => setConfirm(false)}
          />
          <Pressable accessibilityRole="checkbox" accessibilityLabel={tr('mdel.forget')} accessibilityState={{ checked: forget, disabled: busy }}
            disabled={busy} onPress={() => setForget((f) => !f)}
            style={{ position: 'absolute', left: 22, right: 22, bottom: 80, minHeight: layout.touchTargetMin, minWidth: layout.touchTargetMin, flexDirection: 'row', alignItems: 'center', gap: space.s12 }}>
            <View style={{ width: 22, height: 22, borderRadius: radius.checkbox, borderWidth: stroke.ring, borderColor: rgba(c.text1), backgroundColor: forget ? rgba(c.text1) : 'transparent' }} />
            <Txt v="label">{tr('mdel.forget')}</Txt>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}

export function ArchiveScreen() {
  const tr = useT();
  const a = useActions();
  const { state, items, sheet, pending } = useApp(useShallow((s) => ({ state: s.moments.state, items: s.moments.items, sheet: s.sheet, pending: s.pendingMoments })));
  useEffect(() => { void a.loadMoments(); }, [a]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenFrame testID="archive">
        <Txt v="voiceM">{tr('archive.moments')}</Txt>
        {pending.length ? (
          <View>
            <Txt v="label" tone={2}>{pending.length === 1 ? tr('archive.pendingOne') : tr('archive.pendingMany', { n: pending.length })}</Txt>
            {pending.map((m) => <PendingRow key={m.clientId} m={m} />)}
          </View>
        ) : null}
        {state === 'empty' && pending.length ? null : state === 'empty' ? (
          <>
            <Txt v="voiceS">{tr('archive.empty.title')}</Txt>
            <Txt v="body" tone={2}>{tr('archive.empty.sub')}</Txt>
            <PrimaryButton label={tr('archive.empty.cta')} onPress={() => a.go('session')} />
          </>
        ) : state === 'error' ? (
          <>
            <Txt v="voiceS">{tr('archive.error.title')}</Txt>
            <Txt v="body" tone={2}>{tr('archive.error.sub')}</Txt>
            <GlassButton label={tr('common.tryAgain')} onPress={() => { void a.loadMoments(); }} />
          </>
        ) : (
          <View>{items.map((m) => <MomentRow key={m.momentId} m={m} />)}</View>
        )}
      </ScreenFrame>
      {sheet?.kind === 'moment' ? <MomentSheet momentId={sheet.momentId} /> : null}
      {sheet?.kind === 'pmoment' ? <PendingDialog clientId={sheet.clientId} /> : null}
    </View>
  );
}
