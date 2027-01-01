// The screen entrance (prototype :89 .enter, :93): a new screen fades in while it rises 10 dp, .45 s. With reduced motion it
// is the contract's 200 ms cross-fade and nothing moves. It runs on Reanimated, not on the native driver, because the glass
// behind a tile is drawn by the ink's Skia canvas, which can only follow a shared value: EnterMotionContext carries
// that value to the tiles (GlassPanel) until the entrance is over.
import React, { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { EnterMotionContext, GlassScrollNotifyContext, GlassSinkContext } from '../glass/GlassPanel';
import type { GlassEnterLink } from '../glass/glassModel';
import { usePG, type PGEnv } from '../theme/PGProvider';
import { easingOf } from './anim';
import { LINEAR, type Curve } from './motion';

type EntranceProps = {
  children?: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
  /** A dialog is open over it: TalkBack skips it. */
  covered?: boolean; pointerEvents?: 'box-none';
  /** 0: it is there at once. */
  durationMs: number; delayMs?: number; easing: Curve; riseDp?: number;
  /** One that is already on a screen that is coming in comes with it, instead of rising twice. */
  joins?: boolean;
  /** The name shared by entrances that start and end together: the canvas draws one blur behind all of them. */
  together?: string;
};

/** One frame of a 60 Hz display, a hair short: a frame that comes a little early still ends the hold, and does not cost a second one. */
const FRAME_MS = 16;

/** The colour is told up to ten times a second while it changes (useMoodPalette): past this it has come to rest, or nearly. */
const COLOUR_REST_MS = 300;
/** The longest a measurement is held back while the colour goes on (UI-1177). */
const HELD_AT_MOST_MS = 1000;
/** Whether nothing but the mood colour is new: it moves nothing on the screen. */
const onlyColour = (was: PGEnv, now: PGEnv): boolean => was !== now && (Object.keys(now) as (keyof PGEnv)[]).every((k) => k === 'palette' || k === 'mk' || was[k] === now[k]);

/** What every entrance is made of: a View that fades and may rise once, when it mounts, and the glass behind its tiles with it. */
export function Entrance({ children, style, testID, covered = false, pointerEvents, durationMs, delayMs = 0, easing, riseDp = 0, joins = false, together }: EntranceProps) {
  const remeasure = useContext(GlassScrollNotifyContext);
  const sink = useContext(GlassSinkContext);
  const env = usePG();
  const drawn = useRef<{ env: PGEnv; children: React.ReactNode } | null>(null);
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heldSince = useRef<number | null>(null);
  // Every screen stands in an entrance: whenever one is drawn again, a part of it may have come, gone or changed its size. A step of the
  // colour is not that; but a step that also brought new children may hide a change in them, so the tiles measure once when it rests,
  // and once a second while it does not.
  useLayoutEffect(() => {
    const was = drawn.current;
    drawn.current = { env, children };
    const colour = was !== null && onlyColour(was.env, env);
    if (colour && was.children === children) return;
    if (rest.current !== null) clearTimeout(rest.current);
    if (!colour) {
      rest.current = null;
      heldSince.current = null;
      sink?.moved?.(true);
      return;
    }
    const now = Date.now();
    heldSince.current ??= now;
    const left = Math.max(0, heldSince.current + HELD_AT_MOST_MS - now);
    rest.current = setTimeout(() => { rest.current = null; heldSince.current = null; sink?.moved?.(); }, Math.min(COLOUR_REST_MS, left));
  });
  useEffect(() => () => { if (rest.current !== null) clearTimeout(rest.current); }, []);
  const around = useContext(EnterMotionContext);
  const still = useRef(durationMs === 0 || (joins && around !== null)).current;
  const own = useId();
  const id = together ?? own;
  // T-6: the frame that puts the page in the tree draws it, where the curve is one frame in. At 0 that frame was drawn empty, and stood
  // for as long as the first frame with the page on it took (16 to 100 ms on the phone); now the page before it stands until this is ready.
  const progress = useSharedValue(still ? 1 : delayMs > 0 ? 0 : easingOf(easing)(FRAME_MS / durationMs));
  const [entering, setEntering] = useState(!still);
  useEffect(() => {
    if (still) return;
    const [a, b, c, d] = easing;
    const settled = () => {
      setEntering(false);
      remeasure?.(); // a tile measured in the window was still low then: measure it where it rests
    };
    const run = withTiming(1, { duration: durationMs, easing: Easing.bezier(a, b, c, d) }, (finished) => {
      'worklet';
      if (finished) runOnJS(settled)();
    });
    // Held for that one frame: the run's clock starts at the first frame after it, however long that one took to draw.
    progress.value = withDelay(delayMs > 0 ? delayMs : FRAME_MS, run);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one entrance per mount
  }, []);
  const moving = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: riseDp * (1 - progress.value) }] }));
  const ctx = useMemo<GlassEnterLink>(() => ({ id, progress, fromTranslateYDp: riseDp, toJSON: () => id }), [id, progress, riseDp]);
  return (
    <EnterMotionContext.Provider value={entering ? ctx : around}>
      <Animated.View testID={testID} pointerEvents={pointerEvents} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered} style={[style, moving]}>{children}</Animated.View>
    </EnterMotionContext.Provider>
  );
}

/** The entrance of a whole screen. */
export function EnterView({ style, ...rest }: Pick<EntranceProps, 'children' | 'style' | 'testID' | 'covered' | 'pointerEvents' | 'joins'>) {
  const { motion } = usePG();
  const { kind, durationMs } = motion.screenTransition;
  const rises = kind === 'enter';
  return <Entrance {...rest} style={[styles.fill, style]} durationMs={durationMs} easing={rises ? motion.enter.easing : LINEAR} riseDp={rises ? motion.enter.fromTranslateYDp : 0} />;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
