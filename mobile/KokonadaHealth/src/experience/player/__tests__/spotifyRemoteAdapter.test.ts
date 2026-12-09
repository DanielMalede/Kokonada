// Verify the adapter maps @kokonada/spotify-remote onto SpotifyRemoteLike, ignoring
// the token arg (App Remote has no token), and maps player state shape.
//
// Note: the mock is built entirely inline inside the jest.mock() factory (rather
// than assigned from an outer `const mod = {...}` as in the task brief's snippet)
// because babel-jest-hoist moves jest.mock() calls above ALL other top-level
// statements — including a preceding `const` — so a factory that just returns an
// outer variable would capture it before it's initialized. Instead the real mock
// object is obtained afterwards by importing the (now-mocked) module directly,
// which is the standard, hoisting-safe Jest pattern.
jest.mock('@kokonada/spotify-remote', () => ({
  SpotifyRemote: {
    configure: jest.fn(),
    isSpotifyInstalled: jest.fn().mockResolvedValue(true),
    authorize: jest.fn().mockResolvedValue('token'),
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    isConnected: jest.fn().mockResolvedValue(true),
    playUri: jest.fn().mockResolvedValue(undefined),
    pause: jest.fn().mockResolvedValue(undefined),
    resume: jest.fn().mockResolvedValue(undefined),
    skipNext: jest.fn().mockResolvedValue(undefined),
    skipPrevious: jest.fn().mockResolvedValue(undefined),
    skipToIndex: jest.fn().mockResolvedValue(undefined),
    setShuffle: jest.fn().mockResolvedValue(undefined),
    setRepeat: jest.fn().mockResolvedValue(undefined),
    getPlayerState: jest.fn().mockResolvedValue({ isPaused: true, trackUri: 'spotify:track:x' }),
    getTrackImage: jest.fn().mockResolvedValue('file:///cover.jpg'),
    onRemoteDisconnected: jest.fn(() => () => {}),
    onPlayerStateChanged: jest.fn(() => () => {}),
  },
}));

import { SpotifyRemote } from '@kokonada/spotify-remote';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../spotifyRemoteAdapter';
import { NEEDS_SIGN_IN } from '../spotifyController';

// jest.mocked() gives back the same runtime object with each method's static type
// widened to include the jest.Mock matchers (e.g. mockResolvedValueOnce) used below.
const mockMod = jest.mocked(SpotifyRemote);

beforeEach(() => { jest.clearAllMocks(); }); // clears calls only — factory implementations survive

test('AUTHORIZE-ONCE: a silent connect succeeds with NO authorize Activity (the foreground-steal fix)', async () => {
  await spotifyRemoteAdapter.connect('IGNORED_TOKEN');
  expect(mockMod.authorize).not.toHaveBeenCalled(); // no login Activity — Spotify stays backgrounded
  expect(mockMod.connect).toHaveBeenCalledTimes(1);
  expect(mockMod.connect).toHaveBeenCalledWith(); // no args passed through
});

test('AUTHORIZE-ONCE: only a NOT_LOGGED_IN failure runs the one-time authorize, then reconnects', async () => {
  mockMod.connect
    .mockRejectedValueOnce(Object.assign(new Error('no grant'), { code: 'NOT_LOGGED_IN' }))
    .mockResolvedValueOnce(undefined);
  await spotifyRemoteAdapter.connect('IGNORED_TOKEN');
  expect(mockMod.authorize).toHaveBeenCalledTimes(1);
  expect(mockMod.connect).toHaveBeenCalledTimes(2); // silent attempt + post-grant attempt
});

test('AUTHORIZE-ONCE: a UserNotAuthorized failure ("Explicit user authorization is required") also runs authorize', async () => {
  // The Spotify App Remote SDK raises UserNotAuthorizedException when the app is logged in
  // but THIS app was never granted on-device access. It must drive the same one-time
  // authorize() as NOT_LOGGED_IN — matched by message even if the native code differs.
  mockMod.connect
    .mockRejectedValueOnce(
      Object.assign(new Error('Explicit user authorization is required to use Spotify.'), { code: 'USER_NOT_AUTHORIZED' }),
    )
    .mockResolvedValueOnce(undefined);
  await spotifyRemoteAdapter.connect('IGNORED_TOKEN');
  expect(mockMod.authorize).toHaveBeenCalledTimes(1);
  expect(mockMod.connect).toHaveBeenCalledTimes(2);
});

test('AUTHORIZE-ONCE: any other connect failure propagates without launching authorize', async () => {
  mockMod.connect.mockRejectedValueOnce(Object.assign(new Error('ipc'), { code: 'CONNECTION_FAILED' }));
  await expect(spotifyRemoteAdapter.connect('x')).rejects.toThrow('ipc');
  expect(mockMod.authorize).not.toHaveBeenCalled();
});

// Row #104: a fresh install signed with a NEW debug key has no on-device grant; the SDK raises
// AuthenticationFailedException ("AUTHENTICATION_SERVICE_UNAVAILABLE"). It must drive the one-time
// authorize() exactly like NOT_LOGGED_IN — and never loop. The fake holds a real grant flag:
// connect() rejects until authorize() has created the grant, as the native pair does.
function installGrantFake(failure: { code?: string; message: string }, grantedByAuthorize = true) {
  let granted = false;
  mockMod.authorize.mockImplementation(async () => { if (grantedByAuthorize) granted = true; return 'token'; });
  mockMod.connect.mockImplementation(async () => {
    if (!granted) throw Object.assign(new Error(failure.message), failure.code ? { code: failure.code } : {});
  });
}
describe('AUTH_FAILED (AuthenticationFailedException) drives authorize once', () => {
  afterEach(() => {
    mockMod.connect.mockReset().mockResolvedValue(undefined);
    mockMod.authorize.mockReset().mockResolvedValue('token');
  });

  test('first connect AUTH_FAILED -> authorize once -> second connect resolves', async () => {
    installGrantFake({ code: 'AUTH_FAILED', message: 'AUTHENTICATION_SERVICE_UNAVAILABLE' });
    await expect(spotifyRemoteAdapter.connect('x')).resolves.toBeUndefined();
    expect(mockMod.authorize).toHaveBeenCalledTimes(1);
    expect(mockMod.connect).toHaveBeenCalledTimes(2);
  });

  test('interactive:false -> NEEDS_SIGN_IN and the login Activity is never opened', async () => {
    installGrantFake({ code: 'AUTH_FAILED', message: 'AUTHENTICATION_SERVICE_UNAVAILABLE' });
    await expect(spotifyRemoteAdapter.connect('x', { interactive: false })).rejects.toMatchObject({ code: NEEDS_SIGN_IN });
    expect(mockMod.authorize).not.toHaveBeenCalled();
    expect(mockMod.connect).toHaveBeenCalledTimes(1);
  });

  test('AUTH_FAILED twice -> rejects AUTH_FAILED after exactly one authorize (no loop)', async () => {
    installGrantFake({ code: 'AUTH_FAILED', message: 'AUTHENTICATION_SERVICE_UNAVAILABLE' }, false);
    await expect(spotifyRemoteAdapter.connect('x')).rejects.toMatchObject({ code: 'AUTH_FAILED' });
    expect(mockMod.authorize).toHaveBeenCalledTimes(1);
    expect(mockMod.connect).toHaveBeenCalledTimes(2);
  });

  test('a stale native build (message only, code CONNECTION_FAILED) also triggers authorize', async () => {
    installGrantFake({ code: 'CONNECTION_FAILED', message: 'AUTHENTICATION_SERVICE_UNAVAILABLE' });
    await expect(spotifyRemoteAdapter.connect('x')).resolves.toBeUndefined();
    expect(mockMod.authorize).toHaveBeenCalledTimes(1);
    expect(mockMod.connect).toHaveBeenCalledTimes(2);
  });

  test('stale native build whose second connect still fails surfaces AUTH_FAILED, not the raw code', async () => {
    installGrantFake({ code: 'CONNECTION_FAILED', message: 'AUTHENTICATION_SERVICE_UNAVAILABLE' }, false);
    await expect(spotifyRemoteAdapter.connect('x')).rejects.toMatchObject({ code: 'AUTH_FAILED' });
    expect(mockMod.authorize).toHaveBeenCalledTimes(1);
  });
});

// Device evidence (owner's phone, 3941e95): connect -> UserNotAuthorized -> authorize() -> the Auth SDK
// rejects AUTH_ERROR "AUTHENTICATION_SERVICE_UNAVAILABLE" in ~0.6 s (this app/signing key is not
// registered on Spotify's side), and every play reopened the login Activity. The adapter latches a
// terminal SPOTIFY_APP_NOT_REGISTERED for the process: one authorize per app run, later connects fail
// fast with no native call, and only an explicit interactive reconnect clears it.
describe('SPOTIFY_APP_NOT_REGISTERED latch (authorize rejected by the Auth SDK)', () => {
  const notAuthorized = () => Object.assign(new Error('Explicit user authorization is required to use Spotify.'), { code: 'NOT_LOGGED_IN' });
  const authRejected = () => Object.assign(new Error('AUTHENTICATION_SERVICE_UNAVAILABLE'), { code: 'AUTH_ERROR' });

  // A fresh adapter + fresh native fake per case (the latch is module state). The fake is stateful: connect
  // rejects NOT_LOGGED_IN until a grant exists; authorize rejects unless `registered`.
  function freshAdapter(initially: { registered: boolean }) {
    jest.resetModules();
    const { SpotifyRemote: native } = require('@kokonada/spotify-remote');
    const state = { ...initially, granted: false };
    native.connect.mockImplementation(async () => { if (!state.granted) throw notAuthorized(); });
    native.authorize.mockImplementation(async () => {
      if (!state.registered) throw authRejected();
      state.granted = true;
      return 'token';
    });
    const { spotifyRemoteAdapter: adapter } = require('../spotifyRemoteAdapter');
    return { adapter, native, state };
  }
  afterEach(() => { jest.resetModules(); });

  test('authorize rejected -> SPOTIFY_APP_NOT_REGISTERED, exactly one authorize, no second connect', async () => {
    const { adapter, native } = freshAdapter({ registered: false });
    await expect(adapter.connect('x')).rejects.toMatchObject({ code: 'SPOTIFY_APP_NOT_REGISTERED' });
    expect(native.authorize).toHaveBeenCalledTimes(1);
    expect(native.connect).toHaveBeenCalledTimes(1);
  });

  test('later connects in the same run fail fast: no authorize, no native connect', async () => {
    const { adapter, native } = freshAdapter({ registered: false });
    await expect(adapter.connect('x')).rejects.toMatchObject({ code: 'SPOTIFY_APP_NOT_REGISTERED' });
    native.connect.mockClear(); native.authorize.mockClear();
    for (const opts of [undefined, { interactive: false }]) {
      await expect(adapter.connect('x', opts)).rejects.toMatchObject({ code: 'SPOTIFY_APP_NOT_REGISTERED' });
    }
    expect(native.authorize).not.toHaveBeenCalled();
    expect(native.connect).not.toHaveBeenCalled();
  });

  test('an explicit interactive reconnect clears the latch and may succeed once registered', async () => {
    const { adapter, native, state } = freshAdapter({ registered: false });
    await expect(adapter.connect('x')).rejects.toMatchObject({ code: 'SPOTIFY_APP_NOT_REGISTERED' });
    state.registered = true; // the owner fixed the dashboard registration
    await expect(adapter.connect('x', { interactive: true })).resolves.toBeUndefined();
    expect(native.authorize).toHaveBeenCalledTimes(2);
    // latch is cleared: a silent connect now succeeds against the grant
    await expect(adapter.connect('x', { interactive: false })).resolves.toBeUndefined();
  });

  test('an explicit interactive reconnect that is rejected again re-latches', async () => {
    const { adapter, native } = freshAdapter({ registered: false });
    await expect(adapter.connect('x')).rejects.toMatchObject({ code: 'SPOTIFY_APP_NOT_REGISTERED' });
    await expect(adapter.connect('x', { interactive: true })).rejects.toMatchObject({ code: 'SPOTIFY_APP_NOT_REGISTERED' });
    expect(native.authorize).toHaveBeenCalledTimes(2);
    native.authorize.mockClear();
    await expect(adapter.connect('x')).rejects.toMatchObject({ code: 'SPOTIFY_APP_NOT_REGISTERED' });
    expect(native.authorize).not.toHaveBeenCalled();
  });

  test('other authorize failures (cancelled) do not latch: the next play may ask again', async () => {
    const { adapter, native } = freshAdapter({ registered: true });
    native.authorize.mockRejectedValueOnce(Object.assign(new Error('authorization cancelled'), { code: 'AUTH_CANCELLED' }));
    await expect(adapter.connect('x')).rejects.toMatchObject({ code: 'AUTH_CANCELLED' });
    await expect(adapter.connect('x')).resolves.toBeUndefined();
  });
});

test('playContext plays the context uri, jumps to the row (when > 0), and pins shuffle/repeat off', async () => {
  await spotifyRemoteAdapter.playContext!('spotify:playlist:pl1', 3);
  expect(mockMod.playUri).toHaveBeenCalledWith('spotify:playlist:pl1');
  expect(mockMod.skipToIndex).toHaveBeenCalledWith('spotify:playlist:pl1', 3);
  expect(mockMod.setShuffle).toHaveBeenCalledWith(false);
  expect(mockMod.setRepeat).toHaveBeenCalledWith(0);

  jest.clearAllMocks();
  await spotifyRemoteAdapter.playContext!('spotify:playlist:pl1', 0);
  expect(mockMod.skipToIndex).not.toHaveBeenCalled(); // row 0 needs no jump
});

test('getPlayerState maps trackUri onto track.uri', async () => {
  const s = await spotifyRemoteAdapter.getPlayerState!();
  expect(s).toEqual({ isPaused: true, track: { uri: 'spotify:track:x' } });
});

test('getTrackImage delegates to the native module (App Remote imagesApi → file:// path)', async () => {
  await expect(spotifyRemoteAdapter.getTrackImage!('spotify:image:abc')).resolves.toBe('file:///cover.jpg');
  expect((mockMod as any).getTrackImage).toHaveBeenCalledWith('spotify:image:abc');
});

test('getSpotifyReadiness returns "ready" when installed, null when not', async () => {
  mockMod.isSpotifyInstalled.mockResolvedValueOnce(true);
  await expect(getSpotifyReadiness()).resolves.toBe('ready');
  mockMod.isSpotifyInstalled.mockResolvedValueOnce(false);
  await expect(getSpotifyReadiness()).resolves.toBeNull();
});

test('addListener wires remoteDisconnected through onRemoteDisconnected', () => {
  const cb = jest.fn();
  spotifyRemoteAdapter.addListener('remoteDisconnected', cb);
  expect(mockMod.onRemoteDisconnected).toHaveBeenCalledWith(cb);
});

test('addListener wires playerStateChanged through onPlayerStateChanged (D-1)', () => {
  const cb = jest.fn();
  spotifyRemoteAdapter.addListener('playerStateChanged', cb);
  expect((mockMod as any).onPlayerStateChanged).toHaveBeenCalledWith(cb);
});

// The top-level SpotifyRemote.configure(...) is an import-time side effect: on Android
// the native method's @NonNull redirectUri throws (red-box at LAUNCH) if the config is
// incomplete. These tests pin the "degrade, don't crash" guard. Because configure fires
// at module load, each case resetModules + doMock's the config, then re-require()s the
// adapter so the guard runs against that case's config. The config path is relative to
// THIS test file (src/experience/player/__tests__), hence ../../../health/config.
describe('configure guard (native @NonNull redirectUri launch-crash fix)', () => {
  afterEach(() => {
    jest.restoreAllMocks();               // restore the console.warn spy
    jest.dontMock('../../../health/config');
    jest.resetModules();
  });

  test('skips configure and warns (never throws) when SPOTIFY_REDIRECT_URI is missing', () => {
    jest.resetModules();
    jest.doMock('../../../health/config', () => ({
      SPOTIFY_CLIENT_ID: 'client-abc',
      SPOTIFY_REDIRECT_URI: undefined, // clean-checkout template omits this
    }));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { SpotifyRemote: FreshRemote } = require('@kokonada/spotify-remote');
    expect(() => require('../spotifyRemoteAdapter')).not.toThrow();
    expect(FreshRemote.configure).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  test('treats an empty-string redirect uri as missing (truthy guard catches "")', () => {
    jest.resetModules();
    jest.doMock('../../../health/config', () => ({
      SPOTIFY_CLIENT_ID: 'client-abc',
      SPOTIFY_REDIRECT_URI: '',
    }));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { SpotifyRemote: FreshRemote } = require('@kokonada/spotify-remote');
    require('../spotifyRemoteAdapter');
    expect(FreshRemote.configure).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  test('skips configure and warns when SPOTIFY_CLIENT_ID is missing', () => {
    jest.resetModules();
    jest.doMock('../../../health/config', () => ({
      SPOTIFY_CLIENT_ID: undefined,
      SPOTIFY_REDIRECT_URI: 'kokonadahealth://spotify-callback',
    }));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { SpotifyRemote: FreshRemote } = require('@kokonada/spotify-remote');
    require('../spotifyRemoteAdapter');
    expect(FreshRemote.configure).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  test('calls configure exactly once with (clientId, redirectUri) when both are present', () => {
    jest.resetModules();
    jest.doMock('../../../health/config', () => ({
      SPOTIFY_CLIENT_ID: 'client-abc',
      SPOTIFY_REDIRECT_URI: 'kokonadahealth://spotify-callback',
    }));
    const { SpotifyRemote: FreshRemote } = require('@kokonada/spotify-remote');
    require('../spotifyRemoteAdapter');
    expect(FreshRemote.configure).toHaveBeenCalledTimes(1);
    expect(FreshRemote.configure).toHaveBeenCalledWith('client-abc', 'kokonadahealth://spotify-callback');
  });
});
