// The availability states P3 draws (P3 spec §3; P2 shares the provider.* words). Pure: availability in, the key and
// the one action out. ready and connecting draw none here (connecting is the transport slot's ProgressText).

import type { PlaybackAvailability } from './types.ts';

export type AvailabilityAction = 'reconnect' | 'signIn' | 'store' | 'integrations';

export interface AvailabilityState {
  /** notice: the item stays, an InlineNotice sits in the transport slot. empty: an EmptyState replaces the page. */
  readonly kind: 'notice' | 'empty';
  readonly bodyKey: string;
  readonly action: AvailabilityAction;
  /** Null when the action's label is a locked English label (GET SPOTIFY FREE). */
  readonly actionKey: string | null;
}

export function availabilityState(availability: PlaybackAvailability, hasItem: boolean): AvailabilityState | null {
  switch (availability) {
    case 'ready':
    case 'connecting':
      return null;
    case 'disconnected':
      // (RA-53) Reconnect is the non-interactive connect.
      return { kind: 'notice', bodyKey: 'playing.disconnected.body', action: 'reconnect', actionKey: 'playing.reconnect' };
    case 'notInstalled':
      // With a set the item stays and its LinkBack is GET SPOTIFY FREE; without one, the item-free listing (RA-101).
      return hasItem ? null : { kind: 'empty', bodyKey: 'playing.notInstalled.body', action: 'store', actionKey: null };
    case 'needsSignIn':
      return { kind: 'empty', bodyKey: 'playing.needsSignIn.body', action: 'signIn', actionKey: 'playing.signIn' };
    case 'noProvider':
      return { kind: 'empty', bodyKey: 'playing.noProvider.body', action: 'integrations', actionKey: 'provider.none.action' };
  }
}
