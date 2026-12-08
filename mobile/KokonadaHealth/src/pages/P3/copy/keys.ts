// P3's copy (spec §6, charter §7). Every key P3 and its strip read, by class. P3 has no R strings (P3-M1; spec §6
// "No R strings"), so REGULATED_KEYS is empty and the route's regulatedKeys derive from it.
//
//   · N keys: in the catalogs (C0). Several still carry their placeholder ⟦key⟧ ("as v1"), worded later by the
//     serial copy owner (UI-361).
//   · INTERIM: keys the spec names but no catalog holds yet (the transport labels, the `playing.foreign.*` family, the
//     strip's name and hint). Until the copy owner adds them, the page draws these interim English words; the lane
//     report lists them. They are never health, mood or effect words.
//   · LOCKED: the link-back labels and "Spotify", locked English, never translated (spec §6).

import type { CopyPort } from '../../../design/v2/copy/CopyPort.ts';

export const N_KEYS = [
  'playing.title', 'playing.cover.a11y', 'playing.coverRetrying.a11y', 'playing.position.a11y', 'playing.connecting',
  'playing.trackChanged.a11y', 'playing.empty.title', 'playing.empty.action', 'playing.endOfSet.title', 'playing.more',
  'playing.more.offline', 'playing.disconnected.body', 'playing.reconnect', 'playing.notInstalled.body', 'playing.needsSignIn.body',
  'playing.signIn', 'playing.noProvider.body', 'playing.why', 'playing.upNext.open', 'playing.upNext.title', 'playing.upNext.empty',
  'linkBack.hint.app', 'linkBack.hint.store', 'playing.title.hint', 'playing.cover.hint', 'playing.coverFailed.body',
  'playing.coverFailed.retry', 'strip.coverFailed', 'track.unknownTitle', 'track.unknownArtist', 'playing.restricted.body',
  'provider.beta', 'provider.none.action', 'shell.back', 'shell.modal.close',
] as const;

/** P3 has no regulated copy (spec §6). */
export const REGULATED_KEYS: readonly string[] = [];

/** Spec keys no catalog holds yet, with the interim English the page draws until the copy owner adds them. */
export const INTERIM: Readonly<Record<string, string>> = {
  'playing.transport.previous': 'Previous',
  'playing.transport.next': 'Next',
  'playing.transport.play': 'Play',
  'playing.transport.pause': 'Pause',
  'playing.foreign.body': 'Something else is playing in Spotify.',
  'strip.a11y': 'Now playing',
  'strip.hint': 'Opens the player',
};

export const LOCKED = { open: 'OPEN SPOTIFY', get: 'GET SPOTIFY FREE', provider: 'Spotify' } as const;

export type P3Key = (typeof N_KEYS)[number] | keyof typeof INTERIM;

/**
 * The words for a P3 key: the catalog's for an N key. An interim key reads the port first, so the day the port carries
 * it (the test build's draft overlay, then the catalogs) its words win; only a key the port does not know (strict:
 * missing-key; release: reserved) falls back to the interim words.
 */
export function p3Text(copy: Pick<CopyPort, 'text' | 'resolve'>, key: string, args?: Readonly<Record<string, string | number>>): string {
  const interim = Object.prototype.hasOwnProperty.call(INTERIM, key) ? INTERIM[key] : undefined;
  if (interim === undefined) return copy.text(key as never, args);
  try {
    const r = copy.resolve(key as never, args);
    return r.kind === 'text' ? r.text : interim;
  } catch {
    return interim;
  }
}
