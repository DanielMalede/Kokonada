// P4 "למה המוזיקה הזו" (V.receipt): four numbered sections built only from the moment the server holds (H-06):
// 1 what the set is built from (the points, the activity, and the body data only when a heart-rate row exists),
// 2 what we asked of it (direction, styles, the energy line), 3 where the data goes (the AI disclosure in full) and
// 4 what changed on the way. Heart rate never shapes a set (DEC-208); the AI service gets only taps, context and
// styles (DEC-215). Opened from the playing screen or from a moment in the archive; "חזרה" goes back there.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, QuietButton, ScreenFrame, Txt, useUi } from '../../../app/ui/primitives';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { trailKey } from '../../../state/v3/trailCopy';
import { rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import type { MomentDetail, PlanSnapshot } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';

const LINE_W = 240;
const LINE_H = 56;
const DOT = 10;

/** The energy the set was asked for, from where it starts to where it ends: a straight line between two dots, drawn
 *  with views (a drawing, not a measurement; the sentence under it says so). Values run from -1 (softer) to 1. */
function EnergyLine({ start, end }: { start: number; end: number }) {
  const { c } = useUi();
  const y = (v: number) => ((1 - Math.max(-1, Math.min(1, v))) / 2) * (LINE_H - DOT) + DOT / 2;
  const y0 = y(start);
  const y1 = y(end);
  const len = Math.hypot(LINE_W - DOT, y1 - y0);
  const angle = Math.atan2(y1 - y0, LINE_W - DOT);
  return (
    <View testID="energy-line" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: LINE_W, height: LINE_H, direction: 'ltr', alignSelf: 'center' }}>
      <View style={{ position: 'absolute', left: DOT / 2 + ((LINE_W - DOT) - len) / 2, top: (y0 + y1) / 2 - stroke.ring / 2, width: len, height: stroke.ring, backgroundColor: rgba(c.text2), transform: [{ rotate: `${angle}rad` }] }} />
      <View style={{ position: 'absolute', left: 0, top: y0 - DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: rgba(c.text1) }} />
      <View style={{ position: 'absolute', left: LINE_W - DOT, top: y1 - DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: rgba(c.text1) }} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.s8 }}>
      <Txt v="label" tone={2}>{title}</Txt>
      {children}
    </View>
  );
}

const NPT: Record<number, StrKey> = { 1: 'rcpt.npt.1', 2: 'rcpt.npt.2', 3: 'rcpt.npt.3' };

function Built({ d }: { d: MomentDetail }) {
  const tr = useT();
  const hr = d.trail.some((r) => r.src === 'hr');
  const n = d.taps.length;
  const last = n ? d.taps[n - 1] : null;
  const points = last
    ? tr('rcpt.points.some', { n: NPT[n] ? tr(NPT[n]) : String(n), mood: tr(`mood.${moodAnchorOf([last])}` as StrKey) })
    : tr(hr ? 'rcpt.points.none' : 'rcpt.points.noneNoBody');
  return (
    <Section title={tr('rcpt.s1')}>
      <Txt v="body">{points}</Txt>
      <Txt v="body">{d.contextKey ? tr('rcpt.activity', { ctx: tr(`ctx.${d.contextKey}` as StrKey) }) : tr('rcpt.noActivity')}</Txt>
      {hr ? (
        <>
          <Txt v="body">{tr('rcpt.hrNoChange')}</Txt>
          <Txt v="caption" tone={2}>{tr('rcpt.hrRows')}</Txt>
        </>
      ) : n ? <Txt v="body">{tr('rcpt.noBody')}</Txt> : null}
    </Section>
  );
}

function Asked({ d }: { d: MomentDetail }) {
  const tr = useT();
  const plan: PlanSnapshot | null = d.plan;
  const dir = plan?.dir ?? 'auto';
  const head: StrKey = dir === 'auto' ? (d.taps.length ? 'rcpt.head.auto' : 'rcpt.head.autoNone') : (`rcpt.head.${dir}` as StrKey);
  const styles = plan?.styles.length ? plan.styles.map((k) => tr(`style.${k}` as StrKey)).join(', ') : tr('rcpt.styles.all');
  return (
    <Section title={tr('rcpt.s2')}>
      <Txt v="body">{tr(head)}</Txt>
      {plan ? <EnergyLine start={plan.line.start} end={plan.line.end} /> : null}
      <Txt v="body">{dir === 'auto' ? tr('rcpt.dir.auto') : tr('rcpt.dir.chose', { dir: tr(`dir.${dir}` as StrKey), as: tr(`rcpt.dir.as.${dir}` as StrKey) })}</Txt>
      <Txt v="caption" tone={2}>{tr('rcpt.dir.note')}</Txt>
      <Txt v="body">{`${tr('rcpt.styles')}: ${styles}`}</Txt>
      {plan?.noLearn ? <Txt v="body">{tr('rcpt.noLearn')}</Txt> : null}
    </Section>
  );
}

function Goes() {
  const tr = useT();
  const { bgOffers, strap, consent } = useApp(useShallow((s) => ({ bgOffers: s.device.prefs.bgOffers, strap: !!s.device.strap.name, consent: !!s.grantId })));
  const bg = bgOffers && strap ? tr('rcpt.bg.on') : consent ? tr('rcpt.bg.wait') : tr('rcpt.bg.off');
  return (
    <Section title={tr('rcpt.s3')}>
      <Txt v="body">{tr('rcpt.s3.body', { bg })}</Txt>
    </Section>
  );
}

function Changed({ d }: { d: MomentDetail }) {
  const tr = useT();
  const rows = d.trail.map(trailKey).filter((k): k is StrKey => k !== null);
  return (
    <Section title={tr('rcpt.s4')}>
      {rows.length ? rows.map((k, i) => <Txt key={i} v="body">{tr(k)}</Txt>) : <Txt v="body">{tr('rcpt.noTrail')}</Txt>}
    </Section>
  );
}

function Played({ d }: { d: MomentDetail }) {
  const tr = useT();
  if (d.tracksExpired || !d.tracks?.length) return null;
  return (
    <Section title={tr('rcpt.played')}>
      {d.tracks.map((t) => <Txt key={t.id} v="body">{`${t.title} · ${t.artist}`}</Txt>)}
    </Section>
  );
}

export function ReceiptScreen() {
  const tr = useT();
  const a = useActions();
  const { receipt, detail, online } = useApp(useShallow((s) => ({ receipt: s.receipt, detail: s.momentDetail, online: s.online })));
  const ready = receipt.state === 'ready' && detail;
  return (
    <ScreenFrame testID="receipt">
      <View style={{ alignItems: 'flex-start' }}>
        <QuietButton label={tr(receipt.back === 'playing' ? 'rcpt.back.playing' : 'archive.tab')} onPress={() => a.back()} />
      </View>
      <Txt v="voiceM">{tr('rcpt.title')}</Txt>
      {receipt.state === 'loading' || receipt.state === 'idle' ? <Txt v="body" tone={2} live>{tr('rcpt.loading')}</Txt> : null}
      {receipt.state === 'gone' || receipt.state === 'error' ? (
        <View style={{ gap: spacing.dialog.gap, alignItems: 'flex-start' }}>
          <Txt v="body" tone={2}>{tr('rcpt.gone')}</Txt>
          {receipt.state === 'error' && receipt.momentId ? <GlassButton label={tr('common.tryAgain')} onPress={() => { void a.openReceipt(receipt.momentId as string, receipt.back); }} /> : null}
        </View>
      ) : null}
      {ready ? (
        <>
          {!online ? <Txt v="caption" tone={2} live>{tr('rcpt.stale')}</Txt> : null}
          <Built d={detail} />
          <Asked d={detail} />
          <Goes />
          <Changed d={detail} />
          <Played d={detail} />
        </>
      ) : null}
    </ScreenFrame>
  );
}
