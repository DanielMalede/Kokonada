// The palette a surface shows, stepped over time on the contract's time constants (moodField.ts). It rests when it has
// arrived: while the target holds still there is no timer, so a settled screen never wakes the JS thread. Reduced motion
// has no transition at all: a change is the next frame.
//
// The canvas makes the same change itself on the UI thread, every frame (useInkLive.ts). What React shows of it is small (a dot, a
// glow, a word on the pebble, the scrim of plain glass), and every step re-renders the whole screen, so React hears of a step only
// when it can be seen: at most ten times a second, and only once a colour moved by 4 levels of 255 (UI-955).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BodyWord, Palette, Theme } from '../color/mood';
import { hexToRgb255 } from '../color/colour';
import { initialMoodState, paletteOfState, settled, stepMood, type MoodState, type MoodTarget } from '../color/moodField';
import type { Ticker } from '../ink/useInkClock';

const realTicker: Ticker = { setInterval: (fn, ms) => setInterval(fn, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>), now: () => Date.now() };

const STEP_MS = 100;
const SEEN_LEVELS = 4;
const SEEN_MK = 0.05;
/** On its way the arousal is told in tenths: it only sets the field's speed, by a fortieth for each, and each new speed redraws the canvas. */
const TENTHS = 10;
const channels = (p: Palette) => [p.p, p.s, p.a].flatMap(hexToRgb255);

/** Whether a person could see `next` beside `shown`. */
function seen(shown: MoodState, next: MoodState, body: BodyWord | null, theme: Theme): boolean {
  if (Math.abs(next.mk - shown.mk) >= SEEN_MK) return true;
  const was = channels(paletteOfState(shown, body, theme));
  return channels(paletteOfState(next, body, theme)).some((v, i) => Math.abs(v - was[i]) >= SEEN_LEVELS);
}

/** What the surface wears: the palette, how much colour it wears (mk, 0..1: 0 is the neutral ground and the clear lens) and the eased arousal of the user's own tap. */
export type MoodLook = { palette: Palette; mk: number; arousal: number };

export function useMoodPalette(target: MoodTarget, theme: Theme, reducedMotion: boolean, ticker: Ticker = realTicker): MoodLook {
  const [state, setState] = useState<MoodState>(() => initialMoodState(target));
  // The state as stepped; React's own `state` is the last one worth showing, so a render never puts it back.
  const stateRef = useRef(state);
  const targetRef = useRef(target);
  targetRef.current = target;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const shownRef = useRef(state);

  const { v, a, rec, body, bodySource, colour } = target;
  useEffect(() => {
    const want: MoodTarget = { v, a, rec, body, bodySource, colour };
    if (reducedMotion) {
      const next = initialMoodState(want);
      if (next.v !== stateRef.current.v || next.a !== stateRef.current.a || next.rec !== stateRef.current.rec || next.bk !== stateRef.current.bk || next.mk !== stateRef.current.mk || stateRef.current !== shownRef.current) { stateRef.current = next; shownRef.current = next; setState(next); }
      return undefined;
    }
    if (settled(stateRef.current, want)) return undefined;
    let last = ticker.now();
    const handle = ticker.setInterval(() => {
      const now = ticker.now();
      const next = stepMood(stateRef.current, targetRef.current, now - last);
      last = now;
      stateRef.current = next;
      const arrived = settled(next, targetRef.current);
      if (arrived || seen(shownRef.current, next, targetRef.current.body, themeRef.current)) { shownRef.current = next; setState(next); }
      if (arrived) ticker.clearInterval(handle);
    }, STEP_MS);
    return () => ticker.clearInterval(handle);
  }, [v, a, rec, body, bodySource, colour, reducedMotion, ticker]);

  const palette = useMemo(() => paletteOfState(state, body, theme), [state, body, theme]);
  const arousal = state.a === a ? a : Math.round(state.a * TENTHS) / TENTHS;
  return { palette, mk: state.mk, arousal };
}

export type { BodyWord };
