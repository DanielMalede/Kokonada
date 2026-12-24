// P2 genesis: the build's progress lines, then the music — or the failure card, which keeps the points and the
// one-time choices (prototype fixB_t1 dev1): "לנסות שוב" (the one primary), "לנגן את הסט האחרון" when there is
// one, "לשמור בלי מוזיקה", "חזרה ללוח". "חזרה" while building cancels the build.
//
// The look is the prototype's (:534): the line in the voice face at y 600 with three dots under it, one more lit at each step;
// the failure at y 560, its actions in two columns. While it builds, the pebble behind swells and sends out a ring
// (useInkGenesis, prototype:405); a failure lets it go.
import React, { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { layout, space } from '../../../app/theme/pebble';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { rgbaString } from '../../../design/pg/color/colour';
import { useInkGenesis } from '../../../design/pg/ink/inkSignals';
import { placementFor } from '../../../design/pg/surface/screens';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import type { BuildFailure } from '../../../state/v3/setMachine';
import type { StrKey } from '../../../i18n/v3/t';
import { GEN_DOT_GAP } from './boardMetrics';

function failureCopy(f: BuildFailure | null, hasLast: boolean): [StrKey, StrKey] {
  if (f === 'offline') return ['gen.fail.offline.title', 'gen.fail.offline.sub'];
  if (f === 'already_playing') return ['gen.fail.busy.title', 'gen.fail.busy.sub'];
  // Designer must-fix 10, RA-1: the set was built and Spotify did not start it.
  if (f === 'no_provider') return ['gen.fail.noProvider.title', 'gen.fail.noProvider.sub'];
  if (f === 'timeout') return ['gen.fail.timeout.title', hasLast ? 'gen.fail.last' : 'gen.fail.first'];
  return ['gen.fail.title', hasLast ? 'gen.fail.last' : 'gen.fail.first'];
}

const LINE_Y = 600;
const FAILED_Y = 560;
const PAIR_GAP = 10;
const STEPS = [1, 2, 3] as const;
const DOT = { size: 7, gap: GEN_DOT_GAP, top: 12, fadeMs: 400 } as const;

/** The empty room between the pebble and `y` (a y of the prototype's 844 high frame), so the words sit where the prototype has them. */
function DownTo({ y }: { y: number }) {
  const { width, height } = useWindowDimensions();
  const p = placementFor('genesis', width, height);
  const under = p.cy + p.r + layout.gap; // where PebbleSpace ends
  return <View testID="genesis-room" style={{ height: Math.max(0, Math.round((y / PEBBLE.layout.baseScreen.heightDp) * height - under - 2 * layout.gap)) }} />;
}

/** One dot of the build's progress; it brightens over 0.4 s (at once under reduced motion). */
function StepDot({ lit }: { lit: boolean }) {
  const { t, reducedMotion } = usePG();
  const on = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    on.value = reducedMotion ? (lit ? 1 : 0) : withTiming(lit ? 1 : 0, { duration: DOT.fadeMs });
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
});

export function GenesisScreen() {
  const tr = useT();
  const a = useActions();
  const { phase, failure, buildCode, firstRun, lastSetMomentId, orphanSet, waking } = useApp(useShallow((s) => ({
    phase: s.set.phase, failure: s.set.failure, buildCode: s.set.buildCode, firstRun: s.firstRun,
    lastSetMomentId: s.lastSetMomentId, orphanSet: s.orphanSet, waking: s.spotifyWaking,
  })));

  useInkGenesis(phase !== 'failed');

  if (phase === 'failed') {
    const [title, sub] = failureCopy(failure, !!lastSetMomentId);
    return (
      // Its own key, so it enters as a new screen (prototype:534 .enter, 450 ms).
      <ScreenFrame key="failed" testID="genesis-failed">
        <PebbleSpace />
        <DownTo y={FAILED_Y} />
        <Txt v="voiceS" live style={styles.centre}>{tr(title)}</Txt>
        <Txt v="label" tone={2} style={styles.sub}>{tr(sub)}</Txt>
        <PrimaryButton label={tr('common.tryAgain')} onPress={() => { void a.retryBuild(); }} />
        {/* A1: a live line while Spotify wakes (the store ignores a second press meanwhile); no spinner. */}
        {failure === 'no_provider' && waking ? <Txt v="label" tone={2} live style={styles.centre}>{tr('gen.wake.pending')}</Txt> : null}
        <Pairs>
          {failure === 'already_playing' && orphanSet ? <GlassButton label={tr('play.endOther')} onPress={() => { void a.endOrphan(); }} /> : null}
          {failure === 'no_provider' ? <GlassButton label={tr('play.openSpotify')} onPress={() => { void a.spotifyWake(); }} /> : null}
          {lastSetMomentId ? <GlassButton label={tr('gen.playLast')} onPress={() => { void a.playLastSet(); }} /> : null}
          <GlassButton label={tr('gen.saveNoMusic')} onPress={() => { void a.saveWithoutMusic(); }} />
          <GlassButton label={tr('gen.backToBoard')} onPress={() => a.backToBoard()} />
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
    </ScreenFrame>
  );
}
