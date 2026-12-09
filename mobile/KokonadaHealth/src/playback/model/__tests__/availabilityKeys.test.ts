import { availabilityState } from '../availabilityKeys';

// P3 §3: each availability but ready and connecting is a state the page draws, with its key and its one action.

describe('availabilityState', () => {
  it('ready and connecting draw no availability state', () => {
    expect(availabilityState('ready', true)).toBeNull();
    expect(availabilityState('connecting', false)).toBeNull();
  });

  it('disconnected keeps the item and offers a non-interactive Reconnect', () => {
    expect(availabilityState('disconnected', true)).toEqual({ kind: 'notice', bodyKey: 'playing.disconnected.body', action: 'reconnect', actionKey: 'playing.reconnect' });
  });

  it('notInstalled with a set shows the item (the LinkBack becomes GET SPOTIFY FREE); without one, the item-free store EmptyState', () => {
    expect(availabilityState('notInstalled', true)).toBeNull();
    expect(availabilityState('notInstalled', false)).toEqual({ kind: 'empty', bodyKey: 'playing.notInstalled.body', action: 'store', actionKey: null });
  });

  it('needsSignIn offers the only interactive authorize', () => {
    expect(availabilityState('needsSignIn', true)).toEqual({ kind: 'empty', bodyKey: 'playing.needsSignIn.body', action: 'signIn', actionKey: 'playing.signIn' });
  });

  it('noProvider routes to P6.integrations', () => {
    expect(availabilityState('noProvider', false)).toEqual({ kind: 'empty', bodyKey: 'playing.noProvider.body', action: 'integrations', actionKey: 'provider.none.action' });
  });
});
