// P2 genesis: the build's progress lines, then the music — or the failure card, which keeps the points and the
// one-time choices (prototype fixB_t1 dev1): "לנסות שוב" (the one primary), "לנגן את הסט האחרון" when there is
// one, "לשמור בלי מוזיקה", "חזרה ללוח". "חזרה" while building cancels the build.
//
// The look is the prototype's (:534): the line in the voice face at y 600 with three dots under it, one more lit at each step;
// the failure at y 560, its actions in two columns. While it builds, the pebble behind swells and sends out a ring
// (useInkGenesis, prototype:405); a failure lets it go.
import React, { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { layout, space } from '../../../app/theme/pebble';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { rgbaString } from '../../../design/pg/color/colour';
import { useInkGenesis } from '../../../design/pg/ink/inkSignals';
import { placementFor } from '../../../design/pg/surface/screens';
import { useSurfaceFrame } from '../../../design/pg/surface/ScreenSurface';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import type { BuildFailure } from '../../../state/v3/setMachine';
import type { StrKey } from '../../../i18n/v3/t';
import { GEN_DOT_GAP, GEN_READY_Y, GEN_SLOW_GAP } from './boardMetrics';
import { EnterView } from '../../../design/pg/motion/Enter';
import { EASE } from '../../../design/pg/motion/motion';
import { genFailOf } from '../../../state/v3/genesis';
import { lastSetOf } from '../../../state/v3/boardHeader';
import { useOnce } from '../../../app/ui/useOnce';
import { useSpotifyLabel } from '../../P3/v3/spotifyLabel';

function failureCopy(f: BuildFailure | null, hasLast: boolean): [StrKey, StrKey] {
  // prototype L979: the three reasons with their own words.
  if (f === 'offline') return ['gen.fail.offline.title', 'gen.fail.offline.sub'];
  if (f === 'busy' || f === 'already_playing') return ['gen.fail.busy.title', 'gen.fail.busy.sub'];
  if (f === 'timeout') return ['gen.fail.timeout.title', 'gen.fail.first'];
  // Designer must-fix 10, RA-1: the set was built and Spotify did not start it.
  if (f === 'no_provider') return ['gen.fail.noProvider.title', 'gen.fail.noProvider.sub'];
  return ['gen.fail.title', hasLast ? 'gen.fail.last' : 'gen.fail.first'];
}

const LINE_Y = 600;
const FAILED_Y = 560;
const PAIR_GAP = 10;
const STEPS = [1, 2, 3] as const;
const DOT = { size: 7, gap: GEN_DOT_GAP, top: 12, fadeMs: 400 } as const;

/** The empty room between the pebble and `y` (a y of the prototype's 844 high frame), so the words sit where the prototype has them. */
function DownTo({ y }: { y: number }) {
  // The surface's own frame, which on Android includes the navigation bar the window leaves out; the window only without one.
  const win = useWindowDimensions();
  const f = useSurfaceFrame();
  const height = f?.height ?? win.height;
  const p = f?.place ?? placementFor('genesis', win.width, win.height);
  const under = p.cy + p.r + layout.gap; // where PebbleSpace ends
  return <View testID="genesis-room" style={{ height: Math.max(0, Math.round((y / PEBBLE.layout.baseScreen.heightDp) * height - under - 2 * layout.gap)) }} />;
}

/** One dot of the build's progress; it brightens over 0.4 s on CSS's own `ease` (at once under reduced motion). */
function StepDot({ lit }: { lit: boolean }) {
  const { t, reducedMotion } = usePG();
  const on = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    on.value = reducedMotion ? (lit ? 1 : 0) : withTiming(lit ? 1 : 0, { duration: DOT.fadeMs, easing: Easing.bezier(EASE[0], EASE[1], EASE[2], EASE[3]) });
  }, [lit, on, reducedMotion]);
  const shown = useAnimatedStyle(() => ({ opacity: on.value }));
  return (
    <View testID={lit ? 'genesis-dot-lit' : 'genesis-dot'} style={[styles.dot, { backgroundColor: rgbaString(t.text[3]) }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dot, { backgroundColor: rgbaString(t.text[1]) }, shown]} />
    </View>
  );
}

/** The failure's further actions, two in a row; one under the other on a narrow phone or at large text. */
function Pairs({ children }: { children: React.ReactNode }) {
  const { stackPairs } = usePG();
  return (
    <View testID="genesis-actions" style={stackPairs ? styles.stack : styles.pairs}>
      {React.Children.toArray(children).map((child, i) => <View key={i} style={stackPairs ? null : styles.half}>{child}</View>)}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: DOT.size, height: DOT.size, borderRadius: DOT.size / 2 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: DOT.gap, marginTop: DOT.top - layout.gap },
  centre: { textAlign: 'center' },
  back: { alignItems: 'flex-start' },
  sub: { textAlign: 'center', marginTop: space.s4 - layout.gap },
  stack: { gap: PAIR_GAP },
  pairs: { flexDirection: 'row', flexWrap: 'wrap', gap: PAIR_GAP },
  half: { flexGrow: 1, flexBasis: '45%' },
  slow: { flex: 0, marginTop: GEN_SLOW_GAP, gap: GEN_SLOW_GAP },
});

export function GenesisScreen() {
  const tr = useT();
  const a = useActions();
  // The ways out of a failure start one request at a time (UI-990): two taps on "try again" in one frame built two sets on
  // the server (the first one's answer is thrown away), and "end the other" sent two ends.
  const once = useOnce();
  // UI-1137: Spotify known to be missing: the button says "GET SPOTIFY FREE" and goes to the listing, there is nothing to wake.
  const spotifyMissing = useApp((s) => s.device.spotifyInstalled === false);
  const openLabel = useSpotifyLabel('open');
  const { phase, failure, buildCode, firstRun, lastSet, orphanSet, waking, slow, waits, why, providerDown, needsSignIn } = useApp(useShallow((s) => ({
    slow: s.genSlow, waits: s.genReady, why: genFailOf(s)?.why ?? null,
    needsSignIn: s.set.phase === 'failed' && s.set.failure === 'no_provider' && !!s.set.setId && s.spotifySignIn === s.set.setId,
    phase: s.set.phase, failure: s.set.failure, buildCode: s.set.buildCode, firstRun: s.firstRun,
    lastSet: lastSetOf(s), orphanSet: s.orphanSet, waking: s.spotifyWaking, providerDown: s.device.providerDown,
  })));

  useInkGenesis(phase !== 'failed');

  if (phase === 'failed') {
    const [title, sub] = failureCopy(failure, !!lastSet);
    return (
      // Its own key, so it enters as a new screen (prototype:534 .enter, 450 ms).
      <ScreenFrame key="failed" testID="genesis-failed">
        <PebbleSpace />
        <DownTo y={FAILED_Y} />
        <Txt v="voiceS" live="assertive" alert style={styles.centre}>{tr(title)}</Txt>
        <Txt v="label" tone={2} style={styles.sub}>{tr(sub)}</Txt>
        {/* The line dropped (L980): no "try again"; the set is built when it is back, and waits. */}
        {/* Music out for everyone: "try again" waits out the server's wait (the store clears providerDown when it passes). */}
        {/* MB-891: the phone's Spotify needs a sign-in: "try again" connects without showing anything, so the press that can open it is the primary. */}
        {needsSignIn ? <PrimaryButton label={openLabel} onPress={() => { void a.spotifyWake(); }} />
          : why === 'off' ? null : <PrimaryButton label={tr('common.tryAgain')} disabled={failure === 'provider_down' && providerDown} onPress={() => { void once.run(() => a.retryBuild()); }} />}
        {/* A1: a live line while Spotify wakes (the store ignores a second press meanwhile); no spinner. */}
        {failure === 'no_provider' && waking ? <Txt v="label" tone={2} live style={styles.centre}>{tr('gen.wake.pending')}</Txt> : null}
        <Pairs>
          {failure === 'already_playing' && orphanSet ? <GlassButton size="cta" label={tr('play.endOther')} onPress={() => { void once.run(() => a.endOrphan()); }} /> : null}
          {needsSignIn ? <GlassButton size="cta" label={tr('common.tryAgain')} onPress={() => { void once.run(() => a.retryBuild()); }} />
            : failure === 'no_provider' ? <GlassButton size="cta" label={openLabel} onPress={() => { void (spotifyMissing ? a.spotifyOpenApp() : a.spotifyWake()); }} /> : null}
          {lastSet && why === 'other' ? <GlassButton size="cta" label={tr('gen.playLast')} onPress={() => { void once.run(() => a.playLastSet()); }} /> : null}
          <GlassButton size="cta" label={tr('gen.saveNoMusic')} onPress={() => { void a.saveWithoutMusic(); }} />
          <GlassButton size="cta" label={tr('gen.backToBoard')} onPress={() => a.backToBoard()} />
        </Pairs>
      </ScreenFrame>
    );
  }

  // A set that was built while the person was elsewhere waits for "לנגן" (L981).
  if (waits) {
    return (
      <ScreenFrame key="ready" testID="genesis-ready">
        <PebbleSpace />
        <DownTo y={GEN_READY_Y} />
        <Txt v="voiceS" live style={styles.centre}>{tr('gen.ready.title')}</Txt>
        <Txt v="label" tone={2} style={styles.sub}>{tr('gen.ready.sub')}</Txt>
        <Pairs>
          <PrimaryButton label={tr('gen.play')} onPress={() => a.genPlay()} />
          <GlassButton size="cta" label={tr('gen.backToBoard')} onPress={() => a.backToBoard()} />
        </Pairs>
      </ScreenFrame>
    );
  }

  const line: StrKey = phase === 'ready' ? 'gen.2' : buildCode ? 'gen.1' : firstRun ? 'gen.first.0' : 'gen.0';
  const step = phase === 'ready' ? 3 : buildCode ? 2 : 1;
  return (
    <ScreenFrame key="building" testID="genesis">
      <View style={styles.back}>
        <QuietButton label={tr('common.back')} onPress={() => a.back()} />
      </View>
      <PebbleSpace />
      <DownTo y={LINE_Y} />
      <Txt v="voiceS" live style={styles.centre}>{tr(line)}</Txt>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {STEPS.map((n) => <StepDot key={n} lit={n <= step} />)}
      </View>
      {/* The stage takes longer than it should (L982): a plain line and the two ways out, coming in as the prototype's .enter. */}
      {slow ? (
        <EnterView testID="genesis-slow" style={styles.slow}>
          <Txt v="label" tone={2} live style={styles.centre}>{tr('gen.slow')}</Txt>
          <Pairs>
            <GlassButton size="cta" label={tr('gen.saveNoMusic')} onPress={() => { void a.saveWithoutMusic(); }} />
            <GlassButton size="cta" label={tr('gen.backToBoard')} onPress={() => a.backToBoard()} />
          </Pairs>
        </EnterView>
      ) : null}
    </ScreenFrame>
  );
}
