// HX-4 M3, the glue: the REAL playbackServices graph (SpotifyPlayerController → CoverArtResolver →
// nowPlayingStore) driven by a native PlayerState emission. App Remote reports the track URI and its
// image in ONE PlayerState; this pins that the glue hands BOTH to the resolver, so the cover lands in
// the store paired with the track it belongs to. Only the native module is replaced — the global
// stub from jest.setup, plus a stateful image bridge that resolves each image to its own cached file.

import { SpotifyRemote } from '@kokonada/spotify-remote';
import * as Keychain from 'react-native-keychain';

// C5: the socket under the real graph is the shared stateful fake (src/testing/socket.ts), which models
// socket.io-client and the backend's socket auth; nothing else in the graph is replaced for it.
jest.mock('../../../net/socketFactory', () => {
  const { FakeSocketServer } = jest.requireActual('../../../testing/socket');
  const mockServer = new FakeSocketServer({ validTokens: ['access-a'] });
  return { createBackendSocket: mockServer.createSocket, mockServer };
});

const flush = () => new Promise((r) => setImmediate(r));

type Emit = (state: { trackUri: string | null; isPaused: boolean; imageUri?: string | null }) => void;
let emit: Emit;
let nowPlayingStore: typeof import('../nowPlayingStore').nowPlayingStore;

beforeAll(() => {
  (SpotifyRemote as any).getTrackImage = jest.fn(async (imageUri: string) => `file:///cache/${imageUri}.jpg`);
  // Loading the module builds the graph; the controller subscribes to the native PlayerState stream.
  require('../playbackServices');
  nowPlayingStore = require('../nowPlayingStore').nowPlayingStore;
  const calls = (SpotifyRemote.onPlayerStateChanged as jest.Mock).mock.calls;
  expect(calls.length).toBeGreaterThan(0); // the real controller subscribed — not a vacuous harness
  emit = calls[calls.length - 1][0];
});

describe('playbackServices — the live cover is stored paired with its PlayerState track', () => {
  it('a PlayerState (track + image) stores the resolved cover with THAT track URI', async () => {
    emit({ trackUri: 'spotify:track:aaa', isPaused: false, imageUri: 'spotify:image:aaa' });
    await flush();
    const s = nowPlayingStore.getState();
    expect(s.coverUri).toBe('file:///cache/spotify:image:aaa.jpg');
    expect(s.coverTrackUri).toBe('spotify:track:aaa');
  });

  it('the next track (same album image) re-pairs the cover with the new track', async () => {
    emit({ trackUri: 'spotify:track:bbb', isPaused: false, imageUri: 'spotify:image:aaa' });
    await flush();
    expect(nowPlayingStore.getState().coverTrackUri).toBe('spotify:track:bbb');
  });
});

// C5, wiring (docs/design-v2/pages/B1/P1/charter.md:288-292), over the real graph and the real AuthSession.
describe('playbackServices — C5: the socket wiring', () => {
  const services = () => require('../playbackServices') as typeof import('../playbackServices');
  const server = () => require('../../../net/socketFactory').mockServer as import('../../../testing/socket').FakeSocketServer;
  const resets = () => (Keychain.resetGenericPassword as jest.Mock).mock.calls.length;

  afterEach(async () => {
    const { kokoSocket, authSession } = services();
    kokoSocket.disconnect();
    await authSession.clear();
    require('../../../state/warm/ingestNoticeStore').ingestNoticeStore.getState().reset();
  });

  it('onReadingRejected goes to the ingest-notice store: a storm of connection_error is one notice', async () => {
    const { kokoSocket, authSession } = services();
    const { ingestNoticeStore } = require('../../../state/warm/ingestNoticeStore');
    await authSession.setSession({ access: 'access-a', refresh: 'refresh-a' });
    kokoSocket.connect();
    server().flush();
    const changes: boolean[] = [];
    const unsubscribe = ingestNoticeStore.subscribe((st: { visible: boolean }) => changes.push(st.visible));
    for (let i = 0; i < 5; i += 1) server().send('connection_error', { message: 'server text', code: 'stale' });
    server().deliver();
    unsubscribe();
    expect(changes).toEqual([true]);
  });

  it('the cause is passed through to the warm lane', async () => {
    const { kokoSocket, authSession } = services();
    const { warmStore } = require('../../../state/store');
    await authSession.setSession({ access: 'access-a', refresh: 'refresh-a' });
    kokoSocket.connect();
    server().flush();
    expect(warmStore.getState()).toMatchObject({ connection: 'connected', connectionCause: null });
    server().drop();
    expect(warmStore.getState()).toMatchObject({ connection: 'disconnected', connectionCause: 'transport' });
  });

  it('RA-7: a request before the Keychain read lands never wipes the stored session', async () => {
    const { kokoSocket, authSession } = services();
    const before = resets();
    const epoch = authSession.sessionEpoch();
    kokoSocket.ensureOpen(); // no token held yet
    await flush();
    expect(resets()).toBe(before);
    expect(authSession.sessionEpoch()).toBe(epoch); // nothing ended, so a load that lands now still installs
  });

  it('onLoggedOut fires only for an ended session: a socket whose session ended clears nothing more, and never a newer session', async () => {
    const { kokoSocket, authSession } = services();
    await authSession.setSession({ access: 'access-a', refresh: 'refresh-a' });
    kokoSocket.connect();
    server().flush();
    const clear = jest.spyOn(authSession, 'clear');
    await authSession.clear(); // the user signs out; the socket is not told
    const before = resets();
    const epochAfterEnd = authSession.sessionEpoch();
    await kokoSocket.reconnect(); // the refresh finds no session: the socket reports the end of its own
    await flush();
    expect(clear).toHaveBeenCalledTimes(2);
    expect(clear.mock.calls[1][0]).toEqual({ onlyIfEpoch: epochAfterEnd - 1 });
    expect(resets()).toBe(before); // that session was already cleared: no second Keychain reset
    expect(authSession.sessionEpoch()).toBe(epochAfterEnd);
    clear.mockRestore();
  });
});
