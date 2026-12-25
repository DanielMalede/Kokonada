// P2 the board, laid out as the prototype draws it (session :520-:533): the top row under the status bar (the reading's pill and
// the avatar), the AI notice — with the body sentence only while body data is live (DEC-216) — the head and the list actions,
// the pebble with its rim words round it and its word inside it, the context row under it, and the one primary button over the
// tab bar, which appears only after a tap. Body data before a tap sets only the colour and a body word marked as an estimate; a
// mood word appears only after the user's own tap (DEC-207). "התאם לגוף" (BE-414) is not here: it has no contract yet.
// Every position is boardLayout's, in the surface's own frame (useSurfaceFrame), so the plate, the words and the canvas's pebble
// share one geometry.
import React, { useContext, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, Notice, PrimaryButton, QuietButton, StatusBarNote, Txt, useUi } from '../../../app/ui/primitives';
import { Plate } from '../../../app/ui/Pebble';
import { aiNoticeKeys, pebbleFace, sectorOf } from '../../../state/v3/pebbleFace';
import type { StrKey } from '../../../i18n/v3/t';
import { layout } from '../../../app/theme/pebble';
import { hexToRgb255 } from '../../../design/pg/color/colour';
import { EnterView } from '../../../design/pg/motion/Enter';
import { inkTapBloom, useInkBeads } from '../../../design/pg/ink/inkSignals';
import { placementFor } from '../../../design/pg/surface/screens';
import { useSurfaceFrame } from '../../../design/pg/surface/ScreenSurface';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { boardLayout, type RimKey } from './boardLayout';
import { boardGreeting, pillText, staleSetAt } from './boardStatus';
import { navLift } from '../../../design/pg/components/metrics';
import { WORD_SUB_OPACITY, WORD_TRACKING } from './boardWords';
import { WELL, spotifyReady, wellOf } from './boardSpotify';
import { coachStep, greetingKey, lastSetOf, pillOf, type Pill } from '../../../state/v3/boardHeader';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { CoachMark } from '../../../design/pg/components/Moments';
import { MiniPlayer } from './MiniPlayer';
import { AvatarButton } from '../../P3/v3/PageAvatar';
import { CTA_NOTE_TOP, CTX_ROW_GAP, PILL_DOT_GAP, PILL_PAD_X } from './boardMetrics';
import { INK, WHITE } from '../../../design/pg/components/paint';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { radius, space } from '../../../app/theme/pebble';
import { BannerContext } from '../../../app/ui/surfaceScreen';

const SIDE = 22; // prototype inset-inline
const CTA_SIDE = 50;
const NOTICE_UNDER_ROW = 44; // 86 - 42
const RIM_BOX = { width: 120, height: 18 };
const DOT = '·';
const BANNER_TOP = 46;
const BANNER_SIDE = 16;
const BANNER_ROOM = 56; // the top row's drop under the banner, measured on the prototype's offline board
const UNDER_STATUS_BAR = 8;

/** The words inside the pebble take its colour's ink once it wears colour (prototype :700): dark on a light pebble, white on a
 *  deep one; on the clear lens the screen's own text colour. */
function pebbleInk(palette: { p: string; a: string }, day: boolean, coloured: boolean): string | undefined {
  if (!coloured) return undefined;
  const mix = (hex: string, k: number, toWhite: number) => rgbOf(hex).map((v) => (toWhite ? v * (1 - toWhite) + 255 * toWhite : v * k));
  const pm = day ? mix(palette.a, 1, 0.55) : mix(palette.p, 0.82, 0);
  const lum = (0.2126 * pm[0] + 0.7152 * pm[1] + 0.0722 * pm[2]) / 255;
  return lum > 0.55 ? INK : WHITE;
}

export function SessionScreen() {
  const tr = useT();
  const a = useActions();
  const { theme } = useUi();
  const { palette } = usePG();
  const { taps, bodyState, afterMode, online, serverDown, nextPlan, phase, firstRun, pillKey, strapName, coach, well, staleAt, contextKey, spotifyOk, saveBlocked, lastAnchor } = useApp(useShallow((s) => ({
    taps: s.taps, bodyState: s.bodyState, afterMode: s.afterMode, online: s.online, serverDown: s.serverDown,
    nextPlan: s.nextPlan, phase: s.set.phase, firstRun: s.firstRun,
    pillKey: JSON.stringify(pillOf(s, Date.now())), strapName: s.device.strap.name,
    coach: coachStep(s), well: wellOf(s.device), staleAt: staleSetAt(s), contextKey: s.contextKey, spotifyOk: spotifyReady(s.device), saveBlocked: s.saveBlocked, lastAnchor: lastAnchorOf(s),
  })));
  useInkBeads(taps);
  const win = useWindowDimensions();
  const frame = useSurfaceFrame() ?? { width: win.width, height: win.height, place: placementFor('session', win.width, win.height) };
  const insets = useContext(SystemInsetsContext);
  // The root's offline bar is up (prototype :693): the board draws none of its own and gives it the same room.
  const rootBar = useContext(BannerContext);
  const [ctxHeight, setCtxHeight] = useState<number>(layout.touchTargetMin);
  const [ctaHeight, setCtaHeight] = useState<number>(layout.ctaMinHeight);
  const [headBottom, setHeadBottom] = useState<number | undefined>(undefined);

  const face = pebbleFace({ taps, bodyState, afterMode });
  const last = taps[taps.length - 1];
  // A returning user is greeted by the time of day before a tap (prototype :522 rt); with a body reading the body's own title.
  const stale = !afterMode && !taps.length ? staleAt : null;
  const greet = !firstRun && !afterMode && !taps.length && !stale && face.kind !== 'body' ? boardGreeting(tr, greetingKey(new Date())) : null;
  const title = stale ? tr('session.title.stale', { t: stale }) : greet ? greet.title : tr(afterMode ? 'session.title.after' : taps.length ? 'session.title.now' : face.kind === 'body' ? 'session.title.body' : 'session.title.how');
  const sentence: string | null = afterMode && !taps.length ? tr('session.hint.after') : last ? tr(`sect.${sectorOf(last)}` as StrKey) : stale ? tr('session.hint.stale') : greet ? greet.ask : face.kind === 'body' ? tr('session.hint.body') : tr('session.hint.empty');
  // The pill as one string (zustand compares a selector's output by value; the reading inside is a fresh object each call).
  const status = pillText(JSON.parse(pillKey) as Pill, tr, strapName);
  const reachable = online && !serverDown;
  const canBuild = spotifyOk && reachable && !!nextPlan && phase !== 'building' && phase !== 'playing';
  const mini = phase === 'playing';
  // Three-button navigation with the mini player up: the row under the pebble is gone and the pill rides in the top row (prototype :192, :524).
  const ctxUp = mini && navLift(insets?.bottom ?? 0) > 0;
  const ctxPill = (
    <GlassButton size="pill" testID="session-context" label={`${tr('session.context')} ${contextKey ? `· ${tr(`ctx.${contextKey}` as StrKey)}` : tr('session.contextOptional')}`} accessibilityLabel={tr('session.context')} onPress={() => a.openSheet({ kind: 'context' })} />
  );
  // Offline or with the server down the board says so in a banner at the top (prototype .offl :693); the rest moves down under it
  // and the head gives its room to the banner (.isoff .shead).
  // Online, a moment the phone had no room for comes first, with its retry (BNR :929).
  const banner: StrKey | null = !online ? null : saveBlocked ? 'save.noSpace' : serverDown ? 'banner.serverDownSession' : null;
  const barUp = banner !== null || rootBar;
  const l = boardLayout({ width: frame.width, height: frame.height, insetTop: (insets?.top ?? 0) + (barUp ? BANNER_ROOM : 0), pebble: frame.place, mini, ctxHeight, ctaHeight, headBottom });
  const bannerTop = Math.max(BANNER_TOP, (insets?.top ?? 0) + UNDER_STATUS_BAR);

  // A returning user before a tap may continue the last set (:532), by its archive name.
  const lastLabel = !firstRun && !taps.length && !afterMode && phase !== 'playing' && phase !== 'building' && lastAnchor !== null
    ? tr('last.continue', { title: lastAnchor ? tr(`mood.${lastAnchor}` as StrKey) : tr('archive.newMoment') }) : null;
  // The coach's last step says what the button below will do (:433).
  const coachTitle = coach === 1 ? tr('coach.1.title') : coach === 2 ? tr('coach.2.title')
    : !spotifyOk ? tr('coach.3.keep') : !online ? tr('coach.3.offline') : tr('coach.3.build');
  let primary: { label: StrKey; onPress: () => void } | null = null;
  if (taps.length) {
    if (afterMode) primary = { label: 'session.saveWithMoment', onPress: () => { void a.saveAfter(); } };
    else if (canBuild) primary = { label: 'session.make', onPress: () => { void a.makeSet(); } };
    else primary = { label: 'session.saveMoment', onPress: () => { void a.saveMoment(); } };
  }
  const { cx, cy, r } = frame.place;
  const size = plateSizeFor(r);
  const ink = pebbleInk(palette, theme === 'day', face.kind !== 'empty');
  const onTap = (p: Parameters<typeof a.tapPlate>[0]) => { inkTapBloom(p, taps); a.tapPlate(p); };
  const measure = (set: (h: number) => void) => (e: LayoutChangeEvent) => set(Math.round(e.nativeEvent.layout.height));

  return (
    <EnterView testID="session" style={StyleSheet.absoluteFill}>
      {banner ? (
        <View testID="board-banner" style={{ position: 'absolute', top: bannerTop, start: BANNER_SIDE, end: BANNER_SIDE }}>
          <StatusBarNote action={banner === 'save.noSpace' ? <QuietButton testID="board-retry-save" label={tr('common.tryAgain')} onPress={() => { void a.retrySave(); }} /> : undefined}>{tr(banner)}</StatusBarNote>
        </View>
      ) : null}
      {/* The top row, under the status bar (MB-482): the reading's pill at the start, the avatar at the end. */}
      <View testID="board-top" style={{ position: 'absolute', top: l.topRow, start: SIDE, end: SIDE, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <GlassPanel usage="secondaryCta" radius={radius.pill} testID="status-pill" style={styles.pill}>
          <View accessible accessibilityLabel={status.text} style={styles.pillRow}>
            {status.dot ? <Txt v="caption" medium style={{ color: palette.a }}>●</Txt> : null}
            <Txt v="caption" medium>{status.text}</Txt>
          </View>
        </GlassPanel>
        {ctxUp && !afterMode ? ctxPill : null}
        <AvatarButton />
      </View>
      <View testID="board-head" style={{ position: 'absolute', top: l.topRow + NOTICE_UNDER_ROW, start: SIDE, end: SIDE, alignItems: 'stretch' }}
        onLayout={(e) => { const { y, height } = e.nativeEvent.layout; setHeadBottom(Math.round(y + height)); }}>
        <Notice text={aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ')} />
        {barUp ? null : (
          <View style={{ alignItems: 'center', marginTop: space.s4 }}>
            <Txt v="voiceM" live style={styles.centre}>{title}</Txt>
            {sentence ? <Txt v="body" tone={2} style={styles.centre}>{sentence}</Txt> : null}
          </View>
        )}
        <View testID="board-actions" style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.s4 }}>
          <QuietButton testID="session-pick" label={tr('session.pick')} onPress={() => a.openSheet({ kind: 'pick' })} />
          {taps.length ? <Txt v="label" tone={3}>{DOT}</Txt> : null}
          {taps.length ? <QuietButton testID="session-undo" label={tr('session.undo')} onPress={() => a.undo()} /> : null}
          {taps.length ? <Txt v="label" tone={3}>{DOT}</Txt> : null}
          {taps.length ? <QuietButton testID="session-clear" label={tr('session.clear')} onPress={() => a.clear()} /> : null}
        </View>
      </View>
      {/* The rim words name the board's physical sides (a right tap means pleasant), so their holder is left to right. */}
      <View testID="rim-row" style={[StyleSheet.absoluteFill, { direction: 'ltr' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {(['up', 'down', 'right', 'left'] as RimKey[]).map((k) => (l.hidden.includes(k) ? null : (
          <View key={k} testID={`rim-${k}`} style={{ position: 'absolute', left: l.rim[k].x - RIM_BOX.width / 2, top: l.rim[k].y - RIM_BOX.height / 2, width: RIM_BOX.width, height: RIM_BOX.height, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="caption" tone={2} style={[styles.centre, styles.tracked]}>{tr(`rim.${k}` as StrKey)}</Txt>
          </View>
        )))}
      </View>
      {/* The plate lies on the canvas's pebble: touching the pebble marks a point. */}
      <View style={{ position: 'absolute', direction: 'ltr', left: cx - size / 2, top: cy - size / 2 }}>
        <Plate taps={taps} onTap={onTap} label={tr('session.plateLabel', { n: taps.length })} size={size} beads />
      </View>
      <View testID="pebble-word" pointerEvents="none" style={{ position: 'absolute', left: cx - r, top: cy - r, width: 2 * r, height: 2 * r, alignItems: 'center', justifyContent: 'center' }}>
        {face.kind === 'mood' ? (
          <>
            <Txt v="voiceM" style={[styles.centre, ink ? { color: ink } : null]}>{tr(`mood.${face.anchor}` as StrKey)}</Txt>
            <Txt v="caption" style={[styles.centre, styles.wordSub, ink ? { color: ink } : null]}>{tr('session.plateCount', { n: taps.length })}</Txt>
          </>
        ) : face.kind === 'body' ? (
          <>
            <Txt v="voiceM" style={[styles.centre, ink ? { color: ink } : null]}>{tr(`body.${face.bodyState}` as StrKey)}</Txt>
            <Txt v="caption" style={[styles.centre, styles.wordSub, ink ? { color: ink } : null]}>{tr('session.plateBody')}</Txt>
          </>
        ) : (
          <Txt v="body" tone={2} style={styles.centre}>{tr('session.plateTouch')}</Txt>
        )}
      </View>
      {!afterMode && !ctxUp ? (
        <View testID="ctx-row" onLayout={measure(setCtxHeight)} style={{ position: 'absolute', top: l.ctxTop, start: SIDE, end: SIDE, flexDirection: 'row', flexWrap: 'wrap', gap: CTX_ROW_GAP, alignItems: 'center' }}>
          {ctxPill}
          {nextPlan ? (
            <GlassButton size="pill" testID="session-plan" label={tr('session.planPill', { m: nextPlan.persistent.setLenMin })} accessibilityLabel={tr('session.planPillLabel')}
              onPress={() => a.openSheet({ kind: 'setplan' })} />
          ) : null}
          {well ? (
            <GlassPanel usage="tiles" radius={WELL.radius} testID="spotify-well" style={styles.well}>
              <Txt v="caption" tone={2} style={styles.wellText}>{tr(well.text)}</Txt>
              <QuietButton testID="spotify-well-btn" label={tr(well.button)} onPress={() => { if (well.action === 'getApp') void a.spotifyOpenApp(); else a.spotifyOpen(); }} />
            </GlassPanel>
          ) : null}
        </View>
      ) : null}
      {!primary && lastLabel ? (
        <View testID="screen-footer" onLayout={measure(setCtaHeight)} style={{ position: 'absolute', bottom: l.ctaBottom, start: CTA_SIDE, end: CTA_SIDE }}>
          <GlassButton testID="session-last" label={lastLabel} onPress={() => { void a.playLastSet(); }} />
        </View>
      ) : null}
      {primary || afterMode ? (
        <View testID="screen-footer" onLayout={measure(setCtaHeight)} style={{ position: 'absolute', bottom: l.ctaBottom, start: CTA_SIDE, end: CTA_SIDE }}>
          {primary ? (
            <View testID="cta-glow" style={{ borderRadius: radius.pill, boxShadow: glowOf(palette.a) }}>
              <PrimaryButton label={tr(primary.label)} onPress={primary.onPress} />
            </View>
          ) : null}
          {/* "ואיך עכשיו?" ends with "ביטול" under the button, points or not (:532 aftercancel): back to the set. */}
          {afterMode ? <View style={styles.cancel}><QuietButton testID="session-after-cancel" label={tr('common.cancel')} onPress={() => a.cancelAfterMode()} /></View> : null}
          {!afterMode && spotifyOk && !online ? <Txt v="caption" tone={2} style={[styles.centre, styles.note]}>{tr('session.offlineNote')}</Txt> : null}
          {!afterMode && spotifyOk && online && serverDown ? <Txt v="caption" tone={2} style={[styles.centre, styles.note]}>{tr('session.serverNote')}</Txt> : null}
        </View>
      ) : null}
      {!afterMode ? <MiniPlayer /> : null}
      {coach ? (
        <CoachMark key={coach} testID="coach" title={coachTitle} body={coach === 1 ? tr('coach.1.body') : undefined} step={coach} steps={3}
          stepsLabel={tr('coach.steps', { n: coach })} arrow={coach < 3 ? 'down' : 'none'}
          actions={coach === 1 ? [{ label: tr('coach.skip'), onPress: () => a.coachSkip() }]
            : coach === 2 ? [{ label: tr('coach.skip'), onPress: () => a.coachSkip() }, { label: tr('coach.next'), onPress: () => a.coachNext(), strong: true }]
            : [{ label: tr('coach.done'), onPress: () => a.coachSkip(), strong: true }]}
          style={{ position: 'absolute', top: COACH_TOP, start: COACH_SIDE, end: COACH_SIDE }} />
      ) : null}
    </EnterView>
  );
}

/** A palette colour as 0..255 channels; a value that is not #RRGGBB reads as the ivory of the primary, never a throw. */
function rgbOf(hex: string): [number, number, number] {
  try { return hexToRgb255(hex); } catch { return [225, 238, 242]; }
}

/** The primary's halo in the mood (prototype :713): 36 dp of the accent at .3. The button's own inset light is the button's. */
function glowOf(accentHex: string): string {
  const [r, g, b] = rgbOf(accentHex).map((v) => Math.round(v));
  return `0 0 36px rgba(${r}, ${g}, ${b}, 0.3)`;
}

/** The plate is the pebble's size, inside the contract's 220..236 (layout.plate). */
export function plateSizeFor(pebbleR: number): number {
  return Math.min(layout.plateMax, Math.max(layout.plateMin, 2 * pebbleR));
}

/** The coach's place (:434): 128 from the top, 26 from each side. */
const COACH_TOP = 128;
const COACH_SIDE = 26;

/** The mood of the set "להמשיך את …" names (as the archive names it), '' for a set with no point, null with no set. */
function lastAnchorOf(s: Parameters<typeof lastSetOf>[0]): string | null {
  const id = lastSetOf(s);
  if (!id) return null;
  const m = s.moments.items.find((x) => x.momentId === id);
  return m && m.taps.length ? moodAnchorOf(m.taps) : '';
}

const styles = StyleSheet.create({
  centre: { textAlign: 'center' },
  tracked: { letterSpacing: WORD_TRACKING },
  wordSub: { letterSpacing: WORD_TRACKING, opacity: WORD_SUB_OPACITY },
  cancel: { alignItems: 'center', marginTop: space.s4 },
  note: { marginTop: CTA_NOTE_TOP },
  pill: { minHeight: 34, justifyContent: 'center', paddingHorizontal: PILL_PAD_X },
  well: { flexGrow: 1, flexBasis: WELL.basis, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: WELL.gap, minHeight: WELL.minHeight, paddingVertical: WELL.padY, paddingHorizontal: WELL.padX },
  wellText: { flex: 1, lineHeight: WELL.textSize * WELL.textLine },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: PILL_DOT_GAP },
});
