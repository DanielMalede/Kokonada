// P8 archive (prototype V.archive, L564-L577): the title row with the avatar, the two-part glass tab ("רגעים" / "7 ימים"),
// the moments in day groups, each a glass card with the mini pebble of its points, a title, a sub line and the clock time;
// the moments waiting to sync above them; the loading bars, the error, the empty state; and the 7-day view (the average
// pebble of each day, the map of the week's points, the count of sets, the disclaimer). The moment sheet and the
// pending / delete dialogs live in MomentSheet.tsx; the root imports them from here.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, GlassButton, GlassPanel, MiniPebble, PrimaryButton, Row, ScreenFrame, SectionHead, Segmented, Skeleton as GlassSkeleton, Txt, useUi } from '../../../app/ui/primitives';
import { moodColors, radius, rgba, space } from '../../../app/theme/pebble';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import type { MomentSummary, Tap } from '../../../net/wire';
import type { PendingMoment } from '../../../state/v3/appStore';
import type { StrKey } from '../../../i18n/v3/t';
import { PGText } from '../../../design/pg/components/PGText';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { rgbaString } from '../../../design/pg/color/colour';
import { AvatarButton, pointsOf } from '../../P3/v3/PageAvatar';
import { EnterView } from '../../../design/pg/motion/Enter';
import { clockZoneOf, daysAgo, firstRows, groupByDay, isFirstWeek, subKeyOf, timeOf, weekDays, weekPoints, weekSetCount, weekSummary, type DayGroup } from './archiveModel';
import { phoneZone } from '../../../state/v3/phoneZone';
import { pm } from '../../pageMetrics';
import { EMPTY_TOP, FIRST_ROWS, NONE_TOP, WEEK_TILES_GAP } from './metrics';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { MiniLayer, useMiniExtra, useMiniShown } from '../../MiniOver';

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
function MomentCard({ taps, erased, title, sub, end, onPress, accessibilityLabel, testID }: {
  taps: readonly Tap[]; /** The points are gone: a faint pebble (L446, L576). */ erased?: boolean; title: string; sub: string; end: React.ReactNode; onPress: () => void; accessibilityLabel: string; testID: string;
}) {
  return <Row card testID={testID} title={title} sub={sub} leading={<MiniPebble points={pointsOf(taps)} erased={erased} sizeDp={44} testID="row-pebble" />} trailing={end} onPress={onPress} accessibilityLabel={accessibilityLabel} />;
}

function MomentRow({ m }: { m: MomentSummary }) {
  const tr = useT();
  const a = useActions();
  const onPhone = useApp((s) => s.offlineSaved.includes(m.momentId));
  const word = m.taps.length ? tr(`mood.${moodAnchorOf(m.taps)}` as StrKey) : '';
  const title = word || tr('archive.newMoment');
  // L1368: one that was saved without a connection and went up later is "saved on the phone".
  const sub = onPhone ? tr('archive.sub.onPhone') : [tr(subKeyOf(m.hrUsed)), ctxLabel(tr, m.contextKey)].filter(Boolean).join(' · ');
  // L576: a moment made on another clock than the phone's is read there, with "home time" under it; no zone, no note.
  const zone = clockZoneOf(m.tz, phoneZone());
  const time = timeOf(m.createdAt, zone);
  const fit = m.answers.fit ? tr(`fit.${m.answers.fit}` as StrKey) : '';
  return (
    <MomentCard testID="moment-row" taps={m.taps} erased={!m.taps.length} title={title} sub={sub} accessibilityLabel={[title, sub, fit, time].filter(Boolean).join(' · ')}
      onPress={() => { void a.openMoment(m.momentId); }}
      end={(
        <View style={{ alignItems: 'flex-end' }}>
          <PGText step="caption" tone={3} testID="row-time" style={{ writingDirection: 'ltr', textAlign: 'right' }}>{time}</PGText>
          {zone ? <PGText step="caption" tone={3} testID="row-home" style={{ textAlign: 'right' }}>{tr('archive.homeClock')}</PGText> : null}
        </View>
      )} />
  );
}

/** A moment saved while offline: on the phone only, it uploads when the connection is back (SH.pmoment). While a withdrawal waits for the server it
 *  goes up after it, without the body readings (L576); one the server refused for good will not go up, so it says nothing of waiting. */
function PendingRow({ m }: { m: PendingMoment }) {
  const tr = useT();
  const a = useActions();
  const withdrawing = useApp((s) => !!s.withdrawPending);
  const title = tr('archive.newMoment');
  const sub = m.refused ? '' : tr(withdrawing ? 'archive.pendingWd' : 'archive.pendingWhen');
  return (
    <MomentCard testID="pending-row" taps={m.taps.length ? m.taps : [{ x: 0.3, y: 0.2 }]} title={title} sub={sub} accessibilityLabel={(m.refused ? [title] : [title, tr('archive.pendingRow'), sub]).join(' · ')}
      onPress={() => a.openSheet({ kind: 'pmoment', clientId: m.clientId })}
      end={m.refused ? null : (
        <GlassPanel usage="secondaryCta" kind="button" radius={radius.pill} testID="pending-pill" style={{ height: 28, paddingHorizontal: space.s12, alignItems: 'center', justifyContent: 'center' }}>
          <PGText step="caption" weight={400}>{tr('archive.pendingRow')}</PGText>
        </GlassPanel>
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

/** Five glass cards that pulse while the moments load (L573). */
export function Skeleton() {
  const tr = useT();
  return (
    <View testID="archive-loading" accessible accessibilityLabel={tr('archive.loading')} style={{ gap: pm.n6, marginTop: space.s8 }}>
      {[1, 2, 3, 4, 5].map((i) => <GlassSkeleton key={i} pulse={i} heightDp={64} radius={18} testID="skeleton-bar" />)}
    </View>
  );
}

function CenterMessage({ title, sub, children, role, top }: { title: string; sub: string; children?: React.ReactNode; role?: 'alert'; /** The distance from the top (L566, L574-L575). */ top: number }) {
  return (
    <View testID="archive-center" accessibilityRole={role} accessibilityLiveRegion={role ? 'polite' : undefined} style={{ marginTop: top, paddingHorizontal: pm.n14, alignItems: 'center', gap: pm.n6 }}>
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
        <GlassButton size="small" testID="owed-retry" label={tr('archive.owedRetry')} onPress={() => { void a.retryDeletes(); }} />
      </GlassPanel>
    </View>
  );
}

/** The end of the list (C-4): the server pages the moments 30 at a time. A quiet pill reads the next page, a pulsing card stands there while it
 *  comes, and a failed page says that what loaded stays, with the same pill to try again. Nothing is drawn once every moment is here. */
function MoreRow() {
  const tr = useT();
  const a = useActions();
  const { next, more } = useApp(useShallow((s) => ({ next: s.momentsNext, more: s.momentsMore })));
  if (next === null) return null;
  if (more === 'loading') return <GlassSkeleton pulse={1} heightDp={64} radius={18} testID="archive-more-skeleton" />;
  return (
    <View style={{ alignItems: 'center', gap: space.s8, marginTop: space.s8 }}>
      {more === 'error' ? <Txt v="label" tone={2} testID="archive-more-error" live style={{ textAlign: 'center' }}>{tr('archive.more.error')}</Txt> : null}
      <GlassButton size="pill" testID="archive-more" label={more === 'error' ? tr('common.tryAgain') : tr('archive.more')} onPress={() => { void a.loadMoreMoments(); }} />
    </View>
  );
}

/** T-4: false in a list's first frame, true from the next one. The first screenful is mounted first and the rest right after: thirty rows at
 *  once held the first frame back. */
function useRest(): boolean {
  const [rest, setRest] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setRest(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return rest;
}

function Moments({ groups, pending, lang }: { groups: DayGroup<MomentSummary>[]; pending: PendingMoment[]; lang: 'he' | 'en' }) {
  const tr = useT();
  const rest = useRest();
  return (
    <View style={{ gap: pm.n6 }}>
      <OwedDeletes />
      {pending.length ? (
        <>
          {pending.some((m) => !m.refused) ? <SectionHead testID="pending-label">{tr('archive.waitingSync')}</SectionHead> : null}
          {pending.map((m) => <PendingRow key={m.clientId} m={m} />)}
        </>
      ) : null}
      {(rest ? groups : firstRows(groups, FIRST_ROWS)).map((g) => (
        <React.Fragment key={g.key}>
          <SectionHead testID="day-label">{dayLabel(g, lang, tr)}</SectionHead>
          {g.items.map((m) => <MomentRow key={m.momentId} m={m} />)}
        </React.Fragment>
      ))}
      {rest ? <MoreRow /> : null}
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
        <Txt v="voiceS" role="text" style={{ lineHeight: pm.n29 }}>{tr('archive.sum.few')}</Txt>
        <PGText step="label" tone={2} style={{ marginTop: space.s4, lineHeight: pm.n20, textAlign: 'left' }}>{tr(s.n === 0 ? 'archive.sum.few.none' : s.n === 1 ? 'archive.sum.few.one' : 'archive.sum.few.n', { n: s.n })}</PGText>
      </View>
    );
  }
  if (s.pleasant === null) {
    // RA-6: "most of your points" is true of neither side. Every sentence there is joins the side and the energy, so what stays is its count.
    const count = tr('archive.sum.body.pleasantMore', { n: s.n }).split('. ').pop() ?? '';
    return <View testID="week-sentence" style={{ flex: 1 }}><PGText step="label" tone={2} style={{ lineHeight: pm.n20, textAlign: 'left' }}>{count}</PGText></View>;
  }
  const side = s.pleasant ? 'pleasant' : 'unpleasant';
  return (
    <View testID="week-sentence" style={{ flex: 1 }}>
      <Txt v="voiceS" role="text" style={{ lineHeight: pm.n29 }}>{tr(`archive.sum.${side}` as StrKey)}</Txt>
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
  const { c } = useUi();
  const days = weekDays(items, now);
  const few = isFirstWeek(items, now);
  const pts = weekPoints(items, now);
  // The week counts what is loaded: while older moments are still unread and the oldest one read is inside the week, it is not the whole week (C-4).
  const more = useApp((s) => s.momentsNext !== null);
  const oldest = items[items.length - 1];
  const partial = more && !!oldest && daysAgo(oldest.createdAt, now) <= 6;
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
                : <View testID="week-empty" style={{ width: 34, height: 34, borderRadius: pm.n17, borderWidth: pm.n1, borderStyle: 'dashed', borderColor: rgba(c.text3) }} />}
              <PGText step="caption" tone={d.isToday ? 1 : 2} weight={d.isToday ? PEBBLE.typography.extra.weight600 : 400}>{dayName(d.date, d.isToday)}</PGText>
            </View>
          ))}
        </View>
        {few ? null : <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('archive.week.note')}</PGText>}
      </GlassPanel>
      {partial ? (
        <View testID="week-partial" accessibilityLiveRegion="polite" style={{ gap: space.s8 }}>
          <PGText step="caption" tone={2} style={{ textAlign: 'left', paddingHorizontal: space.s4 }}>{tr('archive.week.partial')}</PGText>
          <MoreRow />
        </View>
      ) : null}
      {few ? (
        <View testID="week-few" style={{ marginTop: space.s40, paddingHorizontal: pm.n14, alignItems: 'center', gap: pm.n6 }}>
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
          {/* L571: the sets of the week come first, the resting heart rate second, 14 apart; the count is 20 on a 1.2 line. */}
          <View testID="week-tiles" style={{ gap: WEEK_TILES_GAP }}>
            <GlassPanel usage="tiles" testID="tile-sets" radius={20} style={{ paddingHorizontal: pm.n15, paddingVertical: pm.n13 }}>
              <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('archive.sets')}</PGText>
              <PGText step="title" weight={400} testID="sets-count" style={{ textAlign: 'left', fontSize: pm.n20, lineHeight: pm.n24 }}>{String(weekSetCount(items, now))}</PGText>
              <PGText step="caption" tone={2} style={{ textAlign: 'left' }}>{tr('archive.sets.sub')}</PGText>
            </GlassPanel>
            <RestingTile />
          </View>
          <PGText step="caption" tone={2} testID="week-disclaimer" style={{ textAlign: 'left', paddingHorizontal: space.s4, paddingTop: space.s12, lineHeight: pm.n18 }}>{tr('bodyScr.notMedical')}</PGText>
        </>
      )}
    </View>
  );
}

export function ArchiveScreen({ now }: { now?: Date }) {
  const miniShown = useMiniShown();
  const [miniExtra, setMiniHeight] = useMiniExtra();
  const tr = useT();
  const a = useActions();
  const { lang } = useUi();
  const clock = now ?? new Date();
  const { state, items, pending, owed } = useApp(useShallow((s) => ({ state: s.moments.state, items: s.moments.items, pending: s.pendingMoments, owed: s.pendingDeletes.length > 0 && s.online })));
  const [tab, setTab] = useState<'moments' | 'week'>('moments');
  useEffect(() => { void a.loadMoments(); }, [a]);

  // What the phone holds is shown whatever the last load said: moments on the list, moments waiting to be sent and a deletion not yet delivered
  // (C-5). The full error or empty screen is for a phone that holds none of them.
  const holds = items.length > 0 || pending.length > 0 || owed;
  const loading = (state === 'loading' || state === 'idle') && !holds;
  const hasList = items.length > 0 && state !== 'empty';
  // A list the person emptied (the last moment deleted) stays a list: its tabs, "no moments here right now" and the way to make a set (L566).
  const none = !items.length && (state === 'list' || state === 'empty');
  // What is drawn: the skeleton, the error, first-run, none, week or list. Never the load state, so a list on the screen is not replaced by a
  // skeleton when it is read again (C-11, LOOK-3 7).
  const kind = loading ? 'loading' : state === 'error' && !holds ? 'error' : state === 'empty' && !holds ? 'empty' : tab === 'week' && hasList ? 'week' : none ? 'none' : 'list';
  // T-4: the entrance is keyed by skeleton or content alone, so a tab change and a second read play nothing. Content that is there from the
  // start comes in with the page (`joins`); content that takes the skeleton's place plays the prototype's entrance (L87 .enter), never a pop.
  const sawSkeleton = useRef(false);
  if (kind === 'loading') sawSkeleton.current = true;
  const body = (() => {
    if (kind === 'loading') return <Skeleton />;
    if (kind === 'error') {
      return (
        <CenterMessage top={EMPTY_TOP} role="alert" title={tr('archive.error.title')} sub={tr('archive.error.sub')}>
          <GlassButton size="cta" label={tr('common.tryAgain')} onPress={() => { void a.loadMoments(); }} testID="archive-retry" />
        </CenterMessage>
      );
    }
    if (kind === 'empty') {
      return (
        <CenterMessage top={EMPTY_TOP} title={tr('archive.empty.title')} sub={tr('archive.empty.sub')}>
          <PrimaryButton label={tr('archive.empty.cta')} onPress={() => a.go('session')} />
        </CenterMessage>
      );
    }
    if (kind === 'week') return <WeekView items={items} now={clock} lang={lang} />;
    if (kind === 'none') {
      return (
        <>
          {pending.length || owed ? <Moments groups={[]} pending={pending} lang={lang} /> : null}
          <CenterMessage top={NONE_TOP} title={tr('archive.none.title')} sub={tr(tab === 'week' ? 'archive.none.week' : 'archive.none.moments')}>
            <PrimaryButton label={tr('archive.none.cta')} onPress={() => a.go('session')} />
          </CenterMessage>
        </>
      );
    }
    return (
      <>
        {state === 'error' ? (
          <View testID="archive-error-line" accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }}>
            <Txt v="label" tone={2} style={{ flex: 1 }}>{tr('archive.error.title')}</Txt>
            <GlassButton size="pill" label={tr('common.tryAgain')} onPress={() => { void a.loadMoments(); }} testID="archive-retry" />
          </View>
        ) : null}
        <Moments groups={groupByDay(items, clock)} pending={pending} lang={lang} />
      </>
    );
  })();

  return (
    <View style={{ flex: 1 }}>
      <ScreenFrame testID="archive" miniShown={miniShown} miniExtra={miniExtra}>
        <View testID="archive-title" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.s4 }}>
          <Txt v="voiceM">{tr('archive.tab')}</Txt>
          <AvatarButton />
        </View>
        {hasList || kind === 'none' ? (
          <Segmented testID="archive-tabs" items={[{ id: 'moments', label: tr('archive.moments') }, { id: 'week', label: tr('archive.tab.week') }]} value={tab} onChange={(id) => setTab(id as 'moments' | 'week')} />
        ) : null}
        <EnterView joins={kind === 'loading' || !sawSkeleton.current} key={kind === 'loading' ? 'loading' : 'content'} style={{ flex: 0 }}>{body}</EnterView>
      </ScreenFrame>
      <MiniLayer onHeight={setMiniHeight} />
    </View>
  );
}
