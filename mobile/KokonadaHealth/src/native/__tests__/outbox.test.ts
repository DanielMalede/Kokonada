// N-02 facade over the Kotlin OutboxModule (Android package `outbox`). The erase token goes to the native store and is
// never kept in JS; the module learns the API base once (BACKEND_URL), before the first write.
import { Platform } from 'react-native';
import * as Outbox from '../outbox';
import { BACKEND_URL } from '../../health/config';
import { emit, fakeOutbox, install, uninstallAll } from './__fixtures__/fakes';

const W = { kind: 'consent_withdraw' as const, id: 'idem-1', accountId: 'acc-1', grantId: 'g-7', clientAt: '2026-12-17T10:00:00.000Z', deviceId: 'dev-1' };

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('without the native module', () => {
  it('queues nothing and never throws', async () => {
    expect(Outbox.isSupported()).toBe(false);
    await expect(Outbox.enqueue(W)).resolves.toEqual({ queued: false, reason: 'not_allowed' });
    await expect(Outbox.setEraseToken('acc-1', 't', '2027-01-01T00:00:00.000Z')).resolves.toBeUndefined();
    await expect(Outbox.list()).resolves.toEqual([]);
    await expect(Outbox.takeUnreadable()).resolves.toEqual([]);
    await expect(Outbox.eraseTokenExpiry('acc-1')).resolves.toBeNull();
    await expect(Outbox.cancel('acc-1', 'idem-1')).resolves.toBe(false);
    await expect(Outbox.deletionConfirmed('acc-1', 'idem-1')).resolves.toBe(false);
  });
});

describe('with the native module', () => {
  it('configures the API base before the first write, then queues the item as given', async () => {
    const { mod, s } = fakeOutbox();
    install('KokonadaOutbox', mod);
    await expect(Outbox.enqueue(W)).resolves.toEqual({ queued: true });
    expect(s.apiBase).toBe(BACKEND_URL);
    expect(mod.configure.mock.invocationCallOrder[0]).toBeLessThan(mod.enqueue.mock.invocationCallOrder[0]);
    await expect(Outbox.list('acc-1')).resolves.toEqual([{ ...W, state: 'queued' }]);
    await expect(Outbox.list('acc-2')).resolves.toEqual([]);
  });

  it('hands the erase token to the module and keeps no copy in the facade', async () => {
    const { mod, s } = fakeOutbox();
    install('KokonadaOutbox', mod);
    const token = 'erase.jwt.value';
    await Outbox.setEraseToken('acc-1', token, '2027-01-16T00:00:00.000Z');
    expect(s.tokens.get('acc-1')).toBe(token);
    expect(JSON.stringify(Outbox)).not.toContain(token);
    // What comes back is when it ends, for its own account only; never the token.
    await expect(Outbox.eraseTokenExpiry('acc-1')).resolves.toBe('2027-01-16T00:00:00.000Z');
    await expect(Outbox.eraseTokenExpiry('acc-2')).resolves.toBeNull();
  });

  // Security review of #381, F3: no account, no items; never every account's queue.
  it('list() without an account is empty and never asks the module for every account', async () => {
    const { mod } = fakeOutbox();
    install('KokonadaOutbox', mod);
    await Outbox.enqueue(W);
    await Outbox.enqueue({ ...W, id: 'idem-2', accountId: 'acc-2' });
    await expect(Outbox.list()).resolves.toEqual([]);
    expect(mod.list).not.toHaveBeenCalled();
    const b = await Outbox.list('acc-2');
    expect(b.map((i) => i.accountId)).toEqual(['acc-2']);
  });

  it('a refused account deletion comes back as not_allowed', async () => {
    install('KokonadaOutbox', fakeOutbox().mod);
    await expect(Outbox.enqueue({ kind: 'account_delete', id: 'i', accountId: 'acc-9', clientAt: 'c', deviceId: 'd' }))
      .resolves.toEqual({ queued: false, reason: 'not_allowed' });
  });

  // F1 pass-through. The rule itself (account_delete needs the erase token and the signed-in marker, a withdrawal
  // never does) is native, pinned in OutboxSecurityTest.kt; here the facade only forwards: the marker as given,
  // and whatever the module answers, unchanged.
  it('setSignedIn forwards the account (or null) to the module, and the module\'s answer to enqueue comes back unchanged', async () => {
    const { mod } = fakeOutbox();
    install('KokonadaOutbox', mod);
    const D = { kind: 'account_delete' as const, id: 'd1', accountId: 'acc-1', clientAt: 'c', deviceId: 'd' };
    await Outbox.setSignedIn('acc-1');
    expect(mod.setSignedIn).toHaveBeenLastCalledWith('acc-1');
    await Outbox.setSignedIn(null);
    expect(mod.setSignedIn).toHaveBeenLastCalledWith(null);

    (mod.enqueue as jest.Mock).mockResolvedValueOnce({ queued: false, reason: 'not_allowed' });
    await expect(Outbox.enqueue(D)).resolves.toEqual({ queued: false, reason: 'not_allowed' });
    (mod.enqueue as jest.Mock).mockResolvedValueOnce({ queued: true });
    await expect(Outbox.enqueue(D)).resolves.toEqual({ queued: true });
    expect(mod.enqueue).toHaveBeenLastCalledWith(D); // the item goes through as given
  });

  it('cancel and deletionConfirmed: a module that rejects never says "cancelled" or "deleted"', async () => {
    const { mod, s, broken } = fakeOutbox();
    install('KokonadaOutbox', mod);
    s.items.push({ kind: 'account_delete', id: 'd1', accountId: 'acc-1', state: 'queued' });
    s.confirmed.push('acc-1 d1');
    broken.on = true;
    await expect(Outbox.cancel('acc-1', 'd1')).resolves.toBe(false);
    await expect(Outbox.deletionConfirmed('acc-1', 'd1')).resolves.toBe(false);
  });

  it('forgetAccount answers the module\'s boolean, and false when it is missing or rejects', async () => {
    const { mod, broken } = fakeOutbox();
    await expect(Outbox.forgetAccount('acc-1')).resolves.toBe(false); // no module
    install('KokonadaOutbox', mod);
    await Outbox.setEraseToken('acc-1', 'erase', '2027-01-16T00:00:00.000Z');
    await Outbox.enqueue(W);
    await expect(Outbox.forgetAccount('acc-1')).resolves.toBe(false); // a withdrawal is queued (r19)
    await expect(Outbox.forgetAccount('acc-2')).resolves.toBe(true);
    broken.on = true;
    await expect(Outbox.forgetAccount('acc-2')).resolves.toBe(false);
    await expect(Outbox.setSignedIn('acc-2')).resolves.toBeUndefined();
  });

  it('a rejecting module never throws', async () => {
    const { mod, broken } = fakeOutbox();
    broken.on = true;
    install('KokonadaOutbox', mod);
    await expect(Outbox.enqueue(W)).resolves.toEqual({ queued: false, reason: 'not_allowed' });
    await expect(Outbox.setEraseToken('a', 't', 'e')).resolves.toBeUndefined();
    await expect(Outbox.list()).resolves.toEqual([]);
  });

  it('read tells an empty queue from one that could not be read; list answers [] for both (MB-860)', async () => {
    const { mod, broken } = fakeOutbox();
    await expect(Outbox.read('acc-1')).resolves.toBeNull(); // no module
    install('KokonadaOutbox', mod);
    await expect(Outbox.read('acc-1')).resolves.toEqual([]);
    broken.on = true;
    await expect(Outbox.read('acc-1')).resolves.toBeNull();
    await expect(Outbox.list('acc-1')).resolves.toEqual([]);
  });

  it('outboxUnreadable reaches listeners (F2: a queue that failed to decrypt was set aside)', () => {
    install('KokonadaOutbox', fakeOutbox().mod);
    const got: unknown[] = [];
    const sub = Outbox.addListener('outboxUnreadable', (p) => got.push(p));
    emit('outboxUnreadable', { accountId: 'acc-1' });
    sub.remove();
    expect(got).toEqual([{ accountId: 'acc-1' }]);
  });

  // RA-17: a report made while no React instance was there (WorkManager's cold-start worker) waits natively; JS
  // takes it when it attaches, and gets each report once.
  it('takeUnreadable hands over the reports kept natively, once', async () => {
    const { mod, s } = fakeOutbox();
    install('KokonadaOutbox', mod);
    s.unreadable = ['acc-1', 'acc-2', '*'];
    await expect(Outbox.takeUnreadable()).resolves.toEqual([]); // signed out (MB-432)
    await Outbox.setSignedIn('acc-1');
    await expect(Outbox.takeUnreadable()).resolves.toEqual(['acc-1', '*']);
    expect(s.unreadable).toEqual(['acc-2']);
    await expect(Outbox.takeUnreadable()).resolves.toEqual([]);
  });

  it('takeUnreadable falls back to [] when the module rejects, and keeps only strings', async () => {
    const { mod, s, broken } = fakeOutbox();
    install('KokonadaOutbox', mod);
    s.unreadable = ['acc-1'];
    broken.on = true;
    await expect(Outbox.takeUnreadable()).resolves.toEqual([]);
    broken.on = false;
    mod.takeUnreadable.mockResolvedValueOnce(['acc-2', 7, null, { accountId: 'x' }] as any);
    await expect(Outbox.takeUnreadable()).resolves.toEqual(['acc-2']);
    mod.takeUnreadable.mockResolvedValueOnce('acc-3' as any);
    await expect(Outbox.takeUnreadable()).resolves.toEqual([]);
  });

  it('outboxSent reaches listeners', () => {
    install('KokonadaOutbox', fakeOutbox().mod);
    const got: unknown[] = [];
    const sub = Outbox.addListener('outboxSent', (p) => got.push(p));
    emit('outboxSent', { id: 'idem-1', kind: 'consent_withdraw', result: 'done' });
    sub.remove();
    expect(got).toEqual([{ id: 'idem-1', kind: 'consent_withdraw', result: 'done' }]);
  });
});
