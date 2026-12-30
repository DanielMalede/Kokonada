// P7 "גוף" (V.body): the body-state word as an estimate with its source and age (DEC-207; never an emotion word),
// the resting heart rate (Garmin Connect is display only, DEC-211), refresh, and the states without a grant. No HRV
// and no sleep (DEC-212). The estimate notice (DEC-216) sits with the word, and the screen says Kokonada is not a
// medical device. Without a current consent nothing is asked of the server and nothing is kept.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useAppStore, useT } from '../../../app/AppContext';
import { GlassPanel, Glyph, Notice, PrimaryButton, ScreenFrame, Skeleton, Txt, useUi } from '../../../app/ui/primitives';
import { FirstRead } from '../../../app/ui/FirstRead';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { aiNoticeKeys } from '../../../state/v3/pebbleFace';
import { bodyReading, type BodyReading } from '../../../state/v3/bodyReading';
import { layout, radius, rgba, space } from '../../../app/theme/pebble';
import { PGText } from '../../../design/pg/components/PGText';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { AvatarButton } from '../../P3/v3/PageAvatar';
import { rgbaString } from '../../../design/pg/color/colour';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { LARGE_TEXT } from '../../../design/pg/components/metrics';
import { INK, WHITE } from '../../../design/pg/components/paint';
import { pebbleInk } from '../../../design/pg/components/pebbleInk';
import { useAppActive } from '../../../design/pg/ink/useAppActive';
import type { BaselineCompare, PulseStateV3 } from '../../../net/wire';
import type { HcImport } from '../../../state/v3/appStore';
import type { StrKey } from '../../../i18n/v3/t';
import { pm } from '../../pageMetrics';
import { MiniLayer, useMiniExtra, useMiniShown } from '../../MiniOver';
import { useSecureScreen } from '../../../native/secureScreen';
import { BODY_BLOCK_GAP, BODY_FADE, BODY_INSET_DIFF, BODY_RISE, BODY_CAPTION_TAIL } from './metrics';

const MIN = 60_000;
const HOUR = 60 * MIN;

/** How old the reading is, in the words of the screen, and whether it is too old to call current. */
function ageOf(sampleAt: string | null, now: number): { when: { key: StrKey; n?: number } | null; old: boolean } {
  if (!sampleAt) return { when: null, old: false };
  const ms = Math.max(0, now - new Date(sampleAt).getTime());
  if (Number.isNaN(ms)) return { when: null, old: false };
  if (ms >= 24 * HOUR) return { when: { key: 'bodyScr.age.day' }, old: true };
  if (ms >= HOUR) return { when: { key: 'bodyScr.age.hours', n: Math.floor(ms / HOUR) }, old: false };
  if (ms >= MIN) return { when: { key: 'bodyScr.age.min', n: Math.floor(ms / MIN) }, old: false };
  return { when: { key: 'bodyScr.age.now' }, old: false };
}

/** How often the number is read again (the board's rule: 5 s or slower, never per sample, never inside a motion). */
export const READ_EVERY_MS = 5_000;
/** While a strap is on or the reading is live, the number is redrawn this often (prototype L883: `hrT>1.6`). */
export const LIVE_EVERY_MS = 1_600;

/** Colour on the pebble from this share on counts as worn (prototype L700: `cur.mk<0.5` leaves the ink to the screen). */
const WORN_FROM = 0.5;

/** The ink of the number on the pebble (prototype L552, L700): the shared rule of the board. Dark ink and no shadow on a light pebble by day,
 *  white with the pebble's shadow on a deep one; on the clear pebble the screen's own text colour (no colour given, the text's own night shadow). */
export function pebbleNumberInk(palette: { p: string; a: string }, theme: 'day' | 'night', mk: number): { color: string | undefined; shadow: boolean } {
  const color = pebbleInk(palette, theme === 'day', mk >= WORN_FROM);
  return { color, shadow: color === WHITE };
}

/** What the pebble says (L550): the live number in the pebble's serif 40 (a dash when the reading is too old), the body word
 *  when there is a state but no number. In the pebble's ink (L552); the pebble itself is never driven by it (DEC-207). */
function PebbleReading({ bpm, dash, word, captioned }: { bpm: number | null; dash: boolean; word: string | null; /** A caption follows under the number. */ captioned: boolean }) {
  const { palette, mk } = usePG();
  const { theme } = useUi();
  const text = bpm !== null ? String(bpm) : dash ? '—' : word;
  const tail = captioned ? BODY_CAPTION_TAIL : undefined;
  if (!text) return <PebbleSpace tail={tail} />;
  const ink = pebbleNumberInk(palette, theme, mk);
  const node = (
    <PGText step="voice.l" testID={bpm !== null ? 'pebble-bpm' : 'pebble-word'} color={ink.color}
      style={[{ textAlign: 'center' }, ink.shadow ? { textShadowColor: rgbaString(PEBBLE.elevation.shareCardShadow.color, 0.7), textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } } : null, ink.color === INK ? { textShadowRadius: 0 } : null]}>{text}</PGText>
  );
  return (
    <PebbleSpace tail={tail} fallback={<View style={{ alignItems: 'center' }}>{node}</View>}>
      {({ cx, cy }) => <View pointerEvents="none" style={{ position: 'absolute', left: cx - 60, width: 120, top: cy - 23, alignItems: 'center' }}>{node}</View>}
    </PebbleSpace>
  );
}

/** Under the pebble (L551): "per minute · live" or the reading's age; "no recent reading" when it is too old. */
const CAPTION = { textAlign: 'center', marginBottom: -layout.gap } as const;

function PebbleCaption({ reading }: { reading: BodyReading | null }) {
  const tr = useT();
  if (!reading) return null;
  // The frame puts its gap between the head and the list; the caption gives it back, so the readings start 24 under the pebble (L550: 300).
  if (reading.age === 'old' || reading.bpm === null) return reading.age === 'old' ? <Txt v="caption" tone={2} style={CAPTION}>{tr('bodyScr.noReading')}</Txt> : null;
  const when = reading.age === 'live' ? tr('bodyScr.liveWord') : reading.age === 'min' ? tr('bodyScr.age.min', { n: reading.ageN }) : tr('bodyScr.age.hours', { n: reading.ageN });
  return <Txt v="caption" tone={2} testID="pebble-caption" style={CAPTION}>{tr('bodyScr.bpm')} · {when}</Txt>;
}

/** Whether PebbleCaption says anything for this reading: the age of an old one, or the unit and age under a number. */
const captionOf = (reading: BodyReading | null): boolean => !!reading && (reading.age === 'old' || reading.bpm !== null);

/** The source a refresh reads (L551: Garmin Connect when it is linked, else Health Connect): what the held reading says, else what is connected here. */
export function syncSourceOf(data: Pick<PulseStateV3, 'body' | 'restingHr'> | null, hcOn: boolean): 'garmin_connect' | 'health_connect' | null {
  if (data?.restingHr?.source === 'garmin_connect') return 'garmin_connect';
  if (hcOn || data?.body.source === 'health_connect' || data?.restingHr?.source === 'health_connect') return 'health_connect';
  return null;
}

/** The line under the title (12sp, second level): what the data is, how old it is, or why it is not shown. A change of state is a polite live
 *  region; the age that counts up ("updated 3 minutes ago") is not, or a screen reader would speak it again every minute (A11Y-12). */
function StatusLine({ pulse, lost, syncing, failed, hcOn, hcImport }: { pulse: { data: PulseStateV3 | null }; lost: boolean; syncing: boolean; failed: boolean; hcOn: boolean; hcImport: HcImport }) {
  const tr = useT();
  const a = useActions();
  const data = pulse.data;
  const { when, old } = ageOf(data?.body.sampleAt ?? null, Date.now());
  const live = !!data && data.body.source === 'ble_strap' && when?.key === 'bodyScr.age.now';
  let line: React.ReactNode = null;
  let counting: React.ReactNode = null;
  // The history import comes first (L551). While it runs the line is the plain "syncing with Health Connect" (the 90 days of the prototype's words
  // are not said: the history permission is gone); a cut import and the 30-day limit say what they are.
  const running = hcImport === 'run';
  if (hcImport === 'part' || hcImport === 'd30') line = <Txt v="caption" tone={2}>{tr(hcImport === 'part' ? 'bodyScr.import.part' : 'bodyScr.import.d30')}</Txt>;
  else if (lost) {
    line = (
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
        <Txt v="caption" tone={2}>{tr('bodyScr.hcGone')} · </Txt>
        <Pressable testID="hc-allow" accessibilityRole="button" accessibilityLabel={tr('bodyScr.allowAgain')} onPress={() => { void a.hcLink(); }} style={{ minHeight: 48, minWidth: 48, justifyContent: 'center' }}>
          <Txt v="caption" tone={2} style={{ textDecorationLine: 'underline' }}>{tr('bodyScr.allowAgain')}</Txt>
        </Pressable>
      </View>
    );
  } else if (syncing || running) {
    const source = running ? 'health_connect' : syncSourceOf(data, hcOn);
    line = <Txt v="caption" tone={2}>{source ? tr('bodyScr.syncing.with', { source: tr(`bodyScr.source.${source}` as StrKey) }) : tr('bodyScr.syncing')}</Txt>;
  }
  else if (failed) line = <Txt v="caption" tone={2}>{tr('bodyScr.error')}</Txt>; // a refresh that did not work is said here, under the title (L799)
  else if (data?.body.bodyState) {
    line = live ? <Txt v="caption" tone={2}>{tr('bodyScr.live')}</Txt>
      : old ? <Txt v="caption" tone={2}>{tr('bodyScr.old')}</Txt>
        : null;
    if (!live && !old && when) counting = <Txt v="caption" tone={2}>{tr('bodyScr.updated', { when: tr(when.key, when.n === undefined ? undefined : { n: when.n }) })}</Txt>;
  }
  return (
    <View testID="body-status" style={{ minHeight: 18 }}>
      {line ? <View accessibilityLiveRegion="polite">{line}</View> : null}
      {counting}
    </View>
  );
}

/** The line under the sentence (prototype data-bs, L715-L716): too old to compare, Health Connect no longer updating, no personal baseline yet,
 *  or how the heart rate stands against the person's own baseline (near, a little above, above: the prototype's words). A baseline with no
 *  fresh sample, and a heart rate below it (no words in the prototype), draw no sentence. Says nothing the data cannot back. */
export function lineUnder(p: { old: boolean; lost: boolean; hours: number | null; baseline: { compare: BaselineCompare | null } | null }): { key: StrKey | null; n?: number } {
  if (p.old) return { key: 'bodyScr.base.old' };
  if (p.lost && p.hours !== null) return { key: 'bodyScr.base.hcStale', n: p.hours };
  if (!p.baseline) return { key: 'bodyScr.base.none' };
  switch (p.baseline.compare) {
    case 'near': return { key: 'bodyScr.base.near' };
    case 'above': return { key: 'bodyScr.base.above' };
    case 'slightly_above': return { key: 'bodyScr.base.slightlyAbove' };
    default: return { key: null };
  }
}

/** The reading: the sentence that names the state, the line under it with how sure (the data's age), the resting heart rate and the sources. */
function Reading({ data, sources, reading, lost }: { data: PulseStateV3; sources: number; reading: BodyReading | null; lost: boolean }) {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const word = data.body.bodyState;
  const { when, old } = ageOf(data.body.sampleAt, Date.now());
  const rest = data.restingHr;
  const restAge = rest ? ageOf(rest.at, Date.now()).when : null;
  const hours = when?.key === 'bodyScr.age.hours' ? when.n ?? null : null;
  // The state's reading carries the server's baseline (H-26, MB-667); without a reading the screen's own pulse block is the same field.
  const baseline = reading ? reading.baseline : (data.baseline ?? null);
  const under = lineUnder({ old, lost, hours, baseline });
  const low = reading ? reading.confidence === 'low' : old || when?.key === 'bodyScr.age.hours' || when?.key === 'bodyScr.age.day';
  return (
    <View style={{ gap: pm.n10 }}>
      {word ? (
        <View testID="body-reading" style={{ alignItems: 'center', gap: space.s2, paddingHorizontal: space.s12 }}>
          <Txt v="caption" tone={2} style={{ textAlign: 'center' }}>{tr('bodyScr.estimate')}{data.body.source ? ` · ${tr(`bodyScr.source.${data.body.source}` as StrKey)}` : ''}</Txt>
          <Txt v="voiceS" role="text" testID="body-sentence" style={{ textAlign: 'center', lineHeight: pm.n30 }}>{tr(old ? 'bodyScr.head.old' : (`bodyScr.head.${word}` as StrKey))}</Txt>
          <Txt v="label" tone={2} testID="body-line" style={{ textAlign: 'center' }}>{under.key ? `${tr(under.key, under.n === undefined ? undefined : { n: under.n })} ` : ''}{tr('bodyScr.confidence')} <Txt v="label" tone={2} medium>{tr(low ? 'bodyScr.conf.low' : 'bodyScr.conf.mid')}</Txt></Txt>
        </View>
      ) : <Txt v="voiceS" role="text" tone={2} style={{ textAlign: 'center' }}>{tr('bodyScr.noReading')}</Txt>}
      <View style={{ flexDirection: 'row', gap: pm.n10 }}>
        {rest ? (
          <GlassPanel usage="tiles" radius={20} testID="tile-resting" style={{ flex: 1, paddingVertical: pm.n13, paddingHorizontal: pm.n15 }}>
            <Txt v="caption" tone={2}>{tr('bodyScr.restHr')}</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: pm.n6 }}>
              <PGText step="title" weight={400} numeric testID="resting-number" style={{ fontSize: pm.n24, lineHeight: pm.n28p8 }}>{String(rest.bpm)}</PGText>
              <Txt v="caption" tone={2}>{tr('bodyScr.bpm')}</Txt>
            </View>
            <Txt v="caption" tone={2}>{tr(`bodyScr.source.${rest.source}` as StrKey)}</Txt>
            {restAge ? <Txt v="caption" tone={2} testID="resting-age">{tr(restAge.key, restAge.n === undefined ? undefined : { n: restAge.n })}</Txt> : null}
          </GlassPanel>
        ) : null}
      </View>
      {rest?.source === 'garmin_connect' ? <Txt v="caption" tone={2}>{tr('bodyScr.garmin')}</Txt> : null}
      <Pressable48 testID="tile-sources" accessibilityLabel={[tr('bodyScr.sources'), tr(sources > 1 ? 'bodyScr.sources.two' : 'bodyScr.sources.one'), tr('bodyScr.sources.sub')].join(', ')} onPress={() => a.go('you')} style={{ alignSelf: 'stretch' }} visualStyle={{ alignSelf: 'stretch' }}>
        <GlassPanel usage="tiles" radius={20} style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: space.s2 }}>
          <Txt v="caption" tone={2}>{tr('bodyScr.sources')}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: pm.n3 }}>
            <PGText step="title" weight={500}>{tr(sources > 1 ? 'bodyScr.sources.two' : 'bodyScr.sources.one')}</PGText>
            <View style={{ opacity: 0.7 }}><Glyph name="chevron" sizeDp={14} color={rgba(c.text1)} /></View>
          </View>
          <Txt v="caption" tone={2}>{tr('bodyScr.sources.sub')}</Txt>
        </GlassPanel>
      </Pressable48>
    </View>
  );
}

/** The title row: "גוף" at the start; the refresh text button (12sp, the drawn arrows) and the avatar at the end. */
function TitleRow({ refreshLabel, onRefresh, disabled, showRefresh }: { refreshLabel: string; onRefresh: () => void; disabled: boolean; showRefresh: boolean }) {
  const tr = useT();
  const { c } = useUi();
  return (
    <View testID="body-title-row" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <PGText step="voice.m" accessibilityRole="header" style={{ textAlign: 'left' }}>{tr('bodyScr.title')}</PGText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: pm.n6 }}>
        {showRefresh ? (
          <Pressable48 testID="body-refresh" accessibilityLabel={refreshLabel} disabled={disabled} onPress={onRefresh} visualStyle={{ flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: pm.n6 }}>
            <Txt v="caption" tone={2}>{refreshLabel}</Txt>
            <Glyph name="refresh" sizeDp={16} color={rgba(c.text2)} />
          </Pressable48>
        ) : null}
        <AvatarButton />
      </View>
    </View>
  );
}

/** What the first read looks like (prototype L919-920): four glass tiles 110, 64, 64 and 150 high with the shimmer, one label for a screen reader. */
const SKELETON_TILES = [110, 64, 64, 150] as const;
function BodySkeleton() {
  const tr = useT();
  return (
    <View testID="body-loading" accessible accessibilityRole="progressbar" accessibilityLabel={tr('bodyScr.loading')} accessibilityLiveRegion="polite" style={{ gap: space.s16 }}>
      {SKELETON_TILES.map((h, i) => <Skeleton key={i} testID="body-skeleton" heightDp={h} radius={radius.tile} />)}
    </View>
  );
}

/** The page's frame (L550-L554): the head (title, status, the number on the pebble and its caption) is fixed at y 46, and only the block under it
 *  scrolls, fading out over its last 28. From a large text size the head would leave that block no room, so the whole page scrolls as one. */
function BodyFrame({ head, children, miniShown, miniExtra }: { head: React.ReactNode; children?: React.ReactNode; miniShown: boolean; miniExtra: number }) {
  const { fontScale } = usePG();
  const top = <View testID="body-head" style={{ marginTop: -BODY_RISE, gap: layout.gap }}>{head}</View>;
  if (fontScale >= LARGE_TEXT) return <ScreenFrame testID="body" miniShown={miniShown} miniExtra={miniExtra}>{top}{children}</ScreenFrame>;
  return (
    <ScreenFrame testID="body" scroll={false} miniShown={miniShown} miniExtra={miniExtra}>
      {top}
      <GlassScrollView testID="body-scroll" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} fadeBottom={BODY_FADE} style={{ flex: 1, marginHorizontal: -BODY_INSET_DIFF }} contentContainerStyle={{ gap: BODY_BLOCK_GAP }}>
        {children}
      </GlassScrollView>
    </ScreenFrame>
  );
}

export function BodyScreen() {
  const miniShown = useMiniShown();
  const [miniExtra, setMiniHeight] = useMiniExtra();
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const store = useAppStore();
  const { consent, wdPending, pulse, lost, strap, hcGrant, hcImport } = useApp(useShallow((s) => ({
    consent: !!s.grantId, wdPending: !!s.withdrawPending, pulse: s.pulse, lost: s.device.hcLost, strap: !!s.device.strap.name, hcGrant: s.device.hcGrant, hcImport: s.hcImport,
  })));
  const word = pulse.data?.body.bodyState ?? null;
  // The number is read again from the store on a timer, never on each sample and never inside a motion; it reaches nothing but this text.
  // The timer runs only while the app is in front (a headless task keeps JS timers alive in the background), and the number is read once on the way back.
  // While a strap is on or the reading is live it turns every 1.6 s, as the prototype redraws it (L883); the text is not a live region, so a screen reader is not told each time.
  const [tick, setTick] = useState(0);
  const active = useAppActive();
  const wasAway = useRef(false);
  // The number is read from the store when the timer turns or the consent or the data changes, never per sample: the store is not a dependency of the render.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick is the timer, consent and pulse.data are what a new reading follows
  const reading = useMemo(() => bodyReading(store.getState(), Date.now()), [store, tick, consent, pulse.data]);
  const fast = strap || reading?.age === 'live';
  useEffect(() => {
    if (!active) { wasAway.current = true; return undefined; }
    if (wasAway.current) { wasAway.current = false; setTick((n) => n + 1); }
    const id = setInterval(() => setTick((n) => n + 1), fast ? LIVE_EVERY_MS : READ_EVERY_MS);
    return () => clearInterval(id);
  }, [active, fast]);
  const loading = pulse.state === 'loading';
  const { fontScale } = usePG();
  const sources = (strap ? 1 : 0) + (hcGrant === 'all' || hcGrant === 'partial' ? 1 : 0) + (pulse.data?.restingHr?.source === 'garmin_connect' ? 1 : 0);

  // The answer to a refresh is a toast (L799); a failure is said in the status line under the title.
  const refresh = async () => {
    await a.refreshPulse();
    if (store.getState().pulse.state === 'ready') a.showToast('bodyScr.updatedDone');
  };

  if (!consent) {
    return (
      <View style={{ flex: 1 }}>
        <BodyFrame miniShown={miniShown} miniExtra={miniExtra}
          head={<><TitleRow refreshLabel="" onRefresh={() => undefined} disabled showRefresh={false} /><PebbleSpace /></>}>
          <View style={{ alignItems: 'center', gap: pm.n6, paddingHorizontal: pm.n14 }}>
            <Txt v="voiceS" style={{ textAlign: 'center' }}>{tr('bodyScr.emptyTitle')}</Txt>
            <Txt v="label" tone={2} style={{ textAlign: 'center', lineHeight: pm.n22 }}>{tr('bodyScr.empty')}</Txt>
          </View>
          {wdPending ? (
            <GlassPanel usage="tiles" radius={20} style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15 }}>
              <Txt v="label" tone={2} live style={{ textAlign: 'center', lineHeight: pm.n21 }}>{tr('bodyScr.wdPending')}</Txt>
            </GlassPanel>
          ) : <View style={{ alignSelf: 'center', width: 210 }}><PrimaryButton label={tr('bodyScr.connect')} onPress={() => a.openConsent('body')} /></View>}
          <Txt v="caption" tone={2} style={{ textAlign: 'center', lineHeight: pm.n17p4 }}>{tr('bodyScr.notMedical')}</Txt>
        </BodyFrame>
        <MiniLayer onHeight={setMiniHeight} />
      </View>
    );
  }

  // The first read, with nothing on the screen yet: the title and the four tiles. A refresh over a reading keeps the reading.
  const waiting = loading && !pulse.data;
  return (
    <View style={{ flex: 1 }}>
      <BodyFrame miniShown={miniShown} miniExtra={miniExtra}
        head={(
          <>
            <TitleRow refreshLabel={tr(loading ? 'bodyScr.syncing' : 'bodyScr.refresh')} disabled={loading} onRefresh={() => { void refresh(); }} showRefresh />
            <FirstRead waiting={waiting} fades>
              <StatusLine pulse={pulse} lost={lost} syncing={loading} failed={pulse.state === 'error'} hcOn={hcGrant === 'all' || hcGrant === 'partial'} hcImport={hcImport} />
              <PebbleReading bpm={reading?.bpm ?? null} dash={reading?.age === 'old'} word={word ? tr(`body.${word}` as StrKey) : null} captioned={captionOf(reading)} />
              <PebbleCaption reading={reading} />
            </FirstRead>
          </>
        )}>
        {/* The block's own gap: the scroll's, or the page's where the whole page scrolls (BodyFrame). */}
        <FirstRead waiting={waiting} skeleton={<BodySkeleton />} gap={fontScale >= LARGE_TEXT ? layout.gap : BODY_BLOCK_GAP}>
          {pulse.data ? <Reading data={pulse.data} sources={Math.max(1, sources)} reading={reading} lost={lost} /> : <Txt v="voiceS" role="text" tone={2} style={{ textAlign: 'center' }}>{tr('bodyScr.noReading')}</Txt>}
          <Notice text={aiNoticeKeys(word).map((k) => tr(k)).join(' ')} />
          <Txt v="caption" tone={2} style={{ textAlign: 'center', lineHeight: pm.n17p4, paddingHorizontal: space.s8 }}>{tr('bodyScr.notMedical')}</Txt>
        </FirstRead>
      </BodyFrame>
      <MiniLayer onHeight={setMiniHeight} />
    </View>
  );
}
