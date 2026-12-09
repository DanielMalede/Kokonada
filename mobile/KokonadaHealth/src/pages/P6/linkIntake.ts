// P6's link intake (RA-106; spec §5 "Links"). P6 consumes the kokonada://integrations delivery (P1's, B1 invariant 11,
// or the adapter's own Linking listener in the test build). A link only triggers a re-pull. A success notice shows only
// for an attempt this account started in this session, once the re-pull confirms it; an error notice only for an
// attempt too, so a spoofed link (adb, another app) gives 0 notices and 1 re-pull. Every code is matched against a
// closed set, so no part of the URL can reach the screen (CMP-133). Pure: it never throws.
//
// The Spotify return codes follow OPS-681's parser (src/experience/profile/spotifyConnectReturn.ts, #355):
// ?music=spotify on success, ?error=spotify_access_denied on the person's Cancel (silent), any other spotify_* a failure.

export type LinkLane = 'garmin' | 'spotify';

/** The provider's name as the person knows it, for the announcement of a confirmed link (never translated). */
export const LINK_LANE_NAME: Readonly<Record<LinkLane, string>> = {
  garmin: 'Garmin Connect',
  spotify: 'Spotify',
};

export type LinkSignal =
  | { readonly kind: 'none' }
  | { readonly kind: 'garminLinked' }
  | { readonly kind: 'garminUnconfigured' }
  | { readonly kind: 'garminError' }
  | { readonly kind: 'spotifyLinked' }
  | { readonly kind: 'spotifyCancelled' }
  | { readonly kind: 'spotifyError' }
  | { readonly kind: 'other' };

export type LinkNotice =
  | { readonly key: 'connect.garmin.linkedNotice' }
  | { readonly key: 'connect.announce.connected'; readonly args: { readonly name: 'Spotify' } }
  | { readonly key: 'connect.garmin.error' }
  | { readonly key: 'shell.link.notConnected' };

export interface LinkDecision {
  /** Re-read the integrations status. */
  readonly repull: boolean;
  /** After the re-pull, call confirm() for this lane. */
  readonly confirm: LinkLane | null;
  readonly notice: LinkNotice | null;
  /** error=garmin_unconfigured: the unconfigured line. */
  readonly unconfigured: boolean;
}

const RETURN_RE = /^kokonada:\/\/integrations\/?(?:\?([^#]*))?(?:#.*)?$/i;

function readParam(query: string, name: string): string | null {
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('=');
    const key = eq < 0 ? pair : pair.slice(0, eq);
    if (key !== name) continue;
    try {
      return decodeURIComponent((eq < 0 ? '' : pair.slice(eq + 1)).replace(/\+/g, ' '));
    } catch {
      return null;
    }
  }
  return null;
}

export function parseIntegrationsLink(url: unknown): LinkSignal {
  if (typeof url !== 'string') return { kind: 'none' };
  const m = RETURN_RE.exec(url.trim());
  if (!m) return { kind: 'none' };
  const query = m[1] ?? '';
  const error = readParam(query, 'error')?.toLowerCase() ?? null;
  if (error !== null) {
    if (error === 'garmin_unconfigured') return { kind: 'garminUnconfigured' };
    if (error.startsWith('garmin_')) return { kind: 'garminError' };
    if (error === 'spotify_access_denied') return { kind: 'spotifyCancelled' };
    if (/^spotify_./.test(error)) return { kind: 'spotifyError' };
    return { kind: 'other' };
  }
  if (readParam(query, 'music') === 'spotify') return { kind: 'spotifyLinked' };
  if (readParam(query, 'biometric') === 'garmin') return { kind: 'garminLinked' };
  return { kind: 'other' };
}

export interface LinkIntake {
  /** This account started a browser connect for the lane, in this session epoch. */
  attempt(lane: LinkLane, epoch: number): void;
  deliver(url: unknown, epoch: number): LinkDecision;
  /** The re-pull answered: the success notice, once, for a pending attempt of this epoch that the status confirms. */
  confirm(lane: LinkLane, linked: boolean, epoch: number): LinkNotice | null;
  /** An account switch or a sign-out: every attempt dropped (RA-94). */
  reset(): void;
}

const NOTHING: LinkDecision = { repull: false, confirm: null, notice: null, unconfigured: false };
const SUCCESS: Readonly<Record<LinkLane, LinkNotice>> = {
  garmin: { key: 'connect.garmin.linkedNotice' },
  spotify: { key: 'connect.announce.connected', args: { name: 'Spotify' } },
};

export function createLinkIntake(): LinkIntake {
  const attempts = new Map<LinkLane, number>();
  const pending = (lane: LinkLane, epoch: number): boolean => attempts.get(lane) === epoch;
  const anyPending = (epoch: number): boolean => [...attempts.values()].some((e) => e === epoch);

  return {
    attempt(lane, epoch) {
      attempts.set(lane, epoch);
    },
    deliver(url, epoch) {
      // An attempt from another epoch (another account) is gone for good.
      for (const [lane, e] of attempts) if (e !== epoch) attempts.delete(lane);
      const signal = parseIntegrationsLink(url);
      switch (signal.kind) {
        case 'none':
          return NOTHING;
        case 'garminLinked':
          return { ...NOTHING, repull: true, confirm: pending('garmin', epoch) ? 'garmin' : null };
        case 'spotifyLinked':
          return { ...NOTHING, repull: true, confirm: pending('spotify', epoch) ? 'spotify' : null };
        case 'garminUnconfigured':
          attempts.delete('garmin');
          return { ...NOTHING, repull: true, unconfigured: true };
        case 'garminError': {
          const had = pending('garmin', epoch);
          attempts.delete('garmin');
          return { ...NOTHING, repull: true, notice: had ? { key: 'connect.garmin.error' } : null };
        }
        case 'spotifyCancelled':
          attempts.delete('spotify');
          return { ...NOTHING, repull: true };
        case 'spotifyError': {
          const had = pending('spotify', epoch);
          attempts.delete('spotify');
          return { ...NOTHING, repull: true, notice: had ? { key: 'shell.link.notConnected' } : null };
        }
        case 'other':
          return { ...NOTHING, repull: true, notice: anyPending(epoch) ? { key: 'shell.link.notConnected' } : null };
      }
    },
    confirm(lane, linked, epoch) {
      if (!pending(lane, epoch)) return null;
      if (!linked) return null;
      attempts.delete(lane);
      return SUCCESS[lane];
    },
    reset() {
      attempts.clear();
    },
  };
}
