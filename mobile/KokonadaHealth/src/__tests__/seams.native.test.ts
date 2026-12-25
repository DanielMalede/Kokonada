// Seam SM-6 — the src/native facades (docs/contracts/native.md N-01…N-05, N-12). No native code exists yet, so every
// facade is its JS fallback: isSupported() is false, and every call resolves to a "not available" result and
// never throws. Track 2 imports only from src/native/index.ts. The type assertions are checked by tsc.

import * as Native from '../native';
import { Background, Outbox, Secure, AppLock, Strap } from '../native';
import type { NotifTexts, OutboxItem } from '../native';

const TEXTS: NotifTexts = {
  title: 't', continues: 'c', open: 'op',
  idle: 'i', locked: 'l', stop: 's', accept: 'a', keep: 'k',
  offer: { softer: 'so', livelier: 'li', slower_rise: 'sr' },
  lastOffer: 'lo', afterAccept: { next: 'n', after_next: 'an' }, expired: 'e',
};

describe('SM-6 src/native index', () => {
  it('exports exactly the six facades', () => {
    expect(Object.keys(Native).sort()).toEqual(['AppLock', 'Background', 'Outbox', 'Secure', 'Signals', 'Strap']);
  });

  it.each([['Background', Background], ['Outbox', Outbox], ['Secure', Secure], ['AppLock', AppLock], ['Strap', Strap]])(
    '%s is not supported without its native module', (_name, facade) => {
      expect(facade.isSupported()).toBe(false);
    },
  );
});

describe('N-01 Background fallback', () => {
  it('never starts a service and never posts an offer', async () => {
    const started: 'started' | 'not_allowed' | 'no_strap' = await Background.startSetService({
      setId: 's1', offerToken: null, apiBase: 'https://x', texts: TEXTS, appLockOn: false,
    });
    expect(started).toBe('not_allowed');
    await expect(Background.updateSetService({ playing: true })).resolves.toBeUndefined();
    const posted: { posted: boolean } = await Background.postOffer({ offerId: 'o1', dir: 'slower_rise', isLast: true });
    expect(posted).toEqual({ posted: false });
    await expect(Background.clearOffer('o1')).resolves.toBeUndefined();
    await expect(Background.stopSetService()).resolves.toBeUndefined();
    await expect(Background.notificationsState()).resolves.toEqual({
      enabled: false, channelBlocked: false, channels: { bg_tuning: false, reminder: false, set_ready: false, request_done: false },
    });
    await expect(Background.takeLaunchTarget()).resolves.toBeNull();
  });

  it('a listener subscribes and unsubscribes without throwing, and never fires', () => {
    const cb = jest.fn();
    const sub = Background.addListener('offerAnswered', (e) => {
      const r: 'ok' | 'expired' | 'consent' | 'error' = e.result;
      cb(r);
    });
    expect(() => sub.remove()).not.toThrow();
    expect(cb).not.toHaveBeenCalled();
  });

  it('types refuse a direction or a surface outside the contract', () => {
    // @ts-expect-error 'faster' is not an offer direction
    expect(Background.postOffer({ offerId: 'o', dir: 'faster', isLast: false })).toBeInstanceOf(Promise);
    // @ts-expect-error 'card' is never a native surface
    expect(Background.addListener('offerShown', (e: { offerId: string; surface: 'card' }) => e)).toBeDefined();
    // @ts-expect-error unknown event
    expect(Background.addListener('mixOffer', () => {})).toBeDefined();
  });
});

describe('N-02 Outbox fallback', () => {
  const item: OutboxItem = { kind: 'consent_withdraw', id: 'u-1', accountId: 'a1', grantId: 'g1', clientAt: 't', deviceId: 'd' };

  it('queues nothing and lists nothing', async () => {
    await expect(Outbox.enqueue(item)).resolves.toEqual({ queued: false, reason: 'not_allowed' });
    await expect(Outbox.list()).resolves.toEqual([]);
    await expect(Outbox.list('a1')).resolves.toEqual([]);
  });

  it('setEraseToken resolves and keeps nothing in JS', async () => {
    await expect(Outbox.setEraseToken('a1', 'erase-token-value', '2027-01-01T00:00:00.000Z')).resolves.toBeUndefined();
    expect(JSON.stringify(Outbox)).not.toContain('erase-token-value');
  });

  it('types bind each kind to its own fields', () => {
    // @ts-expect-error a moment_delete needs momentId and forget
    const bad: OutboxItem = { kind: 'moment_delete', id: 'x', accountId: 'a', clientAt: 't', deviceId: 'd' };
    expect(bad.kind).toBe('moment_delete');
    const sub = Outbox.addListener('outboxSent', (e) => {
      const r: 'done' | 'not_found' | 'needs_sign_in' = e.result;
      return r;
    });
    sub.remove();
  });
});

describe('N-03 Secure fallback', () => {
  it('both switches are no-ops that never throw', () => {
    expect(Secure.setSecure(true)).toBeUndefined();
    expect(Secure.setSecure(false)).toBeUndefined();
    expect(Secure.setRecentsHidden(true)).toBeUndefined();
  });
});

describe('N-04 AppLock fallback', () => {
  it('cannot authenticate and never reports ok (a fallback is never an unlock)', async () => {
    await expect(AppLock.canAuthenticate()).resolves.toBe('unsupported');
    const r: 'ok' | 'cancel' | 'error' = await AppLock.authenticate({ title: 't', cancel: 'c' });
    expect(r).toBe('error');
  });

  it('elapsedRealtime is a non-decreasing number', () => {
    const a = AppLock.elapsedRealtime();
    const b = AppLock.elapsedRealtime();
    expect(typeof a).toBe('number');
    expect(Number.isFinite(a)).toBe(true);
    expect(b).toBeGreaterThanOrEqual(a);
  });

  it('deviceLockRemoved can be subscribed to', () => {
    const sub = AppLock.addListener('deviceLockRemoved', () => {});
    expect(() => sub.remove()).not.toThrow();
  });
});

describe('N-05 Strap fallback', () => {
  it('associate cancels, there are no associations, disassociate resolves', async () => {
    await expect(Strap.associate()).resolves.toEqual({ cancelled: true });
    await expect(Strap.associations()).resolves.toEqual([]);
    await expect(Strap.disassociate(7)).resolves.toBe(false);
  });
});
