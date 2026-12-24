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
import { Avatar, GlassButton, Notice, PrimaryButton, QuietButton, StatusBarNote, Txt, useUi } from '../../../app/ui/primitives';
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
import { boardGreeting, statusLine, type BodyLink } from './boardStatus';
import { MiniPlayer } from './MiniPlayer';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { radius } from '../../../app/theme/pebble';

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
  return lum > 0.55 ? '#0E1B25' : '#FFFFFF';
}

export function SessionScreen() {
  const tr = useT();
  const a = useActions();
  const { theme } = useUi();
  const { palette } = usePG();
  const { taps, bodyState, afterMode, online, serverDown, nextPlan, phase, firstRun, link } = useApp(useShallow((s) => ({
    taps: s.taps, bodyState: s.bodyState, afterMode: s.afterMode, online: s.online, serverDown: s.serverDown,
    nextPlan: s.nextPlan, phase: s.set.phase, firstRun: s.firstRun, link: bodyLinkKey(s),
  })));
  useInkBeads(taps);
  const win = useWindowDimensions();
  const frame = useSurfaceFrame() ?? { width: win.width, height: win.height, place: placementFor('session', win.width, win.height) };
  const insets = useContext(SystemInsetsContext);
  const [ctxHeight, setCtxHeight] = useState<number>(layout.touchTargetMin);
  const [ctaHeight, setCtaHeight] = useState<number>(layout.ctaMinHeight);
  const [headBottom, setHeadBottom] = useState<number | undefined>(undefined);

  const face = pebbleFace({ taps, bodyState, afterMode });
  const last = taps[taps.length - 1];
  // A returning user is greeted by the time of day before a tap (prototype :522 rt); with a body reading the body's own title.
  const greet = !firstRun && !afterMode && !taps.length && face.kind !== 'body' ? boardGreeting(tr, Date.now()) : null;
  const title = greet ? greet.title : tr(afterMode ? 'session.title.after' : taps.length ? 'session.title.now' : face.kind === 'body' ? 'session.title.body' : 'session.title.how');
  const sentence: string | null = afterMode && !taps.length ? tr('session.hint.after') : last ? tr(`sect.${sectorOf(last)}` as StrKey) : greet ? greet.ask : face.kind === 'body' ? tr('session.hint.body') : tr('session.hint.empty');
  const status = statusLine(parseLink(link), tr, Date.now());
  const reachable = online && !serverDown;
  const canBuild = reachable && !!nextPlan && phase !== 'building' && phase !== 'playing';
  const mini = phase === 'playing';
  // Offline or with the server down the board says so in a banner at the top (prototype .offl :693); the rest moves down under it
  // and the head gives its room to the banner (.isoff .shead).
  const banner: StrKey | null = !online ? 'banner.offlineBoard' : serverDown ? 'banner.serverDownSession' : null;
  const l = boardLayout({ width: frame.width, height: frame.height, insetTop: (insets?.top ?? 0) + (banner ? BANNER_ROOM : 0), pebble: frame.place, mini, ctxHeight, ctaHeight, headBottom });
  const bannerTop = Math.max(BANNER_TOP, (insets?.top ?? 0) + UNDER_STATUS_BAR);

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
          <StatusBarNote>{tr(banner)}</StatusBarNote>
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
        <Avatar initial="" accessibilityLabel={tr('nav.you')} onPress={() => a.go('you')} />
      </View>
      <View testID="board-head" style={{ position: 'absolute', top: l.topRow + NOTICE_UNDER_ROW, start: SIDE, end: SIDE, alignItems: 'stretch' }}
        onLayout={(e) => { const { y, height } = e.nativeEvent.layout; setHeadBottom(Math.round(y + height)); }}>
        <Notice text={aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ')} />
        {banner ? null : (
          <View style={{ alignItems: 'center', marginTop: 4 }}>
            <Txt v="voiceM" live style={styles.centre}>{title}</Txt>
            {sentence ? <Txt v="body" tone={2} style={styles.centre}>{sentence}</Txt> : null}
          </View>
        )}
        <View testID="board-actions" style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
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
            <Txt v="caption" tone={2} style={styles.centre}>{tr(`rim.${k}` as StrKey)}</Txt>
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
            <Txt v="caption" style={[styles.centre, ink ? { color: ink } : null]}>{tr('session.plateCount', { n: taps.length })}</Txt>
          </>
        ) : face.kind === 'body' ? (
          <>
            <Txt v="voiceM" style={[styles.centre, ink ? { color: ink } : null]}>{tr(`body.${face.bodyState}` as StrKey)}</Txt>
            <Txt v="caption" style={[styles.centre, ink ? { color: ink } : null]}>{tr('session.plateBody')}</Txt>
          </>
        ) : (
          <Txt v="body" tone={2} style={styles.centre}>{tr('session.plateTouch')}</Txt>
        )}
      </View>
      {!afterMode ? (
        <View testID="ctx-row" onLayout={measure(setCtxHeight)} style={{ position: 'absolute', top: l.ctxTop, start: SIDE, end: SIDE, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <GlassButton size="pill" testID="session-context" label={`${tr('session.context')} ${tr('session.contextOptional')}`} accessibilityLabel={tr('session.context')} onPress={() => a.openSheet({ kind: 'context' })} />
          {nextPlan ? (
            <GlassButton size="pill" testID="session-plan" label={tr('session.planPill', { m: nextPlan.persistent.setLenMin })} accessibilityLabel={tr('session.planPillLabel')}
              onPress={() => a.openSheet({ kind: 'setplan' })} />
          ) : null}
        </View>
      ) : null}
      {primary ? (
        <View testID="screen-footer" onLayout={measure(setCtaHeight)} style={{ position: 'absolute', bottom: l.ctaBottom, start: CTA_SIDE, end: CTA_SIDE }}>
          <View testID="cta-glow" style={{ borderRadius: radius.pill, boxShadow: glowOf(palette.a) }}>
            <PrimaryButton label={tr(primary.label)} onPress={primary.onPress} />
          </View>
          {!afterMode && !online ? <Txt v="caption" tone={2} style={[styles.centre, styles.note]}>{tr('session.offlineNote')}</Txt> : null}
          {!afterMode && online && serverDown ? <Txt v="caption" tone={2} style={[styles.centre, styles.note]}>{tr('session.serverNote')}</Txt> : null}
        </View>
      ) : null}
      {!afterMode ? <MiniPlayer /> : null}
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

const styles = StyleSheet.create({
  centre: { textAlign: 'center' },
  note: { marginTop: 6 },
  pill: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 14 },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});

type LinkState = { grantId: string | null; device: { hcLost: boolean; hcDenied: boolean; strap: { name: string | null; state: string } }; pulse: { data: { body: { source: string | null; sampleAt: string | null } } | null } };

/** What the store knows of the body reading, as one string (zustand compares a selector's output by value): a live number joins
 *  it when the state hands one over. */
function bodyLinkKey(s: LinkState): string {
  if (!s.grantId) return 'moodOnly';
  if (s.device.hcLost || s.device.hcDenied) return 'noAccess';
  if (s.device.strap.state === 'searching') return 'reconnecting';
  const body = s.pulse.data?.body;
  const source = body?.source === 'ble_strap' ? s.device.strap.name ?? 'Bluetooth' : 'Health Connect';
  return `source|${source}|${body?.sampleAt ?? ''}`;
}
function parseLink(key: string): BodyLink {
  if (key === 'moodOnly' || key === 'noAccess' || key === 'reconnecting') return { kind: key };
  const [, source, at] = key.split('|');
  const sampleAt = at ? Date.parse(at) : NaN;
  return { kind: 'source', source, sampleAt: Number.isFinite(sampleAt) ? sampleAt : null };
}
