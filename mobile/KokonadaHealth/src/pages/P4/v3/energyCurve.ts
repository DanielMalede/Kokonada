// The line of section 3 (prototype DPK, L1247; drawn into a 300 by 70 box, starting at x = 296 and ending at x = 4): what we
// asked of the music from the start of the set to its end. Each direction has its own path of cubic curves; "up" with the
// gentler rise confirmed at the start (`soft`) is its own, flatter path. A drawing of a request, never a measurement.
import type { PlanDir } from '../../../net/wire';

export type Pt = { x: number; y: number };
export const VIEW_W = 300;
export const VIEW_H = 70;

/** M x y, then C x1 y1 x2 y2 x y, then S x2 y2 x y (the first control mirrored), as in the prototype's path strings. */
const PATHS = {
  upsoft: 'M296 54C230 52 160 46 110 41S40 34 4 32',
  auto: 'M296 32C240 33 200 34 160 35S70 37 4 38',
  stay: 'M296 36C220 36 80 36 4 36',
  down: 'M296 20C230 24 160 34 110 42S40 52 4 54',
  up: 'M296 54C230 50 160 40 110 32S40 20 4 18',
} as const;
export type CurveKey = keyof typeof PATHS;

export const curveKey = (dir: PlanDir, soft: boolean): CurveKey => (dir === 'up' && soft ? 'upsoft' : dir);

type Seg = [Pt, Pt, Pt, Pt];

function segments(d: string): Seg[] {
  const tokens = d.match(/[MCS]|-?\d+(?:\.\d+)?/g) ?? [];
  const out: Seg[] = [];
  let i = 0;
  let cur: Pt = { x: 0, y: 0 };
  let lastC2: Pt = cur;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    const c = tokens[i++];
    if (c === 'M') cur = { x: num(), y: num() };
    else if (c === 'C') {
      const p1 = { x: num(), y: num() }; const p2 = { x: num(), y: num() }; const p3 = { x: num(), y: num() };
      out.push([cur, p1, p2, p3]); cur = p3; lastC2 = p2;
    } else if (c === 'S') {
      const p2 = { x: num(), y: num() }; const p3 = { x: num(), y: num() };
      const p1 = { x: 2 * cur.x - lastC2.x, y: 2 * cur.y - lastC2.y };
      out.push([cur, p1, p2, p3]); cur = p3; lastC2 = p2;
    }
  }
  return out;
}

const at = (s: Seg, t: number): Pt => {
  const u = 1 - t;
  const f = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: f(s[0].x, s[1].x, s[2].x, s[3].x), y: f(s[0].y, s[1].y, s[2].y, s[3].y) };
};

/** The curve as points from the start of the set (x near 296) to its end (x near 4), `steps` per cubic. */
export function samplePath(k: CurveKey, steps = 14): Pt[] {
  const pts: Pt[] = [];
  segments(PATHS[k]).forEach((s, si) => {
    for (let j = si === 0 ? 0 : 1; j <= steps; j++) pts.push(at(s, j / steps));
  });
  return pts;
}

/** The dash of a stretch (`stroke-dasharray="7 6"`, L1248): along a path the line is on for 7 units, off for 6, and so on from the path's start.
 *  For the piece of path that begins `cum` units from the start and is `len` long, the on-parts as fractions [from, to] of that piece: a dash
 *  that starts or ends inside the piece is cut there, so the rhythm holds whatever the length of the sampled pieces. */
export const DASH_ON = 7;
export const DASH_OFF = 6;
export function dashSpans(cum: number, len: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (len <= 0) return out;
  const period = DASH_ON + DASH_OFF;
  for (let k = Math.floor(cum / period); k * period < cum + len; k++) {
    const a = Math.max(k * period, cum);
    const b = Math.min(k * period + DASH_ON, cum + len);
    if (b > a) out.push([(a - cum) / len, (b - cum) / len]);
  }
  return out;
}
