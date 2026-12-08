// P2's quiet zones (B2 P2 charter §3 "Quiet zones", RA-68; invariant 10). One slot table at fixed indices,
// QUIET_SLOTS long: absent zones are zero rects with presence 0, presence is clamped to [0, 1].
//   · slots 0, 2 and 5 come from useChromeRects() {avatar, navAndStrip, notice}, translated by the field view's
//     window origin; slot 2 takes the larger of the chrome rect and the band P2 reserves for the strip;
//   · slot 1 is the AI line, 3 the voice box and 4 the Well, in the field view's own coordinates.

import type { ChromeRects, Rect } from '../../P1/navigation/contract.ts';

export const QUIET_SLOT = { avatar: 0, aiLine: 1, navAndStrip: 2, voiceBox: 3, well: 4, notice: 5 } as const;
const SLOTS = 6;

export interface QuietInputs {
  readonly chrome: ChromeRects | null;
  /** The field view's window origin: chrome rects are in window coordinates. */
  readonly origin: { readonly x: number; readonly y: number };
  readonly aiLine: Rect | null;
  readonly voiceBox: Rect | null;
  readonly well: Rect | null;
  /** The strip band P2 reserves (strip.minHeight), in the field view's coordinates. */
  readonly stripBand: Rect | null;
}

export interface QuietZones {
  readonly rects: readonly Rect[];
  readonly presence: readonly number[];
}

const ZERO: Rect = { x: 0, y: 0, width: 0, height: 0 };

function finite(r: Rect | null): r is Rect {
  return r !== null && [r.x, r.y, r.width, r.height].every(Number.isFinite) && r.width > 0 && r.height > 0;
}

function shift(r: Rect | null, o: { x: number; y: number }): Rect | null {
  return r === null ? null : { x: r.x - o.x, y: r.y - o.y, width: r.width, height: r.height };
}

function larger(a: Rect | null, b: Rect | null): Rect | null {
  if (!finite(a)) return finite(b) ? b : null;
  if (!finite(b)) return a;
  return a.width * a.height >= b.width * b.height ? a : b;
}

export function quietZones(i: QuietInputs): QuietZones {
  const origin = { x: Number.isFinite(i.origin.x) ? i.origin.x : 0, y: Number.isFinite(i.origin.y) ? i.origin.y : 0 };
  const slots: (Rect | null)[] = new Array(SLOTS).fill(null);
  slots[QUIET_SLOT.avatar] = shift(i.chrome?.avatar ?? null, origin);
  slots[QUIET_SLOT.aiLine] = i.aiLine;
  slots[QUIET_SLOT.navAndStrip] = larger(shift(i.chrome?.navAndStrip ?? null, origin), i.stripBand);
  slots[QUIET_SLOT.voiceBox] = i.voiceBox;
  slots[QUIET_SLOT.well] = i.well;
  slots[QUIET_SLOT.notice] = shift(i.chrome?.notice ?? null, origin);
  const rects = slots.map((r) => (finite(r) ? r : ZERO));
  const presence = slots.map((r) => (finite(r) ? 1 : 0));
  return { rects, presence };
}
