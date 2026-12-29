// P2 the board, laid out as the prototype draws it (session :520-:533): the top row under the status bar (the reading's pill and
// the avatar), the AI notice — with the body sentence only while body data is live (DEC-216) — the head and the list actions,
// the pebble with its rim words round it and its word inside it, the context row under it, and the one primary button over the
// tab bar, which appears only after a tap. Body data before a tap sets only the colour and a body word marked as an estimate; a
// mood word appears only after the user's own tap (DEC-207). "התאם לגוף" (BE-414) is not here: it has no contract yet.
// Every position is boardLayout's, in the surface's own frame (useSurfaceFrame), so the plate, the words and the canvas's pebble
// share one geometry.
import React, { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, Notice, PrimaryButton, QuietButton, StatusBarNote, Txt, useUi } from '../../../app/ui/primitives';
import { Plate } from '../../../app/ui/Pebble';
import { aiNoticeKeys, pebbleFace, sectorOf } from '../../../state/v3/pebbleFace';
import type { StrKey } from '../../../i18n/v3/t';
import { layout } from '../../../app/theme/pebble';
import { EnterView } from '../../../design/pg/motion/Enter';
import { inkTapBloom, useInkBeads } from '../../../design/pg/ink/inkSignals';
import { placementFor } from '../../../design/pg/surface/screens';
import { useSurfaceFrame } from '../../../design/pg/surface/ScreenSurface';
import { useQuietText } from '../../../design/pg/surface/quietText';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { boardLayout, type RimKey } from './boardLayout';
import { boardBanner, boardGreeting, bodyGreetAsk, bodyTitle, staleSetAt } from './boardStatus';
import { BoardPill, useTitleAge } from './BoardPill';
import { WORD_SUB_OPACITY, WORD_TRACKING } from './boardWords';
import { WELL, spotifyReady, wellOf } from './boardSpotify';
import { coachStep, greetingKey, lastSetOf } from '../../../state/v3/boardHeader';
import { TwoTonePill } from './TwoTonePill';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { LARGE_TEXT, WEIGHT_STRONG } from '../../../design/pg/components/metrics';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { CoachMark } from '../../../design/pg/components/Moments';
import { MiniPlayer, miniStands } from './MiniPlayer';
import { AvatarButton } from '../../P3/v3/PageAvatar';
import { CTA_NOTE_TOP, CTX_ROW_GAP } from './boardMetrics';
import { INK } from '../../../design/pg/components/paint';
import { pebbleInk, rgbOf, WORN_FROM } from '../../../design/pg/components/pebbleInk';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { radius, space } from '../../../app/theme/pebble';
import { BannerContext } from '../../../app/ui/surfaceScreen';

const SIDE = 22; // prototype inset-inline
const CTA_SIDE = 50;
const RIM_BOX = { width: 120, height: 18 };
const DOT = '·';
const BANNER_TOP = 46;
const BANNER_SIDE = 16;
const BANNER_ROOM = 56; // the top row's drop under the banner, measured on the prototype's offline board
const UNDER_STATUS_BAR = 8;

export function SessionScreen() {
  const tr = useT();
  const a = useActions();
  const { theme } = useUi();
  const { palette, mk } = usePG();
  const { taps, bodyState, afterMode, online, serverDown, nextPlan, phase, firstRun, coach, well, staleAt, contextKey, spotifyOk, saveBlocked, lastAnchor, bgKilled, hcGone, musicOut, greetName } = useApp(useShallow((s) => ({
    taps: s.taps, bodyState: s.bodyState, afterMode: s.afterMode, online: s.online, serverDown: s.serverDown,
    nextPlan: s.nextPlan, phase: s.set.phase, firstRun: s.firstRun,
    coach: coachStep(s), well: wellOf(s.device), staleAt: staleSetAt(s), contextKey: s.contextKey, spotifyOk: spotifyReady(s.device), saveBlocked: s.saveBlocked, bgKilled: s.bgKilled, hcGone: !!s.grantId && s.device.hcLost, musicOut: s.device.providerDown,
    // :522: a Google account is greeted by its name; an e-mail account is not (UI-1144).
    greetName: s.session?.kind === 'google' ? s.session.name ?? null : null, lastAnchor: lastAnchorOf(s),
  })));
  useInkBeads(taps);
  // The body reading's age, as the pill tells it, on the pill's own timer (UI-1140).
  const readingAge = useTitleAge();
  const win = useWindowDimensions();
  const frame = useSurfaceFrame() ?? { width: win.width, height: win.height, place: placementFor('session', win.width, win.height) };
  const insets = useContext(SystemInsetsContext);
  // The root's offline bar is up (prototype :693): the board draws none of its own and gives it the same room.
  const rootBar = useContext(BannerContext);
  const [ctxHeight, setCtxHeight] = useState<number>(layout.touchTargetMin);
  // The row's height without the context pill, while the pill rides in the top row (C-13).
  const [rowHeight, setRowHeight] = useState<number | undefined>(undefined);
  // The row's height with the plan pill gone up too, only the Spotify strip left in it (UI-1139).
  const [stripHeight, setStripHeight] = useState<number | undefined>(undefined);
  // The top row's height (UI-1165): two lines when its raised pills wrapped under the status pill; the head goes down by as much.
  const [topHeight, setTopHeight] = useState<number | undefined>(undefined);
  // The board's own bar, as tall as it is drawn (UI-1169): a bar with a button is about 68, not the 56 of the offline one.
  const [bannerHeight, setBannerHeight] = useState<number | undefined>(undefined);
  const [ctaHeight, setCtaHeight] = useState<number>(layout.ctaMinHeight);
  const [miniHeight, setMiniHeight] = useState<number>(layout.touchTargetMin);
  const [headBottom, setHeadBottom] = useState<number | undefined>(undefined);
  const [coachHeight, setCoachHeight] = useState<number>(COACH_EST);
  // The head reached the plate with its sentence (A11Y-07): the sentence goes, until the text size, the frame or what stands over the
  // head (the top row's height, a bar) changes (UI-1173). Decided only while the sentence is drawn, so the head does not flip between the two.
  const [dropSentence, setDropSentence] = useState(false);

  const face = pebbleFace({ taps, bodyState, afterMode });
  const last = taps[taps.length - 1];
  // A returning user is greeted by the time of day before a tap (prototype :522 rt); with a body reading the body's own title.
  const stale = !afterMode && !taps.length ? staleAt : null;
  // :522: a returning person keeps the greeting with a body reading too, the body in the sentence under it; otherwise the body's
  // title says how old its reading is (UI-1005).
  const part = greetingKey(new Date());
  const greet = !firstRun && !afterMode && !taps.length && !stale ? boardGreeting(tr, part, greetName) : null;
  const bodyAsk = greet && face.kind === 'body' ? bodyGreetAsk(tr, face.bodyState, part) : null;
  const title = stale ? tr('session.title.stale', { t: stale }) : greet ? greet.title : afterMode ? tr('session.title.after') : taps.length ? tr('session.title.now') : face.kind === 'body' ? bodyTitle(tr, readingAge?.age ?? null, readingAge?.n ?? 0) : tr('session.title.how');
  const sentence: string | null = afterMode && !taps.length ? tr('session.hint.after') : last ? tr(`sect.${sectorOf(last)}` as StrKey) : stale ? tr('session.hint.stale') : greet ? bodyAsk ?? greet.ask : face.kind === 'body' ? tr('session.hint.body') : tr('session.hint.empty');
  const reachable = online && !serverDown;
  const canBuild = spotifyOk && reachable && !!nextPlan && phase !== 'building' && phase !== 'playing';
  const mini = miniStands(phase);
  const planPill = nextPlan ? (
    // PLANP :1259: the minutes in the second tone, "· <direction>" in the first at 500 (UI-1002).
    <TwoTonePill testID="session-plan" quiet={tr('session.planPill', { m: nextPlan.persistent.setLenMin })} strong={nextPlan.persistent.dir ? `· ${tr(`dir.${nextPlan.persistent.dir}` as StrKey)}` : undefined} accessibilityLabel={tr('session.planPillLabel')}
      onPress={() => a.openSheet({ kind: 'setplan' })} />
  ) : null;
  const ctxPill = (
    // Two tones (:530): "הקשר" and "· לא חובה" in the second, a chosen context in the first at 500 (UI-1002).
    <TwoTonePill testID="session-context" quiet={contextKey ? tr('session.context') : `${tr('session.context')} ${tr('session.contextOptional')}`}
      strong={contextKey ? `· ${tr(`ctx.${contextKey}` as StrKey)}` : undefined} accessibilityLabel={tr('session.context')} onPress={() => a.openSheet({ kind: 'context' })} />
  );
  // Offline or with the server down the board says so in a banner at the top (prototype .offl :693); the rest moves down under it
  // and the head gives its room to the banner (.isoff .shead).
  // Online, a moment the phone had no room for comes first, with its retry (BNR :929).
  // BNR :929 in its order: no room, Health Connect gone, the server down; then Android's stop (UI-1108).
  const bannerOf = boardBanner({ online, saveBlocked, musicOut, hcGone, serverDown, bgKilled });
  const banner: StrKey | null = bannerOf?.key ?? null;
  const barUp = banner !== null || rootBar;
  const bannerTop = Math.max(BANNER_TOP, (insets?.top ?? 0) + UNDER_STATUS_BAR);
  // The top row starts where the board's bar ends (UI-1169), never higher than the 56 measured on the prototype's offline board, so a
  // short bar moves nothing; the root's own offline bar keeps the 56.
  const bannerRoom = banner !== null && bannerHeight !== undefined ? Math.max(BANNER_ROOM, bannerTop + bannerHeight - (insets?.top ?? 0) - UNDER_STATUS_BAR) : BANNER_ROOM;
  const l = boardLayout({ width: frame.width, height: frame.height, insetTop: (insets?.top ?? 0) + (barUp ? bannerRoom : 0), pebble: frame.place, mini, miniHeight, ctxHeight, rowHeight, stripHeight, ctaHeight, headBottom, topHeight, navBottom: insets?.bottom ?? 0,
    // The coach is a first-run card: the button under it is the one points bring ("continue the last set" is never on a first run).
    coach: coach ? { height: coachHeight, cta: taps.length > 0 || afterMode } : undefined });
  // Three buttons with a set on, or no room under the plate: the row is gone and its pill rides in the top row (prototype :192, :524).
  const ctxUp = l.ctxInTop;
  // The row without the context pill still had no room (200% text, three buttons, C-14): the plan pill goes up too (UI-1139).
  const planUp = l.planInTop;
  // What the row holds changed (the strip, the plan, the text size, the frame): it is measured again with its pill, so a row that
  // had no room gets its pill back when it fits (C-13). The pill's place is decided by the row with the pill, never without it,
  // so the two never chase each other.
  const wellKey = well ? `${well.text}|${well.button}` : '';
  const hasPlan = !!nextPlan;
  const fontScale = win.fontScale;
  // Past 130% text the strip's button stands under its words, which then keep the whole width (UI-1139, C-14).
  const wellStacked = fontScale > LARGE_TEXT;
  const { width: frameW, height: frameH } = frame;
  // Before the frame is drawn (UI-1141, C-17): a reset that ran after the row's layout event would throw away a fresh height.
  useLayoutEffect(() => { setCtxHeight(layout.touchTargetMin); setRowHeight(undefined); setStripHeight(undefined); }, [wellKey, hasPlan, fontScale, frameW, frameH]);
  useEffect(() => { setDropSentence(false); }, [fontScale, frameW, frameH, topHeight, barUp]);
  const measureRow = (e: LayoutChangeEvent) => { const h = Math.round(e.nativeEvent.layout.height); if (planUp) setStripHeight(h); else if (ctxUp) setRowHeight(h); else setCtxHeight(h); };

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
  // Where the head ends and the button starts, for the ink's quiet bands on a short phone or at large text (UI-714).
  useQuietText({ top: headBottom, bottom: primary || afterMode || lastLabel ? frame.height - l.ctaBottom - ctaHeight : undefined });
  const { cx, cy, r } = frame.place;
  const size = plateSizeFor(r);
  const plateTop = cy - size / 2;
  const ink = pebbleInk(palette, theme === 'day', mk >= WORN_FROM);
  /** The dark ink stands without the night text's shadow (prototype :700, `textShadow='none'`), as the number on the body screen does. */
  const inkStyle = ink ? { color: ink, ...(ink === INK ? { textShadowRadius: 0 } : null) } : null;
  const onTap = (p: Parameters<typeof a.tapPlate>[0]) => { inkTapBloom(p, taps); a.tapPlate(p); };
  const measure = (set: (h: number) => void) => (e: LayoutChangeEvent) => set(Math.round(e.nativeEvent.layout.height));

  return (
    <EnterView testID="session" style={StyleSheet.absoluteFill}>
      {banner ? (
        <View testID="board-banner" onLayout={measure(setBannerHeight)} style={{ position: 'absolute', top: bannerTop, start: BANNER_SIDE, end: BANNER_SIDE }}>
          <StatusBarNote action={bannerOf?.action === 'retrySave' ? <QuietButton testID="board-retry-save" label={tr('common.tryAgain')} onPress={() => { void a.retrySave(); }} />
            : bannerOf?.action === 'hcAgain' ? <QuietButton testID="board-hc-again" label={tr('bodyScr.allowAgain')} onPress={() => { void a.hcLink(); }} />
            : bannerOf?.action === 'battery' ? <QuietButton testID="board-battery" label={tr('banner.cut.battery')} onPress={() => { void a.openPhoneSettings(); }} /> : undefined}>{tr(banner)}</StatusBarNote>
        </View>
      ) : null}
      {/* The top row, under the status bar (MB-482): the reading's pill at the start, the avatar at the end. The avatar never gives
          way; the pill does, and its words wrap; pills raised from the row (:192, C-14) go on with it and wrap to a line of their own
          under it when they do not fit beside it (UI-1165). */}
      <View testID="board-top" onLayout={measure(setTopHeight)} style={[styles.topRow, { top: l.topRow }]}>
        <View testID="board-top-lead" style={styles.topLead}>
          <View testID="board-pill-place" style={styles.pillPlace}><BoardPill /></View>
          {ctxUp && !afterMode ? (planUp ? <View testID="board-top-pills" style={styles.topPills}>{ctxPill}{planPill}</View> : ctxPill) : null}
          {ctxUp && !afterMode ? <View testID="board-top-even" style={styles.topEven} /> : null}
        </View>
        <View testID="board-avatar-place" style={styles.avatarPlace}><AvatarButton /></View>
      </View>
      {/* Over the plate (A11Y-07, UI-1120): at large text the head can reach it, and its buttons must still take the press. */}
      <View testID="board-head" style={{ position: 'absolute', top: l.headTop, start: SIDE, end: SIDE, alignItems: 'stretch', zIndex: HEAD_OVER_PLATE }}
        onLayout={(e) => { const { y, height } = e.nativeEvent.layout; const bottom = Math.round(y + height); setHeadBottom(bottom); if (!barUp && !dropSentence && bottom > plateTop) setDropSentence(true); }}>
        <Notice text={aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ')} />
        {barUp ? null : (
          <View style={{ alignItems: 'center', marginTop: space.s4 }}>
            <Txt v="voiceM" live role="header" style={styles.centre}>{title}</Txt>
            {sentence && !dropSentence ? <Txt v="body" tone={2} style={styles.centre} testID="board-sentence">{sentence}</Txt> : null}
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
      <View testID="plate-place" style={{ position: 'absolute', direction: 'ltr', left: cx - size / 2, top: cy - size / 2 }}>
        <Plate taps={taps} onTap={onTap} label={tr('session.plateLabel', { n: taps.length })} hint={tr('session.plateHint', { pick: tr('session.pick') })} size={size} beads />
      </View>
      <View testID="pebble-word" pointerEvents="none" style={{ position: 'absolute', left: cx - r, top: cy - r, width: 2 * r, height: 2 * r, alignItems: 'center', justifyContent: 'center' }}>
        {face.kind === 'mood' ? (
          <>
            <Txt v="voiceM" role="text" style={[styles.centre, inkStyle]}>{tr(`mood.${face.anchor}` as StrKey)}</Txt>
            <Txt v="caption" style={[styles.centre, styles.wordSub, inkStyle]}>{tr('session.plateCount', { n: taps.length })}</Txt>
          </>
        ) : face.kind === 'body' ? (
          <>
            <Txt v="voiceM" role="text" style={[styles.centre, inkStyle]}>{tr(`body.${face.bodyState}` as StrKey)}</Txt>
            <Txt v="caption" style={[styles.centre, styles.wordSub, inkStyle]}>{tr('session.plateBody')}</Txt>
          </>
        ) : (
          <Txt v="body" tone={2} style={styles.centre}>{tr('session.plateTouch')}</Txt>
        )}
      </View>
      {!afterMode && !l.ctxRowGone ? (
        <View testID="ctx-row" onLayout={measureRow} style={{ position: 'absolute', top: l.ctxTop, start: SIDE, end: SIDE, flexDirection: 'row', flexWrap: 'wrap', gap: CTX_ROW_GAP, alignItems: 'center' }}>
          {ctxUp ? null : ctxPill}
          {planUp ? null : planPill}
          {well ? (
            <GlassPanel usage="tiles" radius={WELL.radius} testID="spotify-well" style={wellStacked ? [styles.well, styles.wellStacked] : styles.well}>
              <Txt v="caption" tone={2} style={wellStacked ? [styles.wellText, styles.wellTextStacked] : styles.wellText}>{tr(well.text)}</Txt>
              {/* The strip's action (:531): 12 px, the first tone, 600, on one line, 40 high (UI-1003). */}
              <Pressable48 testID="spotify-well-btn" accessibilityLabel={tr(well.button)} scaleOnPress={false} visualStyle={styles.wellBtn} onPress={() => {
                if (well.action === 'getApp') void a.spotifyOpenApp();
                else if (well.action === 'options') a.openSheet({ kind: 'nopremium' });
                else if (well.action === 'playHere') void a.playHere();
                else a.spotifyOpen();
              }}>
                <PGText step="caption" tone={1} weight={WEIGHT_STRONG} numberOfLines={1}>{tr(well.button)}</PGText>
              </Pressable48>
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
          {afterMode ? <View style={styles.cancel}><QuietButton underline testID="session-after-cancel" label={tr('common.cancel')} onPress={() => a.cancelAfterMode()} /></View> : null}
          {!afterMode && spotifyOk && !online ? <Txt v="caption" tone={2} style={[styles.centre, styles.note]}>{tr('session.offlineNote')}</Txt> : null}
          {!afterMode && spotifyOk && online && serverDown ? <Txt v="caption" tone={2} style={[styles.centre, styles.note]}>{tr('session.serverNote')}</Txt> : null}
        </View>
      ) : null}
      {!afterMode ? <MiniPlayer onHeight={setMiniHeight} /> : null}
      {coach && l.coach ? (
        // Under the plate, arrow up, the context row pushed under it; over the board under the head only when it does not fit (COACHPOS :1412).
        <View testID="coach-place" onLayout={measure(setCoachHeight)} style={{ position: 'absolute', top: l.coach.top, start: COACH_SIDE, end: COACH_SIDE }}>
        <CoachMark key={coach} testID="coach" title={coachTitle} body={coach === 1 ? tr('coach.1.body') : undefined} step={coach} steps={3}
          stepsLabel={tr('coach.steps', { n: coach })} arrow={coach < 3 ? l.coach.arrow : 'none'}
          actions={coach === 1 ? [{ label: tr('coach.skip'), onPress: () => a.coachSkip() }]
            : coach === 2 ? [{ label: tr('coach.skip'), onPress: () => a.coachSkip() }, { label: tr('coach.next'), onPress: () => a.coachNext(), strong: true }]
            : [{ label: tr('coach.done'), onPress: () => a.coachSkip(), strong: true }]} />
        </View>
      ) : null}
    </EnterView>
  );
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

/** The coach's sides (:434): 26 from each edge; its top is boardLayout's (COACHPOS :1412). Its height until measured: the first
 *  step's two lines and its bar at 100% text. */
const COACH_SIDE = 26;
const COACH_EST = 96;
/** The head over the plate wrapper (A11Y-07). */
const HEAD_OVER_PLATE = 1;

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
  well: { flexGrow: 1, flexBasis: WELL.basis, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: WELL.between, minHeight: WELL.minHeight, paddingVertical: WELL.padY, paddingHorizontal: WELL.padX },
  wellText: { flex: 1, lineHeight: WELL.textSize * WELL.textLine },
  wellStacked: { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' },
  wellTextStacked: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' },
  topPills: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: CTX_ROW_GAP, alignItems: 'center' },
  topRow: { position: 'absolute', start: SIDE, end: SIDE, flexDirection: 'row', alignItems: 'flex-start', gap: CTX_ROW_GAP },
  topLead: { flex: 1, minWidth: 0, minHeight: layout.touchTargetMin, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', alignContent: 'center', gap: CTX_ROW_GAP },
  /** The avatar's stand-in: the raised pill is as far from the avatar as from the status pill (space-between of the three, :192). It takes no room. */
  topEven: { width: 0, marginStart: -CTX_ROW_GAP },
  pillPlace: { flexShrink: 1, minWidth: 0 },
  avatarPlace: { flexShrink: 0 },
  wellBtn: { minHeight: WELL.buttonHeight, justifyContent: 'center', paddingHorizontal: space.s8 },
});
