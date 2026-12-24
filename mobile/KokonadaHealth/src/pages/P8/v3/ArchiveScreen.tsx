// P8 archive (prototype V.archive, L564-L577): the title row with the avatar, the two-part glass tab ("רגעים" / "7 ימים"),
// the moments in day groups, each a glass card with the mini pebble of its points, a title, a sub line and the clock time;
// the moments waiting to sync above them; the loading bars, the error, the empty state; and the 7-day view (the average
// pebble of each day, the map of the week's points, the count of sets, the disclaimer). The moment sheet and the
// pending / delete dialogs live in MomentSheet.tsx; the root imports them from here.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, GlassButton, GlassPanel, MiniPebble, PrimaryButton, Row, ScreenFrame, SectionHead, Segmented, Txt, useUi } from '../../../app/ui/primitives';
import { moodColors, radius, space } from '../../../app/theme/pebble';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import type { MomentSummary, Tap } from '../../../net/wire';
import type { PendingMoment } from '../../../state/v3/appStore';
import type { StrKey } from '../../../i18n/v3/t';
import { PGText } from '../../../design/pg/components/PGText';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { rgbaString } from '../../../design/pg/color/colour';
import { AvatarButton, pointsOf } from '../../P3/v3/PageAvatar';
import { EnterView } from '../../../design/pg/motion/Enter';
import { groupByDay, isFirstWeek, timeOf, weekDays, weekPoints, weekSetCount, weekSummary, type DayGroup } from './archiveModel';
import { pm } from '../../pageMetrics';
import { MiniLayer, MiniRoom } from '../../MiniOver';

export { MomentSheet } from './MomentSheet';

/** The day header of a group: "היום", "אתמול", the weekday inside the week, then the date. */
function dayLabel(g: DayGroup<unknown>, lang: 'he' | 'en', tr: ReturnType<typeof useT>): string {
  if (g.ago === 0) return tr('archive.today');
  if (g.ago === 1) return tr('archive.yesterday');
  const loc = lang === 'he' ? 'he-IL' : 'en-GB';
  return g.ago < 7 ? g.date.toLocaleDateString(loc, { weekday: 'long' }) : g.date.toLocaleDateString(loc, { day: 'numeric', month: 'short' });
}

const ctxLabel = (tr: ReturnType<typeof useT>, k: MomentSummary['contextKey']) => (k ? tr(`ctx.${k}` as StrKey) : '');

/** The shape every list card shares: the pebble, a title over a sub line, and what sits at the end (a `Row card`, L576). */
function MomentCard({ taps, title, sub, end, onPress, accessibilityLabel, testID }: {
  taps: readonly Tap[]; title: string; sub: string; end: React.ReactNode; onPress: () => void; accessibilityLabel: string; testID: string;
}) {
  return <Row card testID={testID} title={title} sub={sub} leading={<MiniPebble points={pointsOf(taps)} sizeDp={44} testID="row-pebble" />} trailing={end} onPress={onPress} accessibilityLabel={accessibilityLabel} />;
}

function MomentRow({ m }: { m: MomentSummary }) {
  const tr = useT();
  const a = useActions();
  const word = m.taps.length ? tr(`mood.${moodAnchorOf(m.taps)}` as StrKey) : '';
  const title = word || tr('archive.newMoment');
  const sub = [tr('archive.sub.taps'), ctxLabel(tr, m.contextKey)].filter(Boolean).join(' · ');
  const time = timeOf(m.createdAt);
  const fit = m.answers.fit ? tr(`fit.${m.answers.fit}` as StrKey) : '';
  return (
    <MomentCard testID="moment-row" taps={m.taps} title={title} sub={sub} accessibilityLabel={[title, sub, fit, time].filter(Boolean).join(' · ')}
      onPress={() => { void a.openMoment(m.momentId); }}
      end={<PGText step="caption" tone={3} testID="row-time" style={{ writingDirection: 'ltr', textAlign: 'right' }}>{time}</PGText>} />
  );
}

/** A moment saved while offline: on the phone only, it uploads when the connection is back (SH.pmoment). */
function PendingRow({ m }: { m: PendingMoment }) {
  const tr = useT();
  const a = useActions();
  const hairline = rgbaString(usePG().t.hairline);
  const title = tr('archive.newMoment');
  const sub = tr('archive.pendingWhen');
  return (
    <MomentCard testID="pending-row" taps={m.taps.length ? m.taps : [{ x: 0.3, y: 0.2 }]} title={title} sub={sub} accessibilityLabel={[title, tr('archive.pendingRow'), sub].join(' · ')}
      onPress={() => a.openSheet({ kind: 'pmoment', clientId: m.clientId })}
      end={(
        <View testID="pending-pill" style={{ height: 28, paddingHorizontal: space.s12, borderRadius: pm.n14, borderWidth: pm.n1, borderColor: hairline, alignItems: 'center', justifyContent: 'center' }}>
          <PGText step="caption" weight={400}>{tr('archive.pendingRow')}</PGText>
        </View>
      )} />
  );
}

export function PendingDialog({ clientId }: { clientId: string }) {
  const tr = useT();
  const a = useActions();
  return (
    <ErasureDialog title={tr('pm.title')} lines={[tr('pm.body')]} cannotRestore={tr('pm.cannot')} confirm={tr('pm.go')} cancel={tr('common.cancel')}
      onConfirm={() => a.deletePending(clientId)} onCancel={() => a.closeSheet()} />
  );
}

/** One glass card of the loading list (L573: 64dp, 18dp corners, resting opacity 1 - 0.15 i). It pulses the way the prototype's `fade 1.2s ${i * 0.1}s infinite
 *  alternate` does: from clear up to its own opacity and back, each card 100 ms after the one before it. Under reduced motion it stands still at its own opacity. */
function PulseCard({ i }: { i: number }) {
  const { motion } = usePG();
  const still = motion.skeletonMs === 0;
  const base = 1 - i * OPACITY_STEP;
  const p = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) { p.setValue(1); return undefined; }
    const half = (to: number) => Animated.timing(p, { toValue: to, duration: PULSE_MS, easing: Easing.bezier(0.25, 0.1, 0.25, 1), useNativeDriver: true });
    const run = Animated.sequence([Animated.delay(i * PULSE_STAGGER_MS), Animated.timing(p, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.loop(Animated.sequence([half(1), half(0)]))]);
    run.start();
    return () => run.stop();
  }, [still, i, p]);
  return (
    <Animated.View testID="skeleton-bar" style={{ opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0, base] }) }}>
      <GlassPanel usage="tiles" testID="skeleton-glass" radius={pm.n18} style={{ height: CARD_H }} />
    </Animated.View>
  );
}
const PULSE_MS = 1200;
const OPACITY_STEP = 0.15;
const CARD_H = 64;
const PULSE_STAGGER_MS = 100;

/** Five glass cards that pulse while the moments load (L573). */
export function Skeleton() {
  return (
    <View testID="archive-loading" accessible accessibilityLabel="…" style={{ gap: pm.n6, marginTop: space.s8 }}>
      {[1, 2, 3, 4, 5].map((i) => <PulseCard key={i} i={i} />)}
    </View>
  );
}

function CenterMessage({ title, sub, children, role }: { title: string; sub: string; children?: React.ReactNode; role?: 'alert' }) {
  return (
    <View accessibilityRole={role} style={{ marginTop: pm.n110, paddingHorizontal: pm.n14, alignItems: 'center', gap: pm.n6 }}>
      <Txt v="voiceS" style={{ textAlign: 'center' }}>{title}</Txt>
      <PGText step="label" tone={2} style={{ textAlign: 'center', lineHeight: pm.n21 }}>{sub}</PGText>
      {children ? <View style={{ marginTop: space.s16, width: 200 }}>{children}</View> : null}
    </View>
  );
}

/** L577 `mqretry`: a deletion the server has not received yet, shown while the server can be reached, with a button that sends it again. */
function OwedDeletes() {
  const tr = useT();
  const a = useActions();
  const owed = useApp((s) => s.pendingDeletes.length > 0 && s.online);
  if (!owed) return null;
  return (
    <View accessibilityLiveRegion="polite" testID="owed-deletes">
      <GlassPanel usage="tiles" radius={20} style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: space.s8 }}>
        <Txt v="label" tone={2}>{tr('archive.owedDelete')}</Txt>
        <GlassButton size="cta" testID="owed-retry" label={tr('archive.owedRetry')} onPress={() => { void a.retryDeletes(); }} />
      </GlassPanel>
    </View>
  );
}

function Moments({ groups, pending, lang }: { groups: DayGroup<MomentSummary>[]; pending: PendingMoment[]; lang: 'he' | 'en' }) {
  const tr = useT();
  return (
    <View style={{ gap: pm.n6 }}>
      <OwedDeletes />
      {pending.length ? (
        <>
          <SectionHead testID="pending-label">{tr('archive.waitingSync')}</SectionHead>
          {pending.map((m) => <PendingRow key={m.clientId} m={m} />)}
        </>
      ) : null}
      {groups.map((g) => (
        <React.Fragment key={g.key}>
          <SectionHead testID="day-label">{dayLabel(g, lang, tr)}</SectionHead>
          {g.items.map((m) => <MomentRow key={m.momentId} m={m} />)}
        </React.Fragment>
      ))}
    </View>
  );
}

/** The sentence beside the map (L573): which side the marks of the week lean to, or how many there are while there are fewer than three. */
function WeekSentence({ points }: { points: Tap[] }) {
  const tr = useT();
  const s = weekSummary(points);
  if (s.kind === 'few') {
    return (
      <View testID="week-sentence" style={{ flex: 1 }}>
        <Txt v="voiceS" style={{ lineHeight: pm.n29 }}>{tr('archive.sum.few')}</Txt>
        <PGText step="label" tone={2} style={{ marginTop: space.s4, lineHeight: pm.n20, textAlign: 'left' }}>{tr(s.n === 0 ? 'archive.sum.few.none' : s.n === 1 ? 'archive.sum.few.one' : 'archive.sum.few.n', { n: s.n })}</PGText>
      </View>
    );
  }
  const side = s.pleasant ? 'pleasant' : 'unpleasant';
  return (
    <View testID="week-sentence" style={{ flex: 1 }}>
      <Txt v="voiceS" style={{ lineHeight: pm.n29 }}>{tr(`archive.sum.${side}` as StrKey)}</Txt>
      <PGText step="label" tone={2} style={{ marginTop: space.s4, lineHeight: pm.n20, textAlign: 'left' }}>{tr(`archive.sum.body.${side}${s.energetic ? 'More' : 'Less'}` as StrKey, { n: s.n })}</PGText>
    </View>
  );
}

/** The resting heart rate of the week (L573). The server sends the newest resting sample, not an average of seven days, so the tile draws only
 *  what is true without body data: that it will appear after connecting. With data connected nothing is said (no average exists to show). */
function RestingTile() {
  const tr = useT();
  const consent = useApp((s) => !!s.grantId);
  if (consent) return null;
  return (
    <GlassPanel usage="tiles" testID="tile-resting-week" radius={radius.tile} style={{ paddingHorizontal: pm.n15, paddingVertical: pm.n13 }}>
      <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('bodyScr.restHr')}</PGText>
      <PGText step="caption" tone={2} style={{ marginTop: pm.n6, textAlign: 'left' }}>{tr('archive.rest.none')}</PGText>
    </GlassPanel>
  );
}

/** The map of the week: a 112dp circle with a cross, each point a 7dp dot at 50% +- 42% (L160 `.vamap`, L573). */
function WeekMap({ points }: { points: Tap[] }) {
  const { t } = usePG();
  const { theme } = useUi();
  const line = rgbaString(t.hairline);
  const SIZE = 112;
  const dot = moodColors[theme][points.length ? moodAnchorOf(points) : 'balance'].a;
  return (
    <View testID="week-map" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: pm.n1, borderColor: line, direction: 'ltr' }}>
      <View style={{ position: 'absolute', left: SIZE / 2 - 1, top: SIZE * 0.06, bottom: SIZE * 0.06, width: 1, backgroundColor: line }} />
      <View style={{ position: 'absolute', top: SIZE / 2 - 1, left: SIZE * 0.06, right: SIZE * 0.06, height: 1, backgroundColor: line }} />
      {points.map((p, i) => (
        <View key={i} testID="map-dot" style={{ position: 'absolute', left: (0.5 + p.x * 0.42) * SIZE - 4, top: (0.5 - p.y * 0.42) * SIZE - 4, width: 7, height: 7, borderRadius: pm.n4, backgroundColor: dot }} />
      ))}
    </View>
  );
}

function WeekView({ items, now, lang }: { items: MomentSummary[]; now: Date; lang: 'he' | 'en' }) {
  const tr = useT();
  const hairline = rgbaString(usePG().t.hairline);
  const days = weekDays(items, now);
  const few = isFirstWeek(items, now);
  const pts = weekPoints(items, now);
  const loc = lang === 'he' ? 'he-IL' : 'en-GB';
  const dayName = (d: Date, isToday: boolean) => (isToday ? tr('archive.today') : lang === 'he' ? d.toLocaleDateString(loc, { weekday: 'narrow' }) : d.toLocaleDateString(loc, { weekday: 'short' }).slice(0, 2));
  return (
    <View testID="week-view" style={{ gap: pm.n6 }}>
      <SectionHead>{tr('archive.week.label')}</SectionHead>
      <GlassPanel usage="tiles" radius={20} style={{ paddingHorizontal: pm.n15, paddingVertical: pm.n13, gap: pm.n10 }}>
        <View testID="week-days" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {days.map((d, i) => (
            <View key={i} testID="week-day" style={{ alignItems: 'center', gap: pm.n6 }}>
              {d.avg ? <MiniPebble points={pointsOf([d.avg])} sizeDp={34} testID="week-pebble" />
                : <View testID="week-empty" style={{ width: 34, height: 34, borderRadius: pm.n17, borderWidth: pm.n1, borderStyle: 'dashed', borderColor: hairline }} />}
              <PGText step="caption" tone={d.isToday ? 1 : 2} weight={400} style={d.isToday ? { fontWeight: '600' } : undefined}>{dayName(d.date, d.isToday)}</PGText>
            </View>
          ))}
        </View>
        {few ? null : <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('archive.week.note')}</PGText>}
      </GlassPanel>
      {few ? (
        <View testID="week-few" style={{ marginTop: pm.n34, paddingHorizontal: pm.n14, alignItems: 'center', gap: pm.n6 }}>
          <Txt v="voiceS" style={{ textAlign: 'center' }}>{tr('archive.few.title')}</Txt>
          <PGText step="label" tone={2} style={{ textAlign: 'center', lineHeight: pm.n21 }}>{tr('archive.few.sub')}</PGText>
        </View>
      ) : (
        <>
          <SectionHead>{tr('archive.map.label')}</SectionHead>
          <GlassPanel usage="tiles" radius={20} style={{ padding: pm.n15, flexDirection: 'row', alignItems: 'center', gap: space.s16 }}>
            <WeekMap points={pts} />
            <WeekSentence points={pts} />
          </GlassPanel>
          {/* L571: the sets of the week come first, the resting heart rate second. */}
          <GlassPanel usage="tiles" testID="tile-sets" radius={20} style={{ paddingHorizontal: pm.n15, paddingVertical: pm.n13 }}>
            <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('archive.sets')}</PGText>
            <PGText step="title" weight={400} testID="sets-count" style={{ textAlign: 'left', fontSize: pm.n24, lineHeight: pm.n28p8 }}>{String(weekSetCount(items, now))}</PGText>
            <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('archive.sets.sub')}</PGText>
          </GlassPanel>
          <RestingTile />
          <PGText step="caption" tone={2} testID="week-disclaimer" style={{ textAlign: 'left', paddingHorizontal: space.s4, paddingTop: space.s12, lineHeight: pm.n18 }}>{tr('bodyScr.notMedical')}</PGText>
        </>
      )}
    </View>
  );
}

export function ArchiveScreen({ now }: { now?: Date }) {
  const tr = useT();
  const a = useActions();
  const { lang } = useUi();
  const clock = now ?? new Date();
  const { state, items, pending } = useApp(useShallow((s) => ({ state: s.moments.state, items: s.moments.items, pending: s.pendingMoments })));
  const [tab, setTab] = useState<'moments' | 'week'>('moments');
  useEffect(() => { void a.loadMoments(); }, [a]);

  const loading = (state === 'loading' || state === 'idle') && !items.length;
  const hasList = items.length > 0 && state !== 'error' && state !== 'empty';
  const body = (() => {
    if (loading) return <Skeleton />;
    if (state === 'error') {
      return (
        <CenterMessage role="alert" title={tr('archive.error.title')} sub={tr('archive.error.sub')}>
          <GlassButton size="cta" label={tr('common.tryAgain')} onPress={() => { void a.loadMoments(); }} testID="archive-retry" />
        </CenterMessage>
      );
    }
    if (state === 'empty' && pending.length === 0) {
      return (
        <CenterMessage title={tr('archive.empty.title')} sub={tr('archive.empty.sub')}>
          <PrimaryButton label={tr('archive.empty.cta')} onPress={() => a.go('session')} />
        </CenterMessage>
      );
    }
    if (tab === 'week' && hasList) return <WeekView items={items} now={clock} lang={lang} />;
    return <Moments groups={groupByDay(items, clock)} pending={pending} lang={lang} />;
  })();

  return (
    <View style={{ flex: 1 }}>
      <ScreenFrame testID="archive">
        <View testID="archive-title" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.s4 }}>
          <Txt v="voiceM">{tr('archive.tab')}</Txt>
          <AvatarButton />
        </View>
        {hasList ? (
          <Segmented testID="archive-tabs" items={[{ id: 'moments', label: tr('archive.moments') }, { id: 'week', label: tr('archive.tab.week') }]} value={tab} onChange={(id) => setTab(id as 'moments' | 'week')} />
        ) : null}
        <EnterView key={`${state}-${tab}`} style={{ flex: 0 }}>{body}</EnterView>
        <MiniRoom />
      </ScreenFrame>
      <MiniLayer />
    </View>
  );
}
