// shadow.p3Availability (B2 P3 charter §3 C-P3-1, RA-72; QA-122): with Spotify absent the native connect never
// runs, so no SPOTIFY_NOT_INSTALLED reaches JS. "notInstalled" comes from the install probe through the
// controller's reason channel. The real controller and remote adapter over the stateful native fake.
// The resilience brief's proposed test (G1 B2 P3, round 1, §5), plus the reason's transitions.
export {};

import { installSpotifyFake, type SpotifyFake } from '../../../testing/spotify';
import { SpotifyPlayerController, type PlayerUnavailableReason } from '../spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../spotifyRemoteAdapter';

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: false }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

describe('shadow · RA-72 · "not installed" comes from the install probe, not a native error', () => {
  it('fact: with Spotify absent, connect() never reaches the native connect or authorize', async () => {
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });
    await expect(p.connect()).resolves.toBe(false);
    expect(fake.calls('isSpotifyInstalled')).toBeGreaterThan(0);
    expect(fake.calls('connect')).toBe(0);
    expect(fake.calls('authorize')).toBe(0);
  });

  it('the controller reports why: notInstalled, distinct from a disconnect', async () => {
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });
    expect(p.availabilityReason()).toBeNull(); // nothing probed yet
    await p.connect();
    expect(p.getState()).toBe('disconnected');
    expect(p.availabilityReason()).toBe('notInstalled');
  });

  it('every change of reason reaches onReason once; installing Spotify clears it on the next connect', async () => {
    const seen: Array<PlayerUnavailableReason | null> = [];
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness, onReason: (r) => seen.push(r) });
    await p.connect();
    await p.connect(); // the same reason again: no second notification
    fake.set({ installed: true, account: 'authorized' });
    await expect(p.connect()).resolves.toBe(true);
    expect(seen).toEqual(['notInstalled', null]);
    expect(p.availabilityReason()).toBeNull();
  });

  it('a plain connection failure is a disconnect, never notInstalled or needsSignIn', async () => {
    fake.set({ installed: true, account: 'authorized', connect: 'fail' });
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });
    await expect(p.connect()).resolves.toBe(false);
    expect(p.availabilityReason()).toBeNull();
    expect(p.getState()).toBe('disconnected');
  });
});
