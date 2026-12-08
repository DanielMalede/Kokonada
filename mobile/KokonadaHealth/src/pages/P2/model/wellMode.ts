// P2's Well resolution (B2 P2 charter §4 "Well resolution", §3 "Heart entry" and "Live"; spec §2 "Well modes").
// Pure and total. One availability rule (R2, RA-109; r3, E-P2-1): a commit accepts {ready, disconnected}
// (`connecting` is the transient form of disconnected); the heart entry, Live and the Live sentence need ready.
// "Grant" is HealthStatePort's current grant; it fails closed on unknown, and an owed withdrawal bars all three.

import type { HealthStateView } from '../../../app/ports/healthState.ts';
import type { PlaybackAvailability } from '../../../app/ports/playback.ts';

export type WellMode = 'none' | 'commit' | 'heart' | 'liveSentence' | 'providerNotice';

export interface WellInput {
  readonly taps: number;
  readonly availability: PlaybackAvailability;
  /** The stored Live preference (SessionPort.live()). */
  readonly live: boolean;
  readonly health: HealthStateView;
}

/** A commit can start a session under these: the reconnect is non-interactive and authorizes nothing (invariant 5). */
export function commitAccepts(availability: PlaybackAvailability): boolean {
  return availability === 'ready' || availability === 'disconnected' || availability === 'connecting';
}

/** grantCurrent ∧ ¬owedWithdrawal ∧ lane open (armed) ∧ availability ready: the Live gate (Toggle, sentence). */
export function liveAvailable(health: HealthStateView, availability: PlaybackAvailability): boolean {
  return health.grant === 'current' && !health.owedWithdrawal && health.verdict === 'open' && availability === 'ready';
}

/** The Live gate plus a reading on the phone: the heart entry (taps 0 and Live off are the caller's). */
export function heartAvailable(health: HealthStateView, availability: PlaybackAvailability): boolean {
  return liveAvailable(health, availability) && health.reading === 'present';
}

export function resolveWellMode({ taps, availability, live, health }: WellInput): WellMode {
  // 1. RA-57: these availabilities bar commit, heart and Live in every rule.
  if (!commitAccepts(availability)) return taps > 0 ? 'providerNotice' : 'none';
  // 2. Live on and allowed.
  if (live && liveAvailable(health, availability)) return 'liveSentence';
  // 3. A point placed.
  if (taps > 0) return 'commit';
  // 4. The heart entry.
  if (!live && heartAvailable(health, availability)) return 'heart';
  // 5. A designed absence: there is no disabled mode.
  return 'none';
}
