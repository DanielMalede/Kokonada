// The sentence for one row of what changed along a set (the moment sheet and the receipt, section 4). A row the
// server may add that has no sentence yet (a lost source, a body-state change) draws nothing rather than a key.
import { STRINGS, type StrKey } from '../../i18n/v3/strings';
import type { MomentRowView } from '../../net/wire';

/** A press or an accepted offer says of the songs only what the server said (`changed`, H-06): that they changed. The server stores only `true` (BE-869, BE-889); a row without it says what was asked or confirmed, and nothing of the songs. */
export function trailKey(r: MomentRowView): StrKey | null {
  if (r.kind === 'steer' || r.kind === 'offer_accepted') {
    if (r.d === null) return null;
    const base = `trail.${r.kind}.${r.d < 0 ? 'softer' : 'livelier'}`;
    if (r.changed === true) return base as StrKey;
    return (r.kind === 'steer' ? `${base}.asked` : 'trail.offer_accepted.asked') as StrKey;
  }
  const k = `trail.${r.kind}`;
  return k in STRINGS ? (k as StrKey) : null;
}
