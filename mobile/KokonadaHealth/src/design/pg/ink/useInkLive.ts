// The one clock behind a screen: a single frame callback on the UI thread that steps everything that lives in the canvas (the
// pebble's glide, the mood's colour, the breath, the tap blooms, the genesis) and writes shared values the canvas draws from.
// React only says where things should go; no React state moves with time.
//
// What it costs: at rest it writes the scene's time and the ink's phase together, 30 times a second (15 in battery saver), so the
// canvas and the glass over it are redrawn that often and not at the display's rate. The ink has no clock of its own: two clocks
// fell out of step after a glide and redrew everything twice (UI-1067). While something travels (a glide, the genesis, the first
// two seconds of a bloom) it draws every frame, 60 a second at most. Where nothing would be seen (no pebble and no moving field, or
// a surface over the whole canvas) it writes nothing; above a sheet that leaves a strip it goes on, as the prototype does (UI-1069).
//
// Reduced motion runs no frame callback at all: every value is written once, at its end. No body signal is an input (DEC-207).
import { useCallback, useEffect, useRef } from 'react';
import { useFrameCallback, useSharedValue, type FrameInfo, type SharedValue } from 'react-native-reanimated';
import type { Palette, Theme } from '../color/mood';
import { initialMoodState, type MoodState, type MoodTarget } from '../color/moodField';
import { inkOpacity } from './inkModel';
import { advanceInkPhase } from './inkPhase';
import { inkSignals } from './inkSignals';
import { BLOOM_LIFE_S, BLOOM_MAX, GENESIS_S, MAX_FRAME_S, MAX_SAVER_FRAME_S, NO_GENESIS, dueFrame, genesisAt, releaseGenesis, samePlace, stepPlace, type Genesis, type Place } from './liveMotion';
import { bodyIndex, livePalette, moodRgb9, rgb9, stepMoodLive, type Rgb9 } from './moodLive';
import { PEBBLE } from '../tokens/pebble.generated';

/** A bloom being drawn: where, in which colours, and the clock's time it began. */
export type LiveBloom = { id: number; x: number; y: number; rgb: Rgb9; t0: number };
/** What the canvas draws a mood from: its nine channels and how much colour the pebble wears. */
export type LiveLook = { rgb: Rgb9; mk: number };

export type InkLive = {
  /** The scene's clock in seconds, for the breath and the blooms. */
  t: SharedValue<number>;
  place: SharedValue<Place>;
  look: SharedValue<LiveLook>;
  /** The field layer's opacity. */
  opacity: SharedValue<number>;
  genesis: SharedValue<Genesis>;
  blooms: SharedValue<LiveBloom[]>;
  /** The ink field's phase, stepped in the scene's own frames. */
  ink: SharedValue<number>;
  /** How fast the phase grows; the field that draws it says (InkField). 0 holds it still. */
  speed: SharedValue<number>;
};

export type InkLiveArgs = {
  theme: Theme;
  /** Where the pebble should be; the glide is made here. */
  place: Place;
  /** What the colour should be; the change is made here. Null: `palette`, `mk` and `opacity` are the caller's and are drawn as they come. */
  mood: MoodTarget | null;
  palette: Palette;
  mk: number;
  opacity: number;
  /** False: the person turned the living background off, and the field is drawn at .55 of its strength (prototype:400). */
  fieldOn: boolean;
  /** False under reduced motion: everything is at its end at once and no frame callback runs. */
  animate: boolean;
  /** False under reduced motion and in battery saver: a tap does not bloom (prototype:403). */
  blooms: boolean;
  /** Battery saver: a resting scene is drawn half as often. */
  saver?: boolean;
  /** The canvas's height in dp: a layer that hides that much hides the whole scene. Without it nothing does. */
  height?: number;
  /** The plate's radius on this canvas, which places a tap. */
  plateR: number;
};

type LiveMood = Omit<MoodTarget, 'body'> & { body: number };
type Goal = { place: Place; mood: LiveMood | null; day: boolean; genesis: number; fieldOn: boolean; saver: boolean };
type Mind = { pendingMs: number; /** How long the ink's own next step has waited. */ inkMs: number; /** How long the whole scene has been hidden. */ coveredMs: number; mood: MoodState; body: number; day: boolean; genesis: number; genesisT0: number; bloom: number };
const HOT_BLOOM_S = 2;
/** A laid-out height is rounded to the pixel. */
const PIXEL_DP = 1;
/** A sheet over the whole screen takes this long to be up: until then the scene lives on beside it. */
const COVER_AFTER_MS = PEBBLE.motion.sheet.riseMs;

const lookOf = (args: InkLiveArgs, state: MoodState): LiveLook => (args.mood ? { rgb: livePalette(state, bodyIndex(args.mood.body), args.theme === 'day'), mk: state.mk } : { rgb: rgb9(args.palette), mk: args.mk });
const opacityOf = (args: InkLiveArgs): number => (args.mood ? inkOpacity({ theme: args.theme, mk: args.mood.colour ? 1 : 0, fieldOn: args.fieldOn, ink: args.place.ink }) : args.opacity);

export function useInkLive(args: InkLiveArgs): InkLive {
  const { theme, place: to, mood, palette, mk, opacity: flatOpacity, animate, height: canvasHeight } = args;
  const first = useRef<{ mood: MoodState; look: LiveLook; opacity: number } | null>(null);
  if (first.current === null) {
    const state = initialMoodState(mood ?? { v: 0, a: 0, rec: 0, body: null, bodySource: false, colour: false });
    first.current = { mood: state, look: lookOf(args, state), opacity: opacityOf(args) };
  }
  const t = useSharedValue(0);
  const place = useSharedValue<Place>(to);
  const look = useSharedValue<LiveLook>(first.current.look);
  const opacity = useSharedValue(first.current.opacity);
  const genesis = useSharedValue<Genesis>(NO_GENESIS);
  const blooms = useSharedValue<LiveBloom[]>([]);
  const ink = useSharedValue(0);
  const speed = useSharedValue(0);
  const covered = useSharedValue(false);
  const inbox = useSharedValue<LiveBloom | null>(null);
  const goal = useSharedValue<Goal>({ place: to, mood: mood ? { ...mood, body: bodyIndex(mood.body) } : null, day: theme === 'day', genesis: 0, fieldOn: args.fieldOn, saver: args.saver === true });
  const mind = useSharedValue<Mind>({ pendingMs: 0, inkMs: 0, coveredMs: 0, mood: first.current.mood, body: bodyIndex(mood?.body ?? null), day: theme === 'day', genesis: 0, genesisT0: 0, bloom: 0 });
  const genesisId = useRef(0);
  const latest = useRef(args);
  latest.current = args;

  const send = useRef(() => {
    const a = latest.current;
    goal.value = { place: a.place, mood: a.mood ? { ...a.mood, body: bodyIndex(a.mood.body) } : null, day: a.theme === 'day', genesis: genesisId.current, fieldOn: a.fieldOn, saver: a.saver === true };
    if (!a.animate) {
      const state = a.mood ? initialMoodState(a.mood) : mind.value.mood;
      mind.value = { ...mind.value, pendingMs: 0, mood: state, body: bodyIndex(a.mood?.body ?? null), day: a.theme === 'day', genesis: genesisId.current };
      place.value = a.place;
      look.value = lookOf(a, state);
      opacity.value = opacityOf(a);
      genesis.value = genesisId.current > 0 ? { ...genesisAt(GENESIS_S), glow: 1 } : NO_GENESIS;
      blooms.value = [];
    } else if (!a.mood) {
      look.value = lookOf(a, mind.value.mood);
      opacity.value = a.opacity;
    }
  }).current;

  const moodKey = mood ? [mood.v, mood.a, mood.rec, mood.body, mood.bodySource, mood.colour].join() : `${palette.p}${palette.s}${palette.a},${mk},${flatOpacity}`;
  const mounted = useRef(false);
  useEffect(() => {
    // The first values are already in place; the effect of the mount has nothing to say.
    if (mounted.current) send();
    mounted.current = true;
  }, [send, to.x, to.y, to.r, to.ink, moodKey, theme, animate, args.fieldOn, args.saver]);

  const wasCovered = useRef(false);
  useEffect(() => {
    const seen = { bloom: inkSignals.read().bloom?.id ?? 0 };
    const hear = () => {
      const s = inkSignals.read();
      const whole = canvasHeight !== undefined && s.cover > canvasHeight - PIXEL_DP;
      if (whole !== wasCovered.current) { wasCovered.current = whole; covered.value = whole; }
      if (s.genesis !== genesisId.current) { genesisId.current = s.genesis; send(); }
      if (s.bloom && s.bloom.id !== seen.bloom) {
        seen.bloom = s.bloom.id;
        const a = latest.current;
        if (a.blooms) inbox.value = { id: s.bloom.id, x: a.place.x + s.bloom.at.x * a.plateR, y: a.place.y - s.bloom.at.y * a.plateR, rgb: moodRgb9(s.bloom.mood.x, s.bloom.mood.y, a.mood?.rec ?? 1, a.theme === 'day'), t0: 0 };
      }
    };
    hear();
    return inkSignals.subscribe(hear);
  }, [send, inbox, covered, canvasHeight]);

  // Kept across renders: Reanimated registers a new function as a new callback, whose first frame has no time.
  const step = useCallback((info: FrameInfo) => {
    'worklet';
    const m = mind.value;
    const g = goal.value;
    const gapMs = info.timeSincePreviousFrame ?? 0;
    const pendingMs = m.pendingMs + gapMs;
    const coveredMs = covered.value ? m.coveredMs + gapMs : 0;
    const now = t.value;
    const note = inbox.value;
    const flying = blooms.value;
    const swell = genesis.value;
    const newBloom = note !== null && note.id !== m.bloom;
    const running = g.genesis > 0 && (g.genesis !== m.genesis || now - m.genesisT0 < GENESIS_S);
    const releasing = g.genesis === 0 && (swell.grow !== 1 || swell.glow !== 1);
    const youngest = flying.length > 0 ? now - flying[flying.length - 1].t0 : HOT_BLOOM_S;
    const hot = newBloom || running || releasing || youngest < HOT_BLOOM_S || !samePlace(place.value, g.place);
    if (!dueFrame(pendingMs, hot, g.saver)) {
      mind.value = { ...m, pendingMs, coveredMs };
      return;
    }
    const dt = Math.min(g.saver && !hot ? MAX_SAVER_FRAME_S : MAX_FRAME_S, pendingMs / 1000);
    const at = now + dt;
    const from = place.value;
    const hidden = !hot && coveredMs > COVER_AFTER_MS;
    // Only the pebble and the blooms read the time: with neither on screen it stands.
    if (hot || (!hidden && (from.r > 0 || flying.length > 0))) t.value = at;
    // The ink steps only in a frame the scene draws, so the two are always one redraw.
    let inkMs = 0;
    if (!hidden) {
      const next = advanceInkPhase({ phase: ink.value, pendingMs: m.inkMs }, pendingMs, speed.value);
      if (next.phase !== ink.value) ink.value = next.phase;
      inkMs = next.pendingMs;
    }

    let moved = from;
    if (!samePlace(from, g.place)) {
      moved = stepPlace(from, g.place, dt);
      place.value = moved;
    }

    let state = m.mood;
    if (g.mood !== null) {
      state = stepMoodLive(m.mood, g.mood, dt);
      const was = m.mood;
      const still = state.v === was.v && state.a === was.a && state.rec === was.rec && state.bk === was.bk && state.mk === was.mk && g.mood.body === m.body && g.day === m.day;
      if (!still) look.value = { rgb: livePalette(state, g.mood.body, g.day), mk: state.mk };
      const o = inkOpacity({ theme: g.day ? 'day' : 'night', mk: state.mk, fieldOn: g.fieldOn, ink: moved.ink });
      if (o !== opacity.value) opacity.value = o;
    }

    let genesisT0 = m.genesisT0;
    if (g.genesis > 0) {
      if (g.genesis !== m.genesis) genesisT0 = now;
      if (running) genesis.value = genesisAt(at - genesisT0);
    } else if (releasing) genesis.value = releaseGenesis(swell, dt);

    if (newBloom || (flying.length > 0 && at - flying[0].t0 > BLOOM_LIFE_S)) {
      const alive: LiveBloom[] = [];
      for (let i = 0; i < flying.length; i++) if (at - flying[i].t0 <= BLOOM_LIFE_S) alive.push(flying[i]);
      if (newBloom && note !== null) alive.push({ id: note.id, x: note.x, y: note.y, rgb: note.rgb, t0: now });
      blooms.value = alive.slice(-BLOOM_MAX);
    }
    mind.value = { pendingMs: 0, inkMs, coveredMs, mood: state, body: g.mood === null ? -1 : g.mood.body, day: g.day, genesis: g.genesis, genesisT0, bloom: note !== null ? note.id : m.bloom };
  }, [blooms, covered, genesis, goal, inbox, ink, look, mind, opacity, place, speed, t]);
  const frame = useFrameCallback(step, animate);
  useEffect(() => { frame.setActive(animate); }, [frame, animate]);

  return useRef<InkLive>({ t, place, look, opacity, genesis, blooms, ink, speed }).current;
}
