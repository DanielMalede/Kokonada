// The sentence for one row of what changed along a set (the moment sheet and the receipt, section 4). A row the
// server may add that has no sentence yet (a lost source, a body-state change) draws nothing rather than a key.
import { STRINGS, type StrKey } from '../../i18n/v3/strings';
import type { MomentRowView } from '../../net/wire';

export function trailKey(r: MomentRowView): StrKey | null {
  if (r.kind === 'steer' || r.kind === 'offer_accepted') {
    if (r.d === null) return null;
    return `trail.${r.kind}.${r.d < 0 ? 'softer' : 'livelier'}` as StrKey;
  }
  const k = `trail.${r.kind}`;
  return k in STRINGS ? (k as StrKey) : null;
}
