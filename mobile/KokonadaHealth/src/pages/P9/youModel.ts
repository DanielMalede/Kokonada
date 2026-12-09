// P9's display model (B3 P9 spec §3, charter §3): pure tables from the ports' answers to what the page
// draws. No copy here: the page maps each value to its key.

import type { AccountIdentity, IdentityRead } from '../../app/ports/account.ts';
import type { ConsentStatus } from '../../app/ports/consent.ts';
import type { IntegrationsStatus } from '../../app/ports/integrations.ts';

export type HealthStatus = 'pending' | 'on' | 'off' | 'stale' | 'unknown' | 'withdrawing';
export type HealthAction = 'withdraw' | 'turnOn' | 'review' | 'retry';

export interface HealthView {
  readonly status: HealthStatus;
  /** The section's one Button, or null while nothing may be pressed (pending, withdrawing, owed). */
  readonly action: HealthAction | null;
}

/**
 * (§3 "Health data") On only for a current grant (MB-050); {granted, stale} reads stale (DEC-089); a
 * standing owed marker, or a running withdrawal, reads `withdrawing` and never On (R2, item 112).
 */
export function healthView(status: ConsentStatus | null, withdrawing: boolean): HealthView {
  if (withdrawing || status?.owed === true) return { status: 'withdrawing', action: null };
  if (status === null) return { status: 'pending', action: null };
  switch (status.grant) {
    case 'current':
      return { status: 'on', action: 'withdraw' };
    case 'stale':
      return { status: 'stale', action: 'review' };
    case 'none':
      return { status: 'off', action: 'turnOn' };
    default:
      return { status: 'unknown', action: 'retry' };
  }
}

/** (P9-F) The first visible character of the name, uppercased; a surrogate pair stays whole. No Intl (P5 §0.6). */
export function monogram(name: string | null): string | null {
  if (name === null) return null;
  const first = Array.from(name.trim())[0];
  return first === undefined ? null : first.toUpperCase();
}

export type IdentityView =
  | { readonly kind: 'pending' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'loaded' | 'unreachable'; readonly name: string | null; readonly email: string | null; readonly letter: string | null };

const shown = (kind: 'loaded' | 'unreachable', identity: AccountIdentity): IdentityView => ({
  kind,
  name: identity.displayName,
  email: identity.email,
  letter: monogram(identity.displayName),
});

/**
 * (§3 "Identity", RA-120) The last answer, or the last good identity for this uid when a refocus fails:
 * unreachable keeps it and says so; any other failure keeps it as it was.
 */
export function identityView(read: IdentityRead | null, lastGood: AccountIdentity | null): IdentityView {
  if (read === null || read.kind === 'abandoned') return lastGood ? shown('loaded', lastGood) : { kind: 'pending' };
  if (read.kind === 'loaded') return shown('loaded', read.identity);
  if (lastGood === null) return { kind: 'failed' };
  return shown(read.kind === 'unreachable' ? 'unreachable' : 'loaded', lastGood);
}

export type ConnectionsSummary = { readonly kind: 'list'; readonly names: string } | { readonly kind: 'none' } | { readonly kind: 'unavailable' };

/**
 * (§3 "Connections") The lanes from IntegrationsPort, never `biometricProvider`: Spotify, YouTube (status
 * only), Garmin from `garmin:{linked}`, and the strap by its local, sanitised label. A plain ", " join: no
 * Intl.ListFormat (P5 §0.6). Provider names are never translated (P5 §0.8).
 */
export function connectionsSummary(status: IntegrationsStatus | null, strapLabel: string | null): ConnectionsSummary {
  if (status === null) return { kind: 'unavailable' };
  const names: string[] = [];
  if (status.spotifyConnected) names.push('Spotify');
  if (status.youtubeConnected) names.push('YouTube');
  if (status.garmin.linked) names.push('Garmin');
  if (strapLabel !== null && strapLabel !== '') names.push(strapLabel);
  return names.length === 0 ? { kind: 'none' } : { kind: 'list', names: names.join(', ') };
}
