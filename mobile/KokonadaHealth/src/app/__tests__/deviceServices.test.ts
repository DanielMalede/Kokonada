// The production device layer, over fakes that keep state (a server that knows whether Spotify is linked, a link
// bus that delivers the way back, a key-value store). What the JS build cannot do yet — Health Connect with only
// heart rate and resting heart rate (DEC-212) and the Bluetooth strap, both waiting for the native layer — answers
// "unsupported" honestly rather than pretending.
import { createDeviceServices, type DeviceDeps } from '../deviceServices';
import { defaultPrefs } from '../../state/v3/deviceServices';
import { configureHealthReadGate, hcReadKey, healthReadAllowed, subscribeHealthReadGate } from '../../health/healthReadGate';

type Res<T> = { ok: true; data: T } | { ok: false; error: string; code?: string; status?: number };

function env(over: Partial<DeviceDeps> = {}) {
  const server = { superseded: false, spotifyConnected: false, spotifyRevoked: false, spotifyEraseOwed: false, tokenFails: false, disconnectFails: false, noAnswer: false, statusFails: false, calls: [] as string[] };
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
        return { ok: true, data: { spotifyConnected: server.spotifyConnected, spotifyRevoked: server.spotifyRevoked, spotifyEraseOwed: server.spotifyEraseOwed } as unknown as T };
      },
      post: async <T,>(p: string): Promise<Res<T>> => {
        server.calls.push(`POST ${p}`);
        return server.tokenFails ? { ok: false, error: 'no' } : { ok: true, data: { connectToken: 'tok-1' } as unknown as T };
      },
      delete: async <T,>(p: string): Promise<Res<T>> => {
        server.calls.push(`DELETE ${p}`);
        if (server.noAnswer) return { ok: false, error: 'network error' };
        if (server.disconnectFails) return { ok: false, status: 500, error: 'down' };
        if (server.superseded) return { ok: true, data: { message: 'kept', superseded: true } as unknown as T }; // a newer link stays (BE-865)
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
      forget: async () => { state.strapName = null; return true; },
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

  // BE-864 (MB-809): "revoked" is the server's word (spotifyRevoked, H-63), never a guess from "not connected" or from an old token.
  it('revoked: the server says Spotify refused the grant, whether the token is still stored (marked) or already erased, and it wins over connected', async () => {
    const e = env();
    e.server.spotifyConnected = true; // marked: the token is still stored, the erasure is days away
    e.server.spotifyRevoked = true;
    expect(await e.d.spotify.status()).toEqual({ status: 'revoked', recentlyDisconnected: false });
    e.server.spotifyConnected = false; // erased
    expect(await e.d.spotify.status()).toEqual({ status: 'revoked', recentlyDisconnected: false });
    e.server.spotifyConnected = true; // a new link: the server clears it
    e.server.spotifyRevoked = false;
    expect(await e.d.spotify.status()).toEqual({ status: 'connected', recentlyDisconnected: false });
  });

  // MB-809 (spMarked): the server knows a purge is owed before a link; the phone's own 5-day memory is the other half.
  it('recentlyDisconnected is true when the server says an erasure is owed (marked or a failed purge), whatever this phone remembers; only a literal true counts', async () => {
    const e = env();
    e.server.spotifyEraseOwed = true;
    expect(await e.d.spotify.status()).toEqual({ status: 'not_connected', recentlyDisconnected: true });
    e.server.spotifyConnected = true;
    e.server.spotifyRevoked = true; // marked: still stored, revoked, a purge ahead
    expect(await e.d.spotify.status()).toEqual({ status: 'revoked', recentlyDisconnected: true });
    for (const v of [undefined, null, false, 'true', 1]) {
      e.server.spotifyEraseOwed = v as unknown as boolean;
      e.server.spotifyConnected = false;
      e.server.spotifyRevoked = false;
      expect((await e.d.spotify.status()).recentlyDisconnected).toBe(false);
    }
  });

  it('MB-811: revoked never leans on this phone\'s own memory of a disconnect: that one was before the link Spotify refused', async () => {
    const e = env();
    e.server.spotifyConnected = true;
    await e.d.spotify.disconnect();
    e.server.spotifyRevoked = true; // linked again since, and refused; what came from it is erased already
    expect(await e.d.spotify.status()).toEqual({ status: 'revoked', recentlyDisconnected: false });
    e.server.spotifyEraseOwed = true;
    expect(await e.d.spotify.status()).toEqual({ status: 'revoked', recentlyDisconnected: true });
  });

  it('an ordinary expired or unlinked state is not revoked: only spotifyRevoked === true is (a missing or other value is not)', async () => {
    const e = env();
    for (const v of [undefined, null, false, 'true', 1]) {
      e.server.spotifyRevoked = v as unknown as boolean;
      e.server.spotifyConnected = true;
      expect((await e.d.spotify.status()).status).toBe('connected');
      e.server.spotifyConnected = false;
      expect((await e.d.spotify.status()).status).toBe('not_connected');
    }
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

  // MB-809: the server's own closed code opens the "not on the tester list" sheet; no server status call is made for it.
  it('spotify_not_listed on the way back is "not_listed", never "error" or "denied", and the listener is released', async () => {
    const e = env();
    const p = e.d.spotify.connect();
    await tick();
    const before = e.server.calls.length;
    e.deliver('kokonada://integrations?error=spotify_not_listed');
    expect(await p).toBe('not_listed');
    expect(e.listeners()).toBe(0);
    expect(e.server.calls.slice(before)).toEqual([]);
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

  // BE-865, BE-888 (MB-823): a press sent late says how long ago it was, so it cannot take away a link another phone made after it, and a
  // phone clock that is wrong changes nothing.
  it('a disconnect that says how long ago it was pressed sends it as ?agoMs= (whole ms), and one without sends nothing extra', async () => {
    const e = env();
    e.server.spotifyConnected = true;
    expect(await e.d.spotify.disconnect(3_600_000.4)).toBe('done');
    expect(await e.d.spotify.disconnect(0)).toBe('done');
    expect(e.server.calls.filter((c) => c.startsWith('DELETE'))).toEqual(['DELETE /api/integrations/spotify/disconnect?agoMs=3600000', 'DELETE /api/integrations/spotify/disconnect?agoMs=0']);
    const e2 = env();
    await e2.d.spotify.disconnect();
    await e2.d.spotify.disconnect(Number.NaN);
    await e2.d.spotify.disconnect(-1);
    expect(e2.server.calls.filter((c) => c.startsWith('DELETE'))).toEqual(Array(3).fill('DELETE /api/integrations/spotify/disconnect'));
  });

  it('a press more than 30 days old is sent as 30 days: the server refuses more (H-67), and the disconnect would be owed for ever', async () => {
    const e = env();
    await e.d.spotify.disconnect(40 * 24 * 3_600_000);
    expect(e.server.calls).toContain('DELETE /api/integrations/spotify/disconnect?agoMs=2592000000');
  });

  it('a disconnect the server did not carry out because a newer link stands says so (MB-811), and remembers no disconnect: nothing was disconnected', async () => {
    const e = env();
    e.server.spotifyConnected = true;
    e.server.superseded = true;
    expect(await e.d.spotify.disconnect(3_600_000)).toBe('superseded');
    expect(e.kv.get('pebble.spotify.disconnectedAt')).toBeUndefined();
    expect(await e.d.spotify.status()).toEqual({ status: 'connected', recentlyDisconnected: false });
  });

  it('a disconnect nothing answered is "queued": the server half still waits (MB-807)', async () => {
    const e = env();
    e.server.spotifyConnected = true;
    e.server.noAnswer = true;
    expect(await e.d.spotify.disconnect()).toBe('queued');
    expect((await e.d.spotify.status()).status).toBe('connected');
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

  it('MB-479: with no item and Spotify installed, open() never sends the person to the Play listing (nor the bare scheme)', async () => {
    let installed = true;
    const e = env({ spotifyInstalled: async () => installed });
    await e.d.spotify.open();
    expect(e.opened).toEqual([]);
    installed = false;
    await e.d.spotify.open();
    expect(e.opened).toEqual(['https://play.google.com/store/apps/details?id=com.spotify.music']);
    expect(e.opened.some((u) => /^spotify:$|^spotify:\/\//.test(u))).toBe(false);
  });

  it('RA-34: an install check that throws is not "not installed": nothing is opened (never the Play listing on a guess)', async () => {
    const e = env({ spotifyInstalled: async () => { throw new Error('module gone'); } });
    await e.d.spotify.open();
    expect(e.opened).toEqual([]);
  });

  // L2 G1 (UI-1036): the door at the end of a list of Spotify's items opens something: Spotify itself (its address) or the session's playlist.
  it('the door: Spotify installed (or not known) opens a link, Spotify missing the Play listing', async () => {
    const home = 'https://open.spotify.com';
    const on = env({ spotifyInstalled: async () => true });
    await on.d.spotify.open(home);
    expect(on.opened).toEqual([home]);
    const unknown = env();
    await unknown.d.spotify.open(home);
    expect(unknown.opened).toEqual([home]);
    const off = env({ spotifyInstalled: async () => false });
    await off.d.spotify.open(home);
    expect(off.opened).toEqual(['https://play.google.com/store/apps/details?id=com.spotify.music']);
  });
  it('the door with a playlist of the session opens that playlist, installed or not', async () => {
    for (const installed of [true, false]) {
      const e = env({ spotifyInstalled: async () => installed });
      await e.d.spotify.open('spotify:playlist:kokonadaSession');
      expect(e.opened).toEqual(['spotify:playlist:kokonadaSession']);
    }
  });
  it('a throwing install check never sends the door to the Play listing on a guess', async () => {
    const e = env({ spotifyInstalled: async () => { throw new Error('module gone'); } });
    await e.d.spotify.open('https://open.spotify.com');
    expect(e.opened).toEqual(['https://open.spotify.com']);
  });

  it('B1: installed() is App Remote\'s answer, and null when it cannot tell', async () => {
    expect(await env({ spotifyInstalled: async () => true }).d.spotify.installed()).toBe(true);
    expect(await env({ spotifyInstalled: async () => false }).d.spotify.installed()).toBe(false);
    expect(await env({ spotifyInstalled: async () => { throw new Error('x'); } }).d.spotify.installed()).toBeNull();
    expect(await env().d.spotify.installed()).toBeNull();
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

/** Health Connect as the library answers: an SDK status, and the record types granted for reading. */
function hcFake(status: number) {
  const hc = { status, granted: new Set<string>(), answer: [] as string[], asked: [] as string[][], settings: 0, store: 0, revoked: 0, revokeFails: false };
  const deps: NonNullable<DeviceDeps['healthConnect']> = {
    sdkStatus: async () => hc.status,
    granted: async () => [...hc.granted],
    request: async (types) => { hc.asked.push([...types]); hc.answer.filter((t) => types.includes(t)).forEach((t) => hc.granted.add(t)); return [...hc.granted]; },
    openSettings: async () => { hc.settings += 1; },
    openStore: async () => { hc.store += 1; },
    // SEC-378-13: Health Connect's revokeAllPermissions (react-native-health-connect 3.5.3) takes back every grant.
    revokeAll: async () => { if (hc.revokeFails) throw new Error('revoke failed'); hc.revoked += 1; hc.granted.clear(); },
  };
  return { hc, deps };
}

describe('MB-480: Health Connect bound to the phone (heart rate and resting heart rate only, DEC-212)', () => {
  it('availability follows the SDK status: 3 available, 2 needs an update, 1 not installed (below Android 14)', async () => {
    for (const [status, want] of [[3, 'available'], [2, 'needsUpdate'], [1, 'notInstalled']] as const) {
      const { deps } = hcFake(status);
      expect(await env({ healthConnect: deps, androidApi: () => 33 }).d.healthConnect.availability()).toBe(want);
    }
  });

  it('C2: status 1 on Android 14 and later (Health Connect is part of the system) or below Android 9 is unsupported, never "install it"', async () => {
    for (const api of [34, 35, 27]) {
      const { deps } = hcFake(1);
      expect(await env({ healthConnect: deps, androidApi: () => api }).d.healthConnect.availability()).toBe('unsupported');
    }
  });

  it('C2: a status that could not be read, or one the app does not know, is "unknown" (asked again), never "unsupported"', async () => {
    const { deps } = hcFake(3);
    const thrown = { ...deps, sdkStatus: async () => { throw new Error('no client'); } };
    expect(await env({ healthConnect: thrown }).d.healthConnect.availability()).toBe('unknown');
    const odd = hcFake(7);
    expect(await env({ healthConnect: odd.deps }).d.healthConnect.availability()).toBe('unknown');
  });

  it('C3: a request that failed (the library threw) is an error, not a refusal', async () => {
    const { deps } = hcFake(3);
    const broken = { ...deps, request: async () => { throw new Error('no activity'); } };
    expect(await env({ healthConnect: broken }).d.healthConnect.request()).toBe('error');
  });

  it('SEC-378-13: disconnect takes every grant back through Health Connect and is true only when that succeeded', async () => {
    const { hc, deps } = hcFake(3);
    hc.granted = new Set(['HeartRate', 'RestingHeartRate']);
    const e = env({ healthConnect: deps });
    expect(await e.d.healthConnect.disconnect()).toBe(true);
    expect(hc.revoked).toBe(1);
    expect(await e.d.healthConnect.granted()).toBe('none');
    hc.revokeFails = true;
    expect(await e.d.healthConnect.disconnect()).toBe(false);
  });

  describe('SEC-378-17: a disconnect turns this account\'s Health Connect reads off before the revoke', () => {
    // Health Connect applies revokeAllPermissions() only after an app restart: until then the grant may still read.
    // The phone's own read switch (healthReadGate) is what stops the reads at once.
    const setup = () => {
      const { hc, deps } = hcFake(3);
      hc.granted = new Set(['HeartRate', 'RestingHeartRate']);
      const e = env({ healthConnect: deps, account: () => 'u-a' });
      configureHealthReadGate({ kv: { getString: (k) => e.kv.get(k) ?? null } });
      return { hc, deps, e };
    };
    afterEach(() => configureHealthReadGate({ kv: null }));

    it('the switch is off, and readers are told, before Health Connect is asked to revoke', async () => {
      const { hc, deps, e } = setup();
      const seen: boolean[] = [];
      const un = subscribeHealthReadGate(() => seen.push(healthReadAllowed('u-a')));
      let allowedAtRevoke: boolean | null = null;
      const revoke = deps.revokeAll;
      deps.revokeAll = async () => { allowedAtRevoke = healthReadAllowed('u-a'); await revoke(); };
      expect(healthReadAllowed('u-a')).toBe(true);
      expect(await e.d.healthConnect.disconnect()).toBe(true);
      un();
      expect(allowedAtRevoke).toBe(false);
      expect(seen[0]).toBe(false);
      expect(healthReadAllowed('u-a')).toBe(false);
      expect(hc.revoked).toBe(1);
      expect(healthReadAllowed('u-b')).toBe(true); // another account's switch is its own
    });

    it('SP-8: a session with no uid (an old v1 pair) turns off the switch of the account /me named, never nothing', async () => {
      const { hc, deps } = hcFake(3);
      hc.granted = new Set(['HeartRate', 'RestingHeartRate']);
      const e = env({ healthConnect: deps, account: () => null, me: () => 'u-me' });
      configureHealthReadGate({ kv: { getString: (k) => e.kv.get(k) ?? null } });
      expect(healthReadAllowed('u-me')).toBe(true);
      expect(await e.d.healthConnect.disconnect()).toBe(true);
      expect(healthReadAllowed('u-me')).toBe(false);
      hc.answer = ['HeartRate'];
      expect(await e.d.healthConnect.request()).toBe('partial');
      expect(healthReadAllowed('u-me')).toBe(true);
    });

    it('a revoke that fails leaves the reads off', async () => {
      const { hc, e } = setup();
      hc.revokeFails = true;
      expect(await e.d.healthConnect.disconnect()).toBe(false);
      expect(healthReadAllowed('u-a')).toBe(false);
    });

    it('RA-A14: reads that are off are not shown as a connection, though the grant is still there; a new grant is', async () => {
      const { hc, e } = setup();
      hc.revokeFails = true;
      expect(await e.d.healthConnect.granted()).toBe('all');
      await e.d.healthConnect.disconnect();
      expect([hc.granted.size, await e.d.healthConnect.granted()]).toEqual([2, 'none']);
      await e.d.healthConnect.request();
      expect(await e.d.healthConnect.granted()).toBe('all');
    });

    it('only a new grant turns them on again; a refusal or a failed request does not', async () => {
      const { hc, deps, e } = setup();
      await e.d.healthConnect.disconnect();
      hc.answer = [];
      expect(await e.d.healthConnect.request()).toBe('none');
      expect(healthReadAllowed('u-a')).toBe(false);
      const req = deps.request;
      deps.request = async () => { throw new Error('no activity'); };
      expect(await e.d.healthConnect.request()).toBe('error');
      expect(healthReadAllowed('u-a')).toBe(false);
      deps.request = req;
      hc.answer = ['HeartRate'];
      expect(await e.d.healthConnect.request()).toBe('partial');
      expect(healthReadAllowed('u-a')).toBe(true);
      expect(e.kv.get(hcReadKey('u-a'))).toBe('1');
    });
  });

  it('the request asks for exactly the two heart-rate reads (T4: the scope never grows); the grant is all, partial or none', async () => {
    const { hc, deps } = hcFake(3);
    const e = env({ healthConnect: deps });
    expect(await e.d.healthConnect.granted()).toBe('none');
    hc.answer = ['HeartRate'];
    expect(await e.d.healthConnect.request()).toBe('partial');
    expect(hc.asked).toEqual([['HeartRate', 'RestingHeartRate']]);
    hc.answer = ['HeartRate', 'RestingHeartRate'];
    expect(await e.d.healthConnect.request()).toBe('all');
    expect(await e.d.healthConnect.granted()).toBe('all');
  });

  it('a grant of anything else (sleep, HRV, an older app\'s scope) never counts', async () => {
    const { hc, deps } = hcFake(3);
    hc.granted = new Set(['SleepSession', 'HeartRateVariabilityRmssd']);
    expect(await env({ healthConnect: deps }).d.healthConnect.granted()).toBe('none');
  });

  it('its settings: Health Connect\'s own page when it is available, its store page when it is missing or too old', async () => {
    const a = hcFake(3);
    expect(await env({ healthConnect: a.deps }).d.healthConnect.openSettings()).toBe(true);
    expect([a.hc.settings, a.hc.store]).toEqual([1, 0]);
    const b = hcFake(1);
    expect(await env({ healthConnect: b.deps }).d.healthConnect.openSettings()).toBe(true);
    expect([b.hc.settings, b.hc.store]).toEqual([0, 1]);
  });

  it('a library that throws is "unknown" / "none", never a crash', async () => {
    const { deps } = hcFake(3);
    const broken = { ...deps, sdkStatus: async () => { throw new Error('no client'); }, granted: async () => { throw new Error('x'); } };
    const e = env({ healthConnect: broken });
    expect(await e.d.healthConnect.availability()).toBe('unknown'); // C2
    expect(await e.d.healthConnect.granted()).toBe('none');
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
    expect(await e.d.strap.forget()).toBe(true);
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
    // The reminder's own channel, turned off in the phone settings, is said; a phone that cannot tell counts as on.
    expect((await env({ reminderChannelOff: async () => true }).d.notifications.state()).channelBlocked).toBe(true);
    expect((await env({ reminderChannelOff: async () => false }).d.notifications.state()).channelBlocked).toBe(false);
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
