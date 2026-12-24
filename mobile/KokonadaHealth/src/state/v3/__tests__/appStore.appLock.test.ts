// I: the Kokonada lock (prototype L1023, L1041, L1067-L1076; AC-applock, AC-lockafter; native.md N-04; MB-445). It fails closed.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { APP_LOCK_KEY, TRIP_MAX_MS } from '../appLockGate';

const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;
async function lockedOn(after: 'now' | '1' | '5' = 'now') {
  const local = new FakeLocal();
  const device = new FakeDevice();
  const h = await accountHarness({ local, signedIn: true, device });
  await tick();
  h.lock.can = 'ok';
  h.s().go('session');
  await h.s().toggleAppLock();
  h.s().setLockAfter(after);
  return { ...h, local, device };
}
const away = (h: H, ms: number) => { h.fg.leave(); h.lock.clock += ms; h.fg.back(); };

describe('turning it on and off (L1069, L1075)', () => {
  it('asks for the phone\'s own lock first, then says it is on, hides the recents picture and is kept', async () => {
    const h = await lockedOn();
    expect(h.lock.asked).toHaveLength(1);
    expect(h.s().appLock).toEqual({ on: true, after: 'now', gone: false });
    expect(h.s().toast?.key).toBe('applock.toast.on');
    expect(h.recents.at(-1)).toBe(true);
    expect(JSON.parse(h.local.getItem(APP_LOCK_KEY)!).on).toBe(true);
    expect(h.s().screen).toBe('session');
  });

  it('a refused or failed confirmation changes nothing and says so', async () => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    h.lock.can = 'ok';
    for (const no of ['cancel', 'error'] as const) {
      h.lock.answer = no;
      await h.s().toggleAppLock();
      expect([h.s().appLock.on, h.s().toast?.key]).toEqual([false, 'applock.toast.notOn']);
    }
    h.lock.answer = 'ok'; await h.s().toggleAppLock();
    h.lock.answer = 'cancel'; await h.s().toggleAppLock();
    expect([h.s().appLock.on, h.s().toast?.key]).toEqual([true, 'applock.toast.stillOn']);
    h.lock.answer = 'ok'; await h.s().toggleAppLock();
    expect([h.s().appLock.on, h.s().toast?.key, h.recents.at(-1)]).toEqual([false, 'applock.toast.off', false]);
  });

  it.each(['no_device_lock', 'none_enrolled', 'unsupported'] as const)('a phone that answers %s: the toast, and nothing is asked', async (can) => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    h.lock.can = can;
    await h.s().toggleAppLock();
    expect([h.s().appLock.on, h.s().toast?.key, h.lock.asked.length]).toEqual([false, 'applock.toast.needPhoneLock', 0]);
  });

  it('a setting the phone could not keep is not claimed to be on', async () => {
    const local = new FakeLocal(); local.full = true;
    const h = await accountHarness({ local, signedIn: true });
    h.lock.can = 'ok';
    await h.s().toggleAppLock();
    expect([h.s().appLock.on, h.s().toast?.key]).toEqual([false, 'applock.toast.notOn']);
  });
});

describe('when it locks', () => {
  it('"at once": already locked when the app leaves, so nothing shows on the way back', async () => {
    const h = await lockedOn('now');
    h.s().go('archive');
    h.fg.leave();
    expect([h.s().screen, h.s().locked]).toEqual(['applock', true]);
  });

  it.each([['1', 60_000], ['5', 300_000]] as const)('after %s min: one ms before it stays open, at it it locks', async (after, ms) => {
    const h = await lockedOn(after);
    away(h, ms - 1);
    expect(h.s().screen).toBe('session');
    away(h, ms);
    expect(h.s().screen).toBe('applock');
  });

  it('a clock that went backwards locks', async () => {
    const h = await lockedOn('5');
    away(h, -10);
    expect(h.s().screen).toBe('applock');
  });

  it('off: leaving never locks; signed out: there is nothing to lock', async () => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    h.s().go('session'); away(h, 1e9);
    expect(h.s().screen).toBe('session');
    const o = await lockedOn('now');
    await o.s().signOut();
    away(o, 1e9);
    expect(o.s().screen).toBe('age');
  });

  it('a cold start is locked from the first frame, for the person and for another account on the phone', async () => {
    const h = await lockedOn('5');
    h.s().dispose();
    for (const who of ['u1', 'u2']) {
      const b = await accountHarness({ local: h.local, signedIn: who, boot: false });
      expect([b.s().screen, b.s().locked]).toEqual(['applock', true]);
      await b.s().boot();
      expect(b.s().screen).toBe('applock');
      b.lock.can = 'ok';
      expect(await b.s().confirmDevice('unlock')).toBe('ok');
      expect([b.s().screen, b.s().locked]).toEqual(['session', false]);
      b.s().dispose();
    }
  });

  it('a damaged setting counts as on', async () => {
    const local = new FakeLocal();
    local.disk.set(APP_LOCK_KEY, '{"on":');
    const h = await accountHarness({ local, signedIn: true });
    expect([h.s().screen, h.s().appLock.on, h.s().appLock.after]).toEqual(['applock', true, 'now']);
  });
});

describe('while locked', () => {
  it('only the phone\'s own yes opens it, back to the screen it was on (L1075 _lockFrom)', async () => {
    const h = await lockedOn('now');
    h.s().go('archive'); h.fg.leave(); h.fg.back();
    for (const no of ['cancel', 'error'] as const) {
      h.lock.answer = no;
      expect(await h.s().confirmDevice('unlock')).toBe(no);
      expect(h.s().screen).toBe('applock');
    }
    h.lock.answer = 'ok';
    await h.s().confirmDevice('unlock');
    expect([h.s().screen, h.s().locked]).toEqual(['archive', false]);
  });

  it('no other action, back press or event moves off the lock screen; what they asked for waits behind it', async () => {
    const h = await lockedOn('now');
    h.fg.leave(); h.fg.back();
    h.s().back(); h.s().go('you'); h.s().openSheet({ kind: 'moment', momentId: 'm1' }); h.s().newSet(); h.s().openConsent('body');
    await h.s().openMoment('m1');
    expect([h.s().screen, h.s().sheet, h.s().locked]).toEqual(['applock', null, true]);
    h.srv.push('auth_revoked', { v: 3, reason: 'other_phone' }); await tick();
    expect(h.s().screen).toBe('applock');
    await h.s().confirmDevice('unlock');
    expect(h.s().screen).toBe('remote');
  });

  it('the phone\'s other confirmations do not open it', async () => {
    const h = await lockedOn('now');
    h.fg.leave(); h.fg.back();
    await h.s().confirmDevice('exp');
    expect([h.s().screen, h.s().locked]).toEqual(['applock', true]);
  });

  it('a set that plays goes on playing behind the lock (L1041)', async () => {
    const h = await lockedOn('now');
    h.s().tapPlate({ x: 0.1, y: 0.1 });
    await h.s().makeSet(); await tick();
    expect([h.player.playing, h.s().set.phase, h.s().screen]).toEqual([true, 'playing', 'playing']);
    h.fg.leave(); await tick();
    expect([h.player.playing, h.s().set.phase, h.s().screen]).toEqual([true, 'playing', 'applock']);
    h.fg.back(); await h.s().confirmDevice('unlock');
    expect([h.player.playing, h.s().screen]).toEqual([true, 'playing']);
  });

  it('a set built behind the lock waits there: it does not play and does not open the app; the press plays it (L977-L981)', async () => {
    const h = await lockedOn('now');
    h.s().tapPlate({ x: 0.1, y: 0.1 });
    const build = h.s().makeSet();
    h.fg.leave();
    await build; await tick();
    expect([h.player.playing, h.s().set.phase, h.s().screen]).toEqual([false, 'ready', 'applock']);
    h.fg.back(); await tick();
    expect([h.player.playing, h.s().set.phase, h.s().screen]).toEqual([false, 'ready', 'applock']);
    await h.s().confirmDevice('unlock'); await tick();
    expect([h.player.playing, h.s().set.phase, h.s().screen, h.s().genReady]).toEqual([false, 'ready', 'genesis', true]);
    h.s().genPlay(); await tick();
    expect([h.player.playing, h.s().set.phase, h.s().screen]).toEqual([true, 'playing', 'playing']);
  });

  it('a prompt that itself puts the app in the background does not lock it again', async () => {
    const h = await lockedOn('1');
    away(h, 60_000);
    h.lock.whileAsking = () => { h.fg.leave(); };
    await h.s().confirmDevice('unlock');
    h.fg.back();
    expect([h.s().screen, h.s().locked]).toEqual(['session', false]);
  });
});

describe('the way to Spotify, Health Connect or an Android permission does not lock (L1023)', () => {
  it.each([[60_000, 'connect'], [TRIP_MAX_MS, 'applock']] as const)('Spotify\'s approval, back after %d ms: %s', async (ms, screen) => {
    const h = await lockedOn('now');
    h.device.holdSpotify = true;
    h.s().go('connect');
    const go = h.s().spotifyGo(); await tick();
    away(h, ms);
    h.device.answerSpotify('connected'); await go;
    expect(h.s().screen).toBe(screen);
  });

  it('opening Spotify: the exit right after does not lock, a later one does', async () => {
    const h = await lockedOn('now');
    await h.s().spotifyOpenApp('spotify:track:x');
    away(h, 1_000);
    expect(h.s().screen).toBe('session');
    away(h, 1_000);
    expect(h.s().screen).toBe('applock');
    const g = await lockedOn('now');
    await g.s().spotifyOpenApp('spotify:track:x');
    g.lock.clock += 60_000;
    away(g, 1);
    expect(g.s().screen).toBe('applock');
  });
});

describe('the phone\'s own lock was removed (L1023 lockGone, N-04 deviceLockRemoved)', () => {
  it('Kokonada\'s lock turns off and the row says why; turning it on again asks for a phone lock first', async () => {
    const h = await lockedOn('1');
    h.lock.removeDeviceLock();
    expect(h.s().appLock).toEqual({ on: false, after: '1', gone: true });
    expect(JSON.parse(h.local.getItem(APP_LOCK_KEY)!)).toEqual({ on: false, after: '1', gone: true });
    await h.s().toggleAppLock();
    expect(h.s().toast?.key).toBe('applock.toast.needPhoneLock');
  });

  it('a locked app is not a dead end when the phone itself says it has no lock; "unsupported" stays locked', async () => {
    const h = await lockedOn('now');
    h.fg.leave(); h.fg.back();
    h.lock.answer = 'error'; h.lock.can = 'unsupported';
    expect(await h.s().confirmDevice('unlock')).toBe('error');
    expect(h.s().locked).toBe(true);
    h.lock.can = 'no_device_lock';
    await h.s().confirmDevice('unlock');
    expect([h.s().locked, h.s().appLock.gone, h.s().screen]).toEqual([false, true, 'session']);
  });

  it('a disposed store listens to nothing', async () => {
    const h = await lockedOn('now');
    h.s().dispose();
    expect([h.fg.listeners(), h.lock.removalListeners(), h.live.listeners()]).toEqual([0, 0, 0]);
  });
});

// SP-1: the encrypted store may not open, a value may not decrypt, its key may be replaced: the setting then reads as absent.
describe('the lock\'s mark outside the encrypted store (SP-1)', () => {
  const dead: Array<[string, () => FakeLocal]> = [
    ['no value (a store that did not open, a value that did not decrypt)', () => new FakeLocal()],
    ['a read that throws', () => { const l = new FakeLocal(); l.getItem = (k) => { if (k === APP_LOCK_KEY) throw new Error('key gone'); return null; }; return l; }],
  ];
  it.each(dead)('%s, the mark on, somebody signed in: locked from the first frame; the phone\'s yes opens it', async (_n, make) => {
    const h = await accountHarness({ local: make(), signedIn: true, lockFlag: true, boot: false });
    expect([h.s().locked, h.s().screen, h.s().appLock.on, h.recents.at(-1)]).toEqual([true, 'applock', true, true]);
    await h.s().boot();
    expect([h.s().locked, h.s().screen]).toEqual([true, 'applock']);
    h.lock.can = 'ok';
    expect(await h.s().confirmDevice('unlock')).toBe('ok');
    expect(h.s().locked).toBe(false);
  });

  it.each([false, null])('no value and the mark %s: the lock was never on', async (lockFlag) => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true, lockFlag, boot: false });
    expect([h.s().locked, h.s().appLock.on]).toEqual([false, false]);
  });

  it('nobody signed in: nothing to lock', async () => {
    const h = await accountHarness({ local: new FakeLocal(), lockFlag: true, boot: false });
    expect([h.s().locked, h.s().appLock.on]).toEqual([false, false]);
  });

  it('the mark follows the setting, a start that reads the setting puts it right, and a sign-out clears it', async () => {
    const h = await lockedOn('5');
    expect(h.lock.flag).toBe(true);
    const next = await accountHarness({ local: h.local, signedIn: true, lockFlag: null, boot: false });
    expect(next.lock.flag).toBe(true);
    await h.s().toggleAppLock();
    expect([h.s().appLock.on, h.lock.flag]).toEqual([false, false]);
    const off = await accountHarness({ local: h.local, signedIn: true, lockFlag: true, boot: false });
    expect([off.s().locked, off.lock.flag]).toEqual([false, false]); // a readable "off" wins over an old mark
    await h.s().toggleAppLock();
    expect(h.lock.flag).toBe(true);
    await h.s().signOut();
    expect(h.lock.flag).toBe(false);
  });
});

describe('leaving the app with the lock on (SP-5)', () => {
  it('with a delay the content is covered while away, and uncovered or locked on the way back', async () => {
    const h = await lockedOn('5');
    h.fg.leave();
    expect([h.s().covered, h.s().locked]).toEqual([true, false]);
    h.lock.clock += 1_000; h.fg.back();
    expect([h.s().covered, h.s().locked]).toEqual([false, false]);
    away(h, 300_000);
    expect([h.s().covered, h.s().locked, h.s().screen]).toEqual([false, true, 'applock']);
  });

  it('without the lock nothing is covered', async () => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    h.fg.leave();
    expect(h.s().covered).toBe(false);
  });

  it('a trip that never answers stops counting: a later exit locks at once', async () => {
    const h = await lockedOn('now');
    h.device.holdSpotify = true;
    h.s().spotifyOpen(); void h.s().spotifyGo(); await tick();
    h.fg.leave();
    expect(h.s().locked).toBe(false); // the way to Spotify
    h.lock.clock += 1_000; h.fg.back();
    h.lock.clock += 6 * 60_000;
    h.fg.leave();
    expect([h.s().locked, h.s().screen]).toEqual([true, 'applock']);
  });
});
