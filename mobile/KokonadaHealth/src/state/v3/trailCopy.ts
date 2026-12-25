// The sentence for one row of what changed along a set (the moment sheet and the receipt, section 4). A row the
// server may add that has no sentence yet (a lost source, a body-state change) draws nothing rather than a key.
import { STRINGS, type StrKey } from '../../i18n/v3/strings';
import type { MomentRowView } from '../../net/wire';

/** A press says of the songs only what the server said (`changed`, H-06): changed, stayed the same, or nothing at all for an older row. */
export function trailKey(r: MomentRowView): StrKey | null {
  if (r.kind === 'steer' || r.kind === 'offer_accepted') {
    if (r.d === null) return null;
    const base = `trail.${r.kind}.${r.d < 0 ? 'softer' : 'livelier'}`;
    if (r.kind === 'steer' && r.changed !== true) return `${base}.${r.changed === false ? 'kept' : 'asked'}` as StrKey;
    return base as StrKey;
  }
  const k = `trail.${r.kind}`;
  return k in STRINGS ? (k as StrKey) : null;
}
