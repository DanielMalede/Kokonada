// The palette a surface shows, stepped over time on the contract's time constants (moodField.ts). It rests when it has
// arrived: while the target holds still there is no timer, so a settled screen never wakes the JS thread. Reduced motion
// has no transition at all: a change is the next frame.
import { useEffect, useRef, useState } from 'react';
import type { BodyWord, Palette, Theme } from '../color/mood';
import { initialMoodState, paletteOfState, settled, stepMood, type MoodState, type MoodTarget } from '../color/moodField';
import { INK_FRAME_MS } from '../ink/inkModel';
import type { Ticker } from '../ink/useInkClock';

const realTicker: Ticker = { setInterval: (fn, ms) => setInterval(fn, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>), now: () => Date.now() };

/** What the surface wears: the palette, how much colour it wears (mk, 0..1: 0 is the neutral ground and the clear lens) and the eased arousal of the user's own tap. */
export type MoodLook = { palette: Palette; mk: number; arousal: number };

export function useMoodPalette(target: MoodTarget, theme: Theme, reducedMotion: boolean, ticker: Ticker = realTicker): MoodLook {
  const [state, setState] = useState<MoodState>(() => initialMoodState(target));
  const stateRef = useRef(state);
  stateRef.current = state;
  const targetRef = useRef(target);
  targetRef.current = target;

  const { v, a, rec, body, bodySource, colour } = target;
  useEffect(() => {
    const want: MoodTarget = { v, a, rec, body, bodySource, colour };
    if (reducedMotion) {
      const next = initialMoodState(want);
      if (next.v !== stateRef.current.v || next.a !== stateRef.current.a || next.rec !== stateRef.current.rec || next.bk !== stateRef.current.bk || next.mk !== stateRef.current.mk) setState(next);
      return undefined;
    }
    if (settled(stateRef.current, want)) return undefined;
    let last = ticker.now();
    const handle = ticker.setInterval(() => {
      const now = ticker.now();
      const next = stepMood(stateRef.current, targetRef.current, now - last);
      last = now;
      stateRef.current = next;
      setState(next);
      if (settled(next, targetRef.current)) ticker.clearInterval(handle);
    }, INK_FRAME_MS);
    return () => ticker.clearInterval(handle);
  }, [v, a, rec, body, bodySource, colour, reducedMotion, ticker]);

  return { palette: paletteOfState(state, body, theme), mk: state.mk, arousal: state.a };
}

export type { BodyWord };
