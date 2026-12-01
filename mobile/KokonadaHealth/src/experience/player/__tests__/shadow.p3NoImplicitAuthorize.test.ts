// shadow.p3NoImplicitAuthorize (B2 P3 charter §3 C-P3-1, RA-53; CMP-035, QA-101): Spotify's login opens
// only from the sign-in action. Every implicit connect (run() -> ensureConnected() -> connect(); the
// link-back's player.connect(); a late or pushed playlist's play) reaches no authorize under the v2 policy.
// The real controller and the real remote adapter over the stateful native fake (installSpotifyFake).
// The resilience brief's proposed test (G1 B2 P3, round 1, §5), with only the V2_POLICY binding adapted.
export {};

import { installSpotifyFake, type SpotifyFake } from '../../../testing/spotify';
import { SpotifyPlayerController } from '../spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../spotifyRemoteAdapter';
import { PlaybackOrchestrator } from '../../playback/playbackOrchestrator';
import { PlaybackQueue, type QueueTrack } from '../../playback/playbackQueue';

const V2_POLICY = { allowInteractiveAuth: () => false };
const T = (id: string): QueueTrack => ({ id, uri: `spotify:track:${id}`, title: id, artist: 'x', receipt: null, recordingKey: null });
const v2Player = () => new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness, ...V2_POLICY });
const v1Player = () => new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: true, account: 'not_authorized' }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

describe("shadow · RA-53 · nothing but the sign-in action opens Spotify's login", () => {
  it.each<[string, (p: SpotifyPlayerController) => Promise<unknown>]>([
    ['a play (a late or server-pushed playlist)', (p) => p.play('spotify:track:aaa')],
    ['a resume from the transport', (p) => p.resume()],
    ['a connect with no flag (boot, link-back, Reconnect)', (p) => p.connect()],
  ])('%s: 0 authorize calls and no command reaches Spotify', async (_label, act) => {
    const p = v2Player();
    await act(p);
    expect(fake.calls('connect')).toBeGreaterThan(0); // control: the silent native connect did run
    expect(fake.calls('authorize')).toBe(0);
    expect(fake.commands()).toEqual([]);
    expect(p.availabilityReason()).toBe('needsSignIn');
  });

  it('a playlist for an account whose Spotify grant is gone plays nothing and opens nothing', async () => {
    const o = new PlaybackOrchestrator({
      player: v2Player(),
      socket: { requestPlaylist: () => 1, requestHeartPlaylist: () => 1, ensureConnected: () => {} },
      queue: new PlaybackQueue(),
      scheduler: { schedule: () => 1, cancel: () => {} },
    });
    await o.handlePlaylist({ tracks: [T('a'), T('b')] });
    expect(fake.calls('authorize')).toBe(0);
    expect(fake.commands()).toEqual([]);
  });

  it('control: the sign-in action authorizes exactly once and connects', async () => {
    const p = v2Player();
    await expect(p.signIn()).resolves.toBe(true);
    expect(fake.calls('authorize')).toBe(1);
    expect(fake.connected()).toBe(true);
    expect(p.availabilityReason()).toBeNull();
  });

  it('sign-in never joins a silent connect in flight: it waits, then makes its own interactive request', async () => {
    // The silent connect is held at the install probe, so it is in flight when the sign-in is pressed.
    let releaseProbe!: () => void;
    const probe = new Promise<void>((r) => { releaseProbe = r; });
    const p = new SpotifyPlayerController({
      remote: spotifyRemoteAdapter,
      getToken: async () => { await probe; return getSpotifyReadiness(); },
      ...V2_POLICY,
    });
    const silent = p.connect();
    const signIn = p.signIn();
    releaseProbe();
    // Joining would hand the sign-in the silent connect's answer: false, with no login.
    await expect(silent).resolves.toBe(false);
    await expect(signIn).resolves.toBe(true);
    expect(fake.calls('authorize')).toBe(1);
    expect(fake.connected()).toBe(true);
  });

  it('a silent connect while the sign-in is in flight joins the sign-in (one native handshake, one login)', async () => {
    const p = v2Player();
    const signIn = p.signIn();
    const silent = p.connect();
    await expect(signIn).resolves.toBe(true);
    await expect(silent).resolves.toBe(true);
    expect(fake.calls('authorize')).toBe(1);
  });

  it('sign-in after a silent connect that failed for want of a grant: exactly one authorize', async () => {
    const p = v2Player();
    await expect(p.connect()).resolves.toBe(false);
    expect(fake.calls('authorize')).toBe(0);
    await expect(p.signIn()).resolves.toBe(true);
    expect(fake.calls('authorize')).toBe(1);
  });

  it('a cancelled login leaves the reason needsSignIn and never throws', async () => {
    fake.set({ authorize: 'cancel' });
    const p = v2Player();
    await expect(p.signIn()).resolves.toBe(false);
    expect(fake.calls('authorize')).toBe(1);
    expect(p.availabilityReason()).toBe('needsSignIn');
    expect(p.getState()).toBe('disconnected');
  });

  it('v1 is unchanged: with no policy, an implicit connect still authorizes once (the default stays on)', async () => {
    const p = v1Player();
    await expect(p.connect()).resolves.toBe(true);
    expect(fake.calls('authorize')).toBe(1);
  });
});
