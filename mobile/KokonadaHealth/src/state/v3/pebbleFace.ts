// What the pebble may say (DEC-207, A-04, token rule T-21). Before the user's own tap, body data sets only the
// colour and a body word labelled as an estimate (S-15); a mood word appears only after a tap. The mood anchor is
// the nearest of the 17 anchors to the mean of the taps (prototype palAt + moodNow, L236-L245, L376); the
// sentence is the sector of the last tap (prototype sentence() + SECT, L331, L431).
import type { BodyState, Tap } from '../../net/wire';

export type MoodAnchor =
  | 'stress' | 'alertness' | 'energy' | 'excitement'
  | 'tension' | 'restlessness' | 'focus' | 'joy'
  | 'sadness' | 'indifference' | 'contentment' | 'ease'
  | 'heaviness' | 'tiredness' | 'calm' | 'serenity'
  | 'balance';

/** [valence, arousal, key] — the prototype's MOODS order and grid (tokens color.mood.anchors). */
export const MOOD_ANCHORS: ReadonlyArray<readonly [number, number, MoodAnchor]> = [
  [-0.75, 0.75, 'stress'], [-0.25, 0.75, 'alertness'], [0.25, 0.75, 'energy'], [0.75, 0.75, 'excitement'],
  [-0.75, 0.25, 'tension'], [-0.25, 0.25, 'restlessness'], [0.25, 0.25, 'focus'], [0.75, 0.25, 'joy'],
  [-0.75, -0.25, 'sadness'], [-0.25, -0.25, 'indifference'], [0.25, -0.25, 'contentment'], [0.75, -0.25, 'ease'],
  [-0.75, -0.75, 'heaviness'], [-0.25, -0.75, 'tiredness'], [0.25, -0.75, 'calm'], [0.75, -0.75, 'serenity'],
  [0, 0, 'balance'],
];

export type PebbleFace =
  | { kind: 'empty' }
  | { kind: 'body'; bodyState: BodyState; estimate: true }
  | { kind: 'mood'; anchor: MoodAnchor; count: number };

export function meanOf(taps: readonly Tap[]): Tap {
  const n = taps.length || 1;
  const m = taps.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 });
  return { x: Math.max(-1, Math.min(1, m.x)), y: Math.max(-1, Math.min(1, m.y)) };
}

export function moodAnchorOf(taps: readonly Tap[]): MoodAnchor {
  const m = meanOf(taps);
  let best = MOOD_ANCHORS[0][2];
  let bestD = Infinity;
  for (const [v, a, key] of MOOD_ANCHORS) {
    const d = (m.x - v) ** 2 + (m.y - a) ** 2;
    if (d < bestD) { bestD = d; best = key; }
  }
  return best;
}

/** 'middle' within 0.15 of the centre, else the 45° sector 0…7 counter-clockwise from "pleasant". */
export function sectorOf(tap: Tap): 'middle' | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  if (Math.hypot(tap.x, tap.y) < 0.15) return 'middle';
  const k = ((Math.round((Math.atan2(tap.y, tap.x) * 180) / Math.PI / 45) % 8) + 8) % 8;
  return k as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

export function pebbleFace(p: { taps: readonly Tap[]; bodyState: BodyState | null; afterMode: boolean }): PebbleFace {
  if (p.taps.length) return { kind: 'mood', anchor: moodAnchorOf(p.taps), count: p.taps.length };
  if (!p.afterMode && p.bodyState) return { kind: 'body', bodyState: p.bodyState, estimate: true };
  return { kind: 'empty' };
}

/** A-01 (DEC-216): the notice's string keys; the body sentence only while body_state is non-null. */
export function aiNoticeKeys(bodyState: BodyState | null): Array<'ai.notice' | 'ai.bodyNotice'> {
  return bodyState ? ['ai.notice', 'ai.bodyNotice'] : ['ai.notice'];
}
