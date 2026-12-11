// shadow.p3PremiumOnly (CMP-033; Spotify Developer Policy IV.1, the owner's ruling of 2026-12-11): streaming
// through the Spotify Platform is for Premium subscribers only. Since February 2026 the Web API's /me no longer
// says which product a user has, so the check is App Remote's own: UserApi capabilities, `canPlayOnDemand`.
// A connected remote that cannot play on demand is closed again at once, the controller reports `needsPremium`,
// nothing is played, and no implicit reconnect reopens it. The real controller and remote adapter over the
// stateful native fake.
export {};

import { installSpotifyFake, type SpotifyFake } from '../../../testing/spotify';
import { SpotifyPlayerController, type PlayerUnavailableReason } from '../spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../spotifyRemoteAdapter';

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: true, account: 'authorized', premium: false }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

const makeController = (onReason?: (r: PlayerUnavailableReason | null) => void) =>
  new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness, onReason });

describe('shadow · CMP-033 · Spotify playback is for Premium only (Policy IV.1)', () => {
  it('a Free account: connect() reads the capabilities, closes the link and reports needsPremium', async () => {
    const p = makeController();
    await expect(p.connect()).resolves.toBe(false);
    expect(fake.calls('getCapabilities')).toBe(1);
    expect(fake.calls('disconnect')).toBe(1);
    expect(fake.connected()).toBe(false);
    expect(p.getState()).toBe('disconnected');
    expect(p.availabilityReason()).toBe('needsPremium');
  });

  it('a Free account: play() never reaches the native player, and no implicit reconnect is spent on it', async () => {
    const p = makeController();
    await p.connect();
    const result = await p.play('spotify:track:abc');
    expect(result.ok).toBe(false);
    expect(fake.calls('playUri')).toBe(0);
    expect(fake.calls('connect')).toBe(1); // the command did not reopen App Remote
    expect(fake.commands()).toEqual([]);
  });

  it('a Premium account connects as before, with no reason', async () => {
    fake.set({ premium: true });
    const p = makeController();
    await expect(p.connect()).resolves.toBe(true);
    expect(p.availabilityReason()).toBeNull();
    await expect(p.play('spotify:track:abc')).resolves.toEqual({ ok: true });
    expect(fake.calls('playUri')).toBe(1);
  });

  it('after an upgrade to Premium, an explicit connect clears needsPremium (reported once each way)', async () => {
    const seen: Array<PlayerUnavailableReason | null> = [];
    const p = makeController((r) => seen.push(r));
    await p.connect();
    await p.connect(); // still Free: the same reason, no second notification
    fake.set({ premium: true });
    await expect(p.connect()).resolves.toBe(true);
    expect(seen).toEqual(['needsPremium', null]);
  });

  it('a capabilities read that fails does not block playback: Spotify itself enforces the account', async () => {
    fake.set({ premium: true });
    fake.failNext('getCapabilities');
    const p = makeController();
    await expect(p.connect()).resolves.toBe(true);
    expect(p.availabilityReason()).toBeNull();
  });

  it('a remote adapter with no capabilities read (a legacy fake) connects as before', async () => {
    const legacy = { ...spotifyRemoteAdapter, getCapabilities: undefined };
    const p = new SpotifyPlayerController({ remote: legacy, getToken: getSpotifyReadiness });
    await expect(p.connect()).resolves.toBe(true);
    expect(fake.calls('getCapabilities')).toBe(0);
  });
});
