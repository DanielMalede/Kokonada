// The motion of the living ink as plain worklets, one function per behaviour of the prototype, so each is a number a test can
// read at a time: the pebble's glide between screens (step :391), the tap bloom (bloomDraw :284) and the genesis swell and
// ring (draw :405). Times are in seconds, lengths in dp. Nothing here takes a body signal (DEC-207).
import { INK_FRAME_MS } from './inkModel';
import { FRAME_SLACK_MS } from './inkPhase';

/** Where the pebble is and how strong the field is on this screen: the prototype's sc.x, sc.y, sc.r, sc.ink. */
export type Place = { x: number; y: number; r: number; ink: number };

/** The glide's rate: every part of the place closes 1 - exp(-5 dt) of what is left (prototype:390). */
export const GLIDE_RATE = 5;
/** The longest step a frame may make (prototype loop :1398): after a stall nothing leaps. */
export const MAX_FRAME_S = 0.05;
/** In battery saver a resting scene is drawn every second frame of the ink, 15 times a second (UI-1068), so its step may be longer. */
const SAVER_REST_FRAMES = 2;
export const MAX_SAVER_FRAME_S = 0.1;
const REST_DP = 0.05;
const REST_INK = 0.002;

function chase(x: number, to: number, f: number, rest: number): number {
  'worklet';
  const next = x + (to - x) * f;
  return Math.abs(next - to) < rest ? to : next;
}

export function stepPlace(p: Place, to: Place, dt: number): Place {
  'worklet';
  const f = 1 - Math.exp(-dt * GLIDE_RATE);
  return { x: chase(p.x, to.x, f, REST_DP), y: chase(p.y, to.y, f, REST_DP), r: chase(p.r, to.r, f, REST_DP), ink: chase(p.ink, to.ink, f, REST_INK) };
}

export function samePlace(a: Place, b: Place): boolean {
  'worklet';
  return a.x === b.x && a.y === b.y && a.r === b.r && a.ink === b.ink;
}

/** The tap bloom: at most three at once, 6 s each. */
export const BLOOM_LIFE_S = 6;
export const BLOOM_MAX = 3;
const BLOOM_FROM = 60;
const BLOOM_GROW = 520;

/** A bloom at `age` seconds: its radius in dp of the 390 wide frame and its strength, 0..1 (null: not alive). */
export function bloomAt(age: number): { r: number; strength: number } | null {
  'worklet';
  if (age < 0 || age > BLOOM_LIFE_S) return null;
  const q = age / BLOOM_LIFE_S;
  const e = 1 - (1 - q) * (1 - q);
  return { r: BLOOM_FROM + e * BLOOM_GROW, strength: Math.sin(Math.PI * Math.min(1, q)) * (age < 0.8 ? age / 0.8 : 1) };
}
/** The bloom's alphas at its centre and at 55% of its radius, before its strength (0 at the edge). */
export const BLOOM_ALPHA = { centre: 0.1, ring: 0.13, ringAt: 0.55 } as const;

/** The genesis: 3.8 s in which the pebble grows 10%, its glow swells and a ring leaves it. */
export const GENESIS_S = 3.8;
export type Genesis = { grow: number; glow: number; ringOut: number; ringAlpha: number };
export const NO_GENESIS: Genesis = { grow: 1, glow: 1, ringOut: 0, ringAlpha: 0 };

export function genesisAt(age: number): Genesis {
  'worklet';
  const ph = Math.min(1, Math.max(0, age / GENESIS_S));
  const e = 1 - (1 - ph) * (1 - ph) * (1 - ph);
  return { grow: 1 + 0.1 * e, glow: 1 + 0.8 * Math.sin(Math.PI * ph), ringOut: 16 + e * 190, ringAlpha: 0.4 * (1 - ph) };
}

/** Leaving the genesis: the prototype drops the swell in one frame; here it settles on the glide's own curve. */
export function releaseGenesis(g: Genesis, dt: number): Genesis {
  'worklet';
  const f = 1 - Math.exp(-dt * GLIDE_RATE);
  return { grow: chase(g.grow, 1, f, 0.0005), glow: chase(g.glow, 1, f, 0.005), ringOut: 0, ringAlpha: 0 };
}

/** Display frames shorter than this are gathered: a 120 Hz screen moves the scene at 60. */
const HOT_FRAME_MS = 10;

/** Whether a frame that comes `pendingMs` after the last drawn one draws: every display frame (up to 60) while something travels, 30 a second at rest, 15 in battery saver. */
export function dueFrame(pendingMs: number, hot: boolean, saver = false): boolean {
  'worklet';
  return pendingMs >= (hot ? HOT_FRAME_MS : INK_FRAME_MS * (saver ? SAVER_REST_FRAMES : 1) - FRAME_SLACK_MS);
}
