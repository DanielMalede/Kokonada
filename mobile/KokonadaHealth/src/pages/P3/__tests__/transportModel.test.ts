import type { NowPlayingView } from '../../../app/ports/playback';
import { playingState } from '../model/transportModel';

// P3 spec §3: the state the page draws, from the port's availability, its view and the install probe.

const view = (over: Partial<NowPlayingView> = {}): NowPlayingView => ({
  provider: 'spotify', title: 'One', artist: 'First', isPlaying: true, restrictions: { next: false, previous: false, toggle: false },
  cover: { uri: 'file:///a.jpg' }, coverFailed: null, position: null, itemWebUrl: 'https://open.spotify.com/track/a', foreign: false,
  trackId: 't1', endOfSet: false, ...over,
});

describe('playingState', () => {
  it('nothing playing: the empty state that routes to P2', () => {
    expect(playingState('ready', null, true)).toEqual({ kind: 'empty', reason: 'nothing', bodyKey: 'playing.empty.title', action: 'session', actionKey: 'playing.empty.action' });
  });

  it('foreign: no transport, no metadata, an action to P2 (QA-104)', () => {
    expect(playingState('ready', view({ foreign: true, title: null }), true)).toMatchObject({ kind: 'empty', reason: 'foreign', action: 'session' });
  });

  it('needsSignIn and noProvider replace the page; notInstalled only without an item', () => {
    expect(playingState('needsSignIn', view(), true)).toMatchObject({ kind: 'empty', reason: 'needsSignIn', action: 'signIn' });
    expect(playingState('noProvider', null, null)).toMatchObject({ kind: 'empty', reason: 'noProvider', action: 'integrations' });
    expect(playingState('notInstalled', null, false)).toMatchObject({ kind: 'empty', reason: 'notInstalled', action: 'store' });
    expect(playingState('notInstalled', view(), false)).toMatchObject({ kind: 'item', linkBack: 'get' });
  });

  it('playing: the transport, OPEN SPOTIFY once probed, the beta tag only on the Spotify view', () => {
    expect(playingState('ready', view(), true)).toEqual({ kind: 'item', slot: 'transport', linkBack: 'open', sourceTag: true, restrictedNote: false, endOfSet: false });
    expect(playingState('ready', view(), null)).toMatchObject({ linkBack: null });
    expect(playingState('ready', view({ provider: 'none' }), true)).toMatchObject({ sourceTag: false });
  });

  it('the transport slot: cover failed wins, then disconnected, then connecting', () => {
    expect(playingState('disconnected', view({ coverFailed: { uri: 'a', reason: 'x' } }), true)).toMatchObject({ slot: 'coverFailed' });
    expect(playingState('disconnected', view(), true)).toMatchObject({ slot: 'disconnected' });
    expect(playingState('connecting', view(), true)).toMatchObject({ slot: 'connecting' });
  });

  it('a restricted control brings the one line (RA-104); end of set is carried', () => {
    expect(playingState('ready', view({ restrictions: { next: true, previous: false, toggle: false }, endOfSet: true }), true)).toMatchObject({ restrictedNote: true, endOfSet: true });
  });
});
