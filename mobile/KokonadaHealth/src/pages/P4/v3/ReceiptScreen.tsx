// P4 "למה המוזיקה הזו" (V.receipt, prototype.html L542): the back bar, the title, the sentence of the set with its
// report link, and numbered sections 1 to 5 built only from the moment the server holds (H-06): 1 what the set is built from
// (the points, the body data only when a heart-rate row exists, the activity), 2 what we asked of it (the styles and the
// ranges), 3 where the music is going (the line and its sentences), 4 what changed on the way, 5 what is next or what
// played; the AI disclosure closes the page. Heart rate never shapes a set (DEC-208); the AI service gets only taps,
// context and styles (DEC-215). Opened from the playing screen or from a moment in the archive; the back bar goes there.
import React, { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { BackBar, GlassButton, GlassPanel, Note, Row, RowGroup, ScreenFrame, SectionHead, Txt, useUi } from '../../../app/ui/primitives';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { trailKey } from '../../../state/v3/trailCopy';
import { rgba, space, radius } from '../../../app/theme/pebble';
import type { MomentDetail, PlanSnapshot, SentenceKey } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { PGText } from '../../../design/pg/components/PGText';
import { EnterView } from '../../../design/pg/motion/Enter';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { SpotifyMark } from '../../P3/v3/SpotifyMark';
import { songLabel, songName } from '../../P3/v3/PlayingParts';
import { useSpotifyLabel } from '../../P3/v3/spotifyLabel';
import { curveKey, dashSpans, samplePath, VIEW_H, VIEW_W } from './energyCurve';
import { bidiIsolate } from '../../../design/pg/type/typeScale';
import { accentFill } from '../../accentFill';
import { rangesOf } from './ranges';
import { PlayedList } from '../../P8/v3/PlayedList';
import { pm } from '../../pageMetrics';

const TILE = 20;
const NPT: Record<number, StrKey> = { 1: 'rcpt.npt.1', 2: 'rcpt.npt.2', 3: 'rcpt.npt.3' };

const hhmm = (iso: string): string => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** A change of direction along the set: -1 softer, 1 livelier, at `t` (0 start, 1 end) of the line. */
export type Shift = { d: -1 | 1; t: number };

/** The line (section 3): a drawing of what we asked of the music from the start of the set to its end, never a measurement.
 *  With changes along the way the rest is faint, the part up to the first change solid, and what follows each change dashed
 *  and moved a little toward softer or livelier (prototype LINEP, L1248: 6 units each, at most 16). */
export function EnergyCurve({ dir, soft, shifts }: { dir: PlanSnapshot['dir']; soft: boolean; shifts: Shift[] }) {
  const { c, rtl } = useUi();
  // The accent the screen wears now, as the avatar and the pebble do (L700, `data-accstroke`).
  const accent = usePG().palette.a;
  const [w, setW] = useState(VIEW_W);
  const pts = samplePath(curveKey(dir, soft), 12);
  const sorted = [...shifts].sort((x, y) => x.t - y.t);
  // The prototype mirrors the drawing under a left-to-right app (L1247): the start of the set is at the start edge.
  const px = (x: number) => ((rtl ? x : VIEW_W - x) / VIEW_W) * w;
  const py = (y: number) => (y / VIEW_H) * 64;
  const stroke = 3;
  const frac = (x: number) => (296 - x) / 292;
  // A piece of the line from sample i to i + 1. A dashed stretch is cut inside the piece by the rhythm of the whole path (7 on, 6 off, from the path's start,
  // with the round ends of the prototype's stroke), so a long piece still shows its dashes; a solid one is one stroke.
  const seg = (i: number, key: string, opacity: number, dy: number, dashed: boolean, cum: number) => {
    const p0 = pts[i];
    const q = pts[i + 1];
    const [x0, y0, x1, y1] = [px(p0.x), py(p0.y + dy), px(q.x), py(q.y + dy)];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const piece = (k: string, f0: number, f1: number, grow: number) => {
      const l = (f1 - f0) * len + grow;
      const mx = x0 + (x1 - x0) * ((f0 + f1) / 2);
      const my = y0 + (y1 - y0) * ((f0 + f1) / 2);
      return <View key={k} testID="energy-seg" style={{ position: 'absolute', left: mx - l / 2, top: my - stroke / 2, width: l, height: stroke, borderRadius: stroke / 2, backgroundColor: accent, opacity, transform: [{ rotate: `${angle}rad` }] }} />;
    };
    if (!dashed) return piece(key, 0, 1, 1);
    return dashSpans(cum, Math.hypot(q.x - p0.x, q.y - p0.y)).map(([f0, f1], j) => piece(`${key}.${j}`, f0, f1, stroke));
  };
  // The offset of each stretch after a change: +6 for softer, -6 for livelier, kept within 16.
  let off = 0;
  const offsets = sorted.map((q) => { off = Math.max(-16, Math.min(16, off + (q.d < 0 ? 6 : -6))); return off; });
  let cum = 0;
  const parts = pts.slice(1).map((q, i) => {
    const f = frac(pts[i].x);
    const len = Math.hypot(q.x - pts[i].x, q.y - pts[i].y);
    const here = cum;
    cum += len;
    if (!sorted.length) return seg(i, `s${i}`, 1, 0, false, here);
    const k = sorted.reduce((n, sh, j) => (f >= sh.t ? j : n), -1);
    if (k < 0) return seg(i, `s${i}`, 1, 0, false, here);
    return seg(i, `d${i}`, 1, offsets[k], true, here);
  });
  return (
    <View testID="energy-line" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ flex: 1, minWidth: 0, height: 64, direction: 'ltr' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: py(60), height: 1, backgroundColor: rgba(c.text1), opacity: 0.15 }} />
      {sorted.length ? pts.slice(1).map((_, i) => seg(i, `b${i}`, 0.3, 0, false, 0)) : null}
      {parts}
    </View>
  );
}

function Built({ d, warm }: { d: MomentDetail; warm: boolean }) {
  const tr = useT();
  const hr = d.trail.some((r) => r.src === 'hr') || !!d.hrSource;
  const n = d.taps.length;
  const last = n ? d.taps[n - 1] : null;
  const points = last
    ? tr('rcpt.points.some', { n: NPT[n] ? tr(NPT[n]) : String(n), mood: tr(`mood.${moodAnchorOf([last])}` as StrKey) })
    : tr(hr ? 'rcpt.points.none' : 'rcpt.points.noneNoBody');
  return (
    <>
      <SectionHead>{tr('rcpt.s1')}</SectionHead>
      <GlassPanel usage="tiles" radius={TILE} testID="rcpt-built" style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: pm.n0 }}>
        <Txt v="label" tone={2} style={{ lineHeight: pm.n21 }}>{points}</Txt>
        {hr ? (
          <>
            <Txt v="label" tone={2} style={{ lineHeight: pm.n21 }}>{tr('rcpt.hrNoChange')}</Txt>
            <Txt v="caption" tone={3} style={{ marginTop: space.s2 }}>{tr('rcpt.hrRows')}</Txt>
            {/* L545: where the heart-rate rows came from; the moment carries it only with a current health grant, otherwise nothing is named. */}
            {d.hrSource ? <Txt v="caption" tone={3} testID="rcpt-source" style={{ marginTop: space.s2 }}>{tr('rcpt.source', { src: tr(`bodyScr.source.${d.hrSource}` as StrKey) })}</Txt> : null}
          </>
        ) : n ? <Txt v="label" tone={2} style={{ lineHeight: pm.n21 }}>{tr('rcpt.noBody')}</Txt> : null}
        {warm ? <Txt v="label" tone={2} testID="rcpt-warm" style={{ lineHeight: pm.n21 }}>{tr('rcpt.head.bleWarm')}</Txt> : null}
        <Txt v="label" tone={2} style={{ lineHeight: pm.n21 }}>{d.contextKey ? tr('rcpt.activity', { ctx: tr(`ctx.${d.contextKey}` as StrKey) }) : tr('rcpt.noActivity')}</Txt>
      </GlassPanel>
    </>
  );
}

/** One value of "what we asked": its name and value on a row, a 5dp bar under it (the tempo's range filled, the ceiling's rest striped). */
/** The stripe of the ceiling (L546: 5 dp of ink, 5 of nothing). */
const STRIPE = 5;
const STRIPE_PERIOD = 10;
function ValueBar({ name, value, fill, cap, testID }: { name: string; value: string; fill?: [number, number]; cap?: number; testID: string }) {
  const { c } = useUi();
  const { palette } = usePG();
  const { width: screenW } = useWindowDimensions();
  return (
    <View testID={testID}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt v="label">{name}</Txt>
        <Txt v="label" tone={2}>{value}</Txt>
      </View>
      <View style={{ height: 5, borderRadius: radius.pill, backgroundColor: rgba(c.hairline), marginTop: pm.n6, overflow: 'visible' }}>
        {fill ? <View testID={`${testID}.fill`} style={{ position: 'absolute', top: 0, bottom: 0, start: `${fill[0]}%`, width: `${fill[1] - fill[0]}%`, borderRadius: radius.pill, ...accentFill(palette) }} /> : null}
        {cap ? (
          <>
            {/* L546: the ceiling's rest is a 5 on / 5 off stripe in the third ink at .7, not a block. The bar is never wider than the screen. */}
            <View testID={`${testID}.stripes`} style={{ position: 'absolute', top: 0, bottom: 0, start: `${cap}%`, end: 0, flexDirection: 'row', overflow: 'hidden', opacity: 0.7, direction: 'ltr' }}>
              {Array.from({ length: Math.ceil(screenW / STRIPE_PERIOD) }, (_, i) => <View key={i} testID={`${testID}.stripe`} style={{ width: STRIPE, marginEnd: STRIPE, backgroundColor: rgba(c.text3) }} />)}
            </View>
            <View testID={`${testID}.marker`} style={{ position: 'absolute', top: -4, bottom: -4, start: `${cap}%`, width: 2, backgroundColor: rgba(c.text1) }} />
          </>
        ) : null}
      </View>
    </View>
  );
}

function Asked({ d }: { d: MomentDetail }) {
  const tr = useT();
  const plan: PlanSnapshot | null = d.plan;
  const styles = plan?.styles.length ? plan.styles.map((k) => tr(`style.${k}` as StrKey)).join(', ') : tr('rcpt.styles.all');
  const last = d.taps.length ? d.taps[d.taps.length - 1].y : null;
  const r = rangesOf(plan ? plan.line.start : last);
  return (
    <>
      <SectionHead>{tr('rcpt.s2')}</SectionHead>
      <GlassPanel usage="tiles" radius={TILE} testID="rcpt-asked" style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: pm.n13 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: pm.n10 }}>
          <Txt v="label">{tr('rcpt.styles')}</Txt>
          <Txt v="label" tone={2} style={{ flexShrink: 1, textAlign: 'right' }}>{styles}</Txt>
        </View>
        <Txt v="caption" tone={2}>{tr('rcpt.ranges.note')}</Txt>
        <ValueBar testID="val-tempo" name={tr('rcpt.val.tempo')} value={bidiIsolate(`${r.tempo.lo}–${r.tempo.hi} BPM`)} fill={[r.tempo.fillFrom, r.tempo.fillTo]} />
        <ValueBar testID="val-energy" name={tr('rcpt.val.energy')} value={tr('rcpt.val.capTo', { n: r.cap })} cap={r.cap} />
        <ValueBar testID="val-acoustic" name={tr('rcpt.val.acoustic')} value={tr(`rcpt.val.${r.acoustic}` as StrKey)} />
      </GlassPanel>
    </>
  );
}

function Going({ d }: { d: MomentDetail }) {
  const tr = useT();
  const plan: PlanSnapshot | null = d.plan;
  const dir = plan?.dir ?? 'auto';
  const soft = d.trail.some((r) => r.kind === 'start_offer_accepted');
  const total = d.tracks?.length || 5;
  const shifts: Shift[] = d.trail
    // A press bends the line only when the server says it changed the songs (H-06 `changed`: true; absent claims nothing, for a press and an accepted offer alike; BE-889, BE-869).
    .filter((r) => (r.kind === 'steer' || r.kind === 'offer_accepted') && r.changed === true && r.d !== null)
    .map((r) => ({ d: r.d as -1 | 1, t: Math.max(0.05, Math.min(0.95, r.atTrack / total)) }));
  return (
    <>
      <SectionHead>{tr('rcpt.s3')}</SectionHead>
      <GlassPanel usage="tiles" radius={TILE} testID="rcpt-going" style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: space.s8 }}>
        <View style={{ flexDirection: 'row', gap: space.s8, alignItems: 'stretch' }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ justifyContent: 'space-between', paddingVertical: space.s2 }}>
            <Txt v="caption" tone={3}>{tr('steer.livelier')}</Txt>
            <Txt v="caption" tone={3}>{tr('steer.softer')}</Txt>
          </View>
          {plan ? <EnergyCurve dir={dir} soft={soft} shifts={shifts} /> : <View style={{ flex: 1 }} />}
        </View>
        <Txt v="label" tone={2} style={{ fontSize: pm.n13, lineHeight: pm.n18p85 }}>{dir === 'auto' ? tr('rcpt.dir.auto') : tr('rcpt.dir.chose', { dir: tr(`dir.${dir}` as StrKey), as: tr(`rcpt.dir.as.${dir}` as StrKey) })}</Txt>
        {soft ? <Txt v="label" tone={2} style={{ fontSize: pm.n13, lineHeight: pm.n18p85 }}>{tr('rcpt.softStart')}</Txt> : null}
        {shifts.length ? <Txt v="label" tone={2} style={{ fontSize: pm.n13, lineHeight: pm.n18p85 }}>{tr('rcpt.dashNote')}</Txt> : null}
        <Txt v="caption" tone={3}>{tr('rcpt.dir.note')}</Txt>
        {plan?.noLearn ? <Txt v="caption" tone={3}>{tr('rcpt.noLearn')}</Txt> : null}
      </GlassPanel>
    </>
  );
}


/** Section 4 (TRAILH, L1253): the set's start, then each change with its time (12sp, third level) and its sentence. */
function Changed({ d }: { d: MomentDetail }) {
  const tr = useT();
  const n = d.taps.length;
  const start = tr('rcpt.trail.start', { x: n ? tr(NPT[n] ?? 'rcpt.npt.3') : tr('rcpt.trail.context') });
  const rows = d.trail.flatMap((r) => { const key = trailKey(r); return key ? [{ at: r.at, text: tr(key) }] : []; });
  const all = [{ at: d.createdAt, text: start }, ...rows];
  return (
    <>
      <SectionHead>{tr('rcpt.s4')}</SectionHead>
      <GlassPanel usage="tiles" radius={TILE} testID="rcpt-changed" style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: pm.n10 }}>
        {all.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: pm.n10, alignItems: 'flex-start' }}>
            <Txt v="caption" tone={3} style={{ minWidth: 36, paddingTop: space.s2 }}>{hhmm(r.at)}</Txt>
            <Txt v="label" style={{ flex: 1 }}>{r.text}</Txt>
          </View>
        ))}
        {rows.length ? null : <Txt v="label" tone={2}>{tr('rcpt.noTrail')}</Txt>}
      </GlassPanel>
    </>
  );
}

/** Section 5: the next two tracks while the set plays; what played once it has ended or from the archive (the titles the store asks Spotify for
 *  when the receipt opens: loading, ready, a track with no name, cannot load). The logo and its words sit in the label row. */
function NextUp({ d, playingNow }: { d: MomentDetail; playingNow: boolean }) {
  const tr = useT();
  const a = useActions();
  const queue = useApp(useShallow((s) => s.tracks.slice(s.player.index + 1, s.player.index + 3)));
  const playLabel = useSpotifyLabel('play');
  const live = playingNow && queue.length > 0;
  const played = !live && !d.tracksExpired && !!d.tracks?.length;
  if (!live && !played) return null;
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: pm.n10, marginHorizontal: pm.n6, marginTop: pm.n6 }}>
        <Txt v="caption" tone={3} style={{ fontSize: pm.n12p5, fontWeight: '500', letterSpacing: pm.n0p4 }}>{tr(live ? 'rcpt.s5.next' : 'rcpt.s5.played')}</Txt>
        <SpotifyMark uri={null} variant="inline" />
      </View>
      {live ? (
        <RowGroup testID="rcpt-tracks">
          {queue.map((t, i) => (
            <Row key={`${t.uri}:${i}`} testID="rcpt-track" title={songName(t, tr)} sub={t.artist ?? ''}
              accessibilityLabel={songLabel(t, tr)}
              onPress={() => { void a.spotifyOpenApp(t.uri); }}
              trailing={<Txt v="caption" tone={2} style={{ fontWeight: '600', letterSpacing: pm.n0p6 }}>{playLabel}</Txt>} />
          ))}
        </RowGroup>
      ) : <PlayedList momentId={d.momentId} variant="group" />}
    </>
  );
}

/** The closing paragraph (L548): where the data goes, in full, then the not-a-medical-device line; never clipped. */
function Goes() {
  const tr = useT();
  const { bgOffers, strap, consent } = useApp(useShallow((s) => ({ bgOffers: s.device.prefs.bgOffers, strap: !!s.device.strap.name, consent: !!s.grantId })));
  const bg = bgOffers && strap ? tr('rcpt.bg.on') : consent ? tr('rcpt.bg.wait') : tr('rcpt.bg.off');
  return <Txt v="caption" tone={2} testID="rcpt-goes" style={{ lineHeight: pm.n18, paddingHorizontal: space.s4, paddingTop: space.s4 }}>{tr('rcpt.s3.body', { bg })}</Txt>;
}

export function ReceiptScreen() {
  const tr = useT();
  const a = useActions();
  const { bleWarm, receipt, detail, online, liveMoment, phase } = useApp(useShallow((s) => ({ bleWarm: s.bleWarm, receipt: s.receipt, detail: s.momentDetail, online: s.online, liveMoment: s.set.momentId, phase: s.set.phase })));
  // The strap is still settling in the set this receipt belongs to (L1244 says it in the head, L545 again in section 1).
  const warm = !!detail && bleWarm && phase === 'playing' && liveMoment === detail.momentId;
  const ready = receipt.state === 'ready' && detail;
  const head: SentenceKey | null = detail
    ? warm ? 'rcpt.head.bleWarm' : ((detail.plan?.dir ?? 'auto') === 'auto' ? (detail.taps.length ? 'rcpt.head.auto' : 'rcpt.head.autoNone') : (`rcpt.head.${detail.plan?.dir}` as SentenceKey))
    : null;
  return (
    <ScreenFrame testID="receipt">
      <BackBar testID="receipt-back" label={tr(receipt.back === 'playing' ? 'rcpt.back.playing' : 'archive.tab')} onPress={() => a.back()} />
      <PGText step="voice.m" accessibilityRole="header" style={{ textAlign: 'left' }}>{tr('rcpt.title')}</PGText>
      {receipt.state === 'loading' || receipt.state === 'idle' ? <Txt v="body" tone={2} live>{tr('rcpt.loading')}</Txt> : null}
      {receipt.state === 'gone' || receipt.state === 'error' ? (
        <View style={{ gap: space.s12, alignItems: 'flex-start' }}>
          <Txt v="body" tone={2}>{tr('rcpt.gone')}</Txt>
          {receipt.state === 'error' && receipt.momentId ? <GlassButton label={tr('common.tryAgain')} onPress={() => { void a.openReceipt(receipt.momentId as string, receipt.back); }} /> : null}
        </View>
      ) : null}
      {ready && head ? (
        <>
          {!online ? <EnterView joins style={{ flex: 0 }}><Note>{tr('rcpt.stale')}</Note></EnterView> : null}
          <GlassPanel usage="tiles" radius={TILE} testID="rcpt-head" style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15 }}>
            <Txt v="voiceS" role="text" style={{ lineHeight: pm.n30 }}>{tr(head)}</Txt>
            <Pressable testID="rcpt-report" accessibilityRole="button" accessibilityLabel={tr('aireport.title')} onPress={() => a.openSheet({ kind: 'aireport', sentence: tr(head), momentId: detail.momentId, sentenceKey: head })}
              style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' }}>
              <Txt v="label" tone={2} style={{ textDecorationLine: 'underline' }}>{tr('aireport.title')}</Txt>
            </Pressable>
          </GlassPanel>
          <Built d={detail} warm={warm} />
          <Asked d={detail} />
          <Going d={detail} />
          <Changed d={detail} />
          <NextUp d={detail} playingNow={receipt.back === 'playing' && liveMoment === detail.momentId && phase === 'playing'} />
          <Goes />
        </>
      ) : null}
    </ScreenFrame>
  );
}
