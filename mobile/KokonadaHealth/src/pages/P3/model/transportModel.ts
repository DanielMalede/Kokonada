// P3's state model (spec §3): what the page draws, from the port's availability, its view and the install probe.
// Pure. Order: an availability that replaces the page, then nothing playing, then a foreign track, then the item,
// whose transport slot is the cover failure, the disconnected notice, the connecting text or the transport.

import { availabilityState, type AvailabilityAction } from '../../../playback/model/availabilityKeys.ts';
import type { LinkBackKind, NowPlayingView, PlaybackAvailability } from '../../../playback/model/types.ts';

export type EmptyReason = 'nothing' | 'foreign' | 'needsSignIn' | 'noProvider' | 'notInstalled';
export type EmptyActionKind = AvailabilityAction | 'session';

export interface EmptyPlayingState {
  readonly kind: 'empty';
  readonly reason: EmptyReason;
  readonly bodyKey: string;
  readonly action: EmptyActionKind;
  readonly actionKey: string | null;
}

export type TransportSlot = 'transport' | 'connecting' | 'coverFailed' | 'disconnected';

export interface ItemPlayingState {
  readonly kind: 'item';
  readonly slot: TransportSlot;
  /** null until the install probe answered (MB-070). */
  readonly linkBack: LinkBackKind;
  /** SourceTag provider.beta, only on the Spotify adapter's view (RB2-P3-3). */
  readonly sourceTag: boolean;
  /** (RA-104) At least one control is restricted: the one line under the transport. */
  readonly restrictedNote: boolean;
  readonly endOfSet: boolean;
}

export type PlayingState = EmptyPlayingState | ItemPlayingState;

/** The foreign state's words: `playing.foreign.*` is a wildcard family no catalog enumerates yet (UI-361). */
export const FOREIGN_BODY_KEY = 'playing.foreign.body';

export function playingState(availability: PlaybackAvailability, view: NowPlayingView | null, installed: boolean | null): PlayingState {
  const hasItem = view !== null && !view.foreign;
  const a = availabilityState(availability, hasItem);
  if (a !== null && a.kind === 'empty') {
    return { kind: 'empty', reason: availability as EmptyReason, bodyKey: a.bodyKey, action: a.action, actionKey: a.actionKey };
  }
  if (view === null) return { kind: 'empty', reason: 'nothing', bodyKey: 'playing.empty.title', action: 'session', actionKey: 'playing.empty.action' };
  if (view.foreign) return { kind: 'empty', reason: 'foreign', bodyKey: FOREIGN_BODY_KEY, action: 'session', actionKey: 'playing.empty.action' };
  let slot: TransportSlot = 'transport';
  if (view.coverFailed !== null) slot = 'coverFailed';
  else if (availability === 'disconnected') slot = 'disconnected';
  else if (availability === 'connecting') slot = 'connecting';
  const probed = availability === 'notInstalled' ? false : installed;
  const r = view.restrictions;
  return {
    kind: 'item',
    slot,
    linkBack: probed === null ? null : probed ? 'open' : 'get',
    sourceTag: view.provider === 'spotify',
    restrictedNote: r.next || r.previous || r.toggle,
    endOfSet: view.endOfSet === true,
  };
}
