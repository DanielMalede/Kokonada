// The production device layer, over fakes that keep state (a server that knows whether Spotify is linked, a link
// bus that delivers the way back, a key-value store). What the JS build cannot do yet — Health Connect with only
// heart rate and resting heart rate (DEC-212) and the Bluetooth strap, both waiting for the native layer — answers
// "unsupported" honestly rather than pretending.
import { createDeviceServices, type DeviceDeps } from '../deviceServices';
import { defaultPrefs } from '../../state/v3/deviceServices';

type Res<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };

function env(over: Partial<DeviceDeps> = {}) {
  const server = { spotifyConnected: false, tokenFails: false, disconnectFails: false, statusFails: false, calls: [] as string[] };
  const urls: Array<(u: string) => void> = [];
  const kv = new Map<string, string>();
  const opened: string[] = [];
  const state = { openFails: new Set<string>(), notifOn: false, notifAnswer: true, settings: 0, locationOk: false, strapName: null as string | null, strapSupported: false };
  let t = 1_700_000_000_000;
  const deps: DeviceDeps = {
    rest: {
      get: async <T,>(p: string): Promise<Res<T>> => {
        server.calls.push(`GET ${p}`);
        if (server.statusFails) return { ok: false, error: 'down' };
        return { ok: true, data: { spotifyConnected: server.spotifyConnected } as unknown as T };
      },
      post: async <T,>(p: string): Promise<Res<T>> => {
        server.calls.push(`POST ${p}`);
        return server.tokenFails ? { ok: false, error: 'no' } : { ok: true, data: { connectToken: 'tok-1' } as unknown as T };
      },
      delete: async <T,>(p: string): Promise<Res<T>> => {
        server.calls.push(`DELETE ${p}`);
        if (server.disconnectFails) return { ok: false, error: 'down' };
        server.spotifyConnected = false;
        return { ok: true, data: { message: 'ok' } as unknown as T };
      },
    },
    backendUrl: 'https://api.example.test',
    links: {
      open: async (u) => { if (state.openFails.has(u.split('?')[0])) throw new Error('no handler'); opened.push(u); },
      onUrl: (cb) => { urls.push(cb); return () => { const i = urls.indexOf(cb); if (i >= 0) urls.splice(i, 1); }; },
    },
    kv: { get: (k) => kv.get(k), set: (k, v) => { kv.set(k, v); }, remove: (k) => { kv.delete(k); } },
    strap: {
      supported: () => state.strapSupported,
      associate: async () => (state.strapName ? { name: state.strapName } : { cancelled: true as const }),
      current: async () => (state.strapName ? { name: state.strapName } : null),
      forget: async () => { state.strapName = null; },
    },
    notifications: { check: async () => state.notifOn, request: async () => { state.notifOn = state.notifAnswer; return state.notifOn; }, openSettings: async () => { state.settings += 1; } },
    location: { has: async () => state.locationOk, request: async () => { state.locationOk = true; return true; } },
    androidApi: () => 34,
    now: () => t,
    connectTimeoutMs: 30_000,
    ...over,
  };
  const d = createDeviceServices(deps);
  const deliver = (u: string) => urls.slice().forEach((cb) => cb(u));
  return { d, server, state, opened, kv, deliver, advance: (ms: number) => { t += ms; }, listeners: () => urls.length };
}

const tick = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

describe('device services — Spotify', () => {
  it('status follows the server', async () => {
    const e = env();
    expect(await e.d.spotify.status()).toEqual({ status: 'not_connected', recentlyDisconnected: false });
    e.server.spotifyConnected = true;
    expect(await e.d.spotify.status()).toEqual({ status: 'connected', recentlyDisconnected: false });
  });

  it('a status the server cannot answer is an error, not a made-up "not connected"', async () => {
    const e = env();
    e.server.statusFails = true;
    await expect(e.d.spotify.status()).rejects.toBeDefined();
  });

  it('connect: a single-use token, the browser opened on the connect route, and the way back confirmed with the server', async () => {
    const e = env();
    const p = e.d.spotify.connect();
    await tick();
    expect(e.server.calls).toContain('POST /api/integrations/connect-token');
    expect(e.opened).toEqual(['https://api.example.test/api/integrations/spotify/connect?ct=tok-1&returnTo=app']);
    e.server.spotifyConnected = true;
    e.deliver('kokonada://integrations?music=spotify');
    expect(await p).toBe('connected');
    expect(e.listeners()).toBe(0);
  });

  it('a way back that the server does not confirm is an error, never "connected"', async () => {
    const e = env();
    const p = e.d.spotify.connect();
    await tick();
    e.deliver('kokonada://integrations?music=spotify');
    expect(await p).toBe('error');
  });

  it('pressing Cancel on Spotify is "denied"; a failed return is an error', async () => {
    const e = env();
    let p = e.d.spotify.connect();
    await tick();
    e.deliver('kokonada://integrations?error=spotify_access_denied');
    expect(await p).toBe('denied');
    p = e.d.spotify.connect();
    await tick();
    e.deliver('kokonada://integrations?error=spotify_failed');
    expect(await p).toBe('error');
  });

  it('a link that is not ours changes nothing', async () => {
    const e = env();
    const p = e.d.spotify.connect();
    await tick();
    e.deliver('kokonada://somewhere?else=1');
    e.server.spotifyConnected = true;
    e.deliver('kokonada://integrations?music=spotify');
    expect(await p).toBe('connected');
  });

  it('no answer within 30 seconds', async () => {
    jest.useFakeTimers();
    try {
      const e = env();
      const p = e.d.spotify.connect();
      await tick();
      jest.advanceTimersByTime(30_000);
      expect(await p).toBe('no_answer');
      expect(e.listeners()).toBe(0);
    } finally { jest.useRealTimers(); }
  });

  it('RA-18: a slow approval is not cut at 30 s by default; coming back to the app re-reads the link from the server', async () => {
    jest.useFakeTimers();
    try {
      const actives: Array<() => void> = [];
      const e = env({ connectTimeoutMs: undefined, onActive: (cb) => { actives.push(cb); return () => { actives.splice(actives.indexOf(cb), 1); }; } });
      let answer: string | null = null;
      void e.d.spotify.connect().then((r) => { answer = r; });
      await tick();
      jest.advanceTimersByTime(60_000);
      await tick();
      expect(answer).toBeNull();
      e.server.spotifyConnected = true; // the approval finished, but the way back never reached the app
      actives.slice().forEach((cb) => cb());
      await tick();
      expect(answer).toBe('connected');
      expect(actives).toHaveLength(0);
    } finally { jest.useRealTimers(); }
  });

  it('no token, or no browser to open: an error', async () => {
    const e = env();
    e.server.tokenFails = true;
    expect(await e.d.spotify.connect()).toBe('error');
    const e2 = env();
    e2.state.openFails.add('https://api.example.test/api/integrations/spotify/connect');
    expect(await e2.d.spotify.connect()).toBe('error');
    expect(e2.listeners()).toBe(0);
  });

  it('cancel leaves the wait, and a late return is dropped', async () => {
    const e = env();
    const p = e.d.spotify.connect();
    await tick();
    e.d.spotify.cancel();
    expect(await p).toBe('no_answer');
    expect(e.listeners()).toBe(0);
  });

  it('disconnect asks the server, remembers the day, and a connect within 5 days is flagged', async () => {
    const e = env();
    e.server.spotifyConnected = true;
    expect(await e.d.spotify.disconnect()).toBe('done');
    expect(e.server.calls).toContain('DELETE /api/integrations/spotify/disconnect');
    expect((await e.d.spotify.status()).recentlyDisconnected).toBe(true);
    e.advance(5 * 24 * 3_600_000 + 1);
    expect((await e.d.spotify.status()).recentlyDisconnected).toBe(false);
  });

  it('a disconnect the server refused is "failed" and nothing is remembered', async () => {
    const e = env();
    e.server.spotifyConnected = true;
    e.server.disconnectFails = true;
    expect(await e.d.spotify.disconnect()).toBe('failed');
    expect((await e.d.spotify.status()).recentlyDisconnected).toBe(false);
  });

  it('open: the item in the app, its web page when the app cannot open it; with no item, Spotify\'s Play listing (RA-8, never the bare scheme)', async () => {
    const e = env();
    await e.d.spotify.open('spotify:track:abc');
    await e.d.spotify.open();
    expect(e.opened).toEqual(['spotify:track:abc', 'https://play.google.com/store/apps/details?id=com.spotify.music']);
    const e2 = env();
    e2.state.openFails.add('spotify:track:abc');
    await e2.d.spotify.open('spotify:track:abc');
    expect(e2.opened).toEqual(['https://open.spotify.com/track/abc']);
  });

  it('SEC-378-4: open() takes only a Spotify track, album or playlist URI; anything else opens nothing', async () => {
    const e = env();
    for (const bad of [
      'https://evil.example/phish', 'intent://scan/#Intent;scheme=zxing;package=com.evil;end', 'spotify:user:abc',
      'spotify:track:abc?x=1', 'spotify:track:', 'javascript:alert(1)', 'market://details?id=com.evil', 'SPOTIFY:TRACK:abc',
    ]) await e.d.spotify.open(bad);
    expect(e.opened).toEqual([]);
    await e.d.spotify.open('spotify:album:A1b2');
    await e.d.spotify.open('spotify:playlist:37i9dQZF1DX');
    expect(e.opened).toEqual(['spotify:album:A1b2', 'spotify:playlist:37i9dQZF1DX']);
  });
});

describe('device services — what the JS build cannot do yet', () => {
  it('Health Connect is unsupported and never claims a grant; the strap is unsupported until the native layer', async () => {
    const e = env();
    expect(await e.d.healthConnect.availability()).toBe('unsupported');
    expect(await e.d.healthConnect.granted()).toBe('none');
    expect(await e.d.healthConnect.request()).toBe('none');
    expect(await e.d.healthConnect.openSettings()).toBe(false);
    expect(await e.d.healthConnect.disconnect()).toBe(false);
    expect(await e.d.strap.associate()).toBe('unsupported');
    expect(await e.d.strap.current()).toBeNull();
  });

  it('with the native strap: its name, and "cancelled" when the person closes the picker', async () => {
    const e = env();
    e.state.strapSupported = true;
    expect(await e.d.strap.associate()).toBe('cancelled');
    e.state.strapName = 'HRM-Pro';
    expect(await e.d.strap.associate()).toEqual({ name: 'HRM-Pro' });
    await e.d.strap.forget();
    expect(await e.d.strap.current()).toBeNull();
  });

  it('the strap search needs location only on Android 8 to 11, and only until it was given', async () => {
    const e = env({ androidApi: () => 29 });
    expect(await e.d.strap.needsLocation()).toBe(true);
    await e.d.strap.requestLocation();
    expect(await e.d.strap.needsLocation()).toBe(false);
    expect(await env({ androidApi: () => 34 }).d.strap.needsLocation()).toBe(false);
  });
});

describe('device services — notifications and settings', () => {
  it('the system prompt is Android\'s own; the answer is kept; settings open the phone settings', async () => {
    const e = env();
    expect(e.d.systemDialogs).toBe('native');
    expect(await e.d.notifications.state()).toEqual({ enabled: false, channelBlocked: false });
    expect(await e.d.notifications.request('allow')).toBe(true);
    expect((await e.d.notifications.state()).enabled).toBe(true);
    await e.d.notifications.openSettings();
    expect(e.state.settings).toBe(1);
    const denied = env();
    denied.state.notifAnswer = false;
    expect(await denied.d.notifications.request()).toBe(false);
  });

  it('prefs: defaults first, then what was saved; a damaged value falls back to the defaults', async () => {
    const e = env();
    expect(await e.d.prefs.load()).toEqual(defaultPrefs());
    await e.d.prefs.save({ ...defaultPrefs(), reminder: true, reminderTime: 'morning' });
    expect(await e.d.prefs.load()).toMatchObject({ reminder: true, reminderTime: 'morning', keepOrder: true });
    e.kv.set('pebble.prefs.v1', '{broken');
    expect(await e.d.prefs.load()).toEqual(defaultPrefs());
    e.kv.set('pebble.prefs.v1', JSON.stringify({ reminder: 'yes', reminderTime: 'noon', bgOffers: true }));
    expect(await e.d.prefs.load()).toEqual({ ...defaultPrefs(), bgOffers: true });
  });

  it('SEC-378-5: clearLocal() forgets the settings and the Spotify disconnect time (a sign-out or a deletion)', async () => {
    const e = env();
    await e.d.prefs.save({ ...defaultPrefs(), reminder: true, bgOffers: true });
    e.server.spotifyConnected = true;
    await e.d.spotify.disconnect();
    expect((await e.d.spotify.status()).recentlyDisconnected).toBe(true);
    await e.d.clearLocal();
    expect([...e.kv.keys()]).toEqual([]);
    expect(await e.d.prefs.load()).toEqual(defaultPrefs());
    expect((await e.d.spotify.status()).recentlyDisconnected).toBe(false);
  });
});
