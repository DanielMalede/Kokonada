// N-02 facade over com.kokonadahealth.outbox.OutboxModule. The erase token goes to the native store and is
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
  });

  it('list() without an account asks the module for every account (null)', async () => {
    const { mod } = fakeOutbox();
    install('KokonadaOutbox', mod);
    await Outbox.list();
    expect(mod.list).toHaveBeenCalledWith(null);
  });

  it('a refused account deletion comes back as not_allowed', async () => {
    install('KokonadaOutbox', fakeOutbox().mod);
    await expect(Outbox.enqueue({ kind: 'account_delete', id: 'i', accountId: 'acc-9', clientAt: 'c', deviceId: 'd' }))
      .resolves.toEqual({ queued: false, reason: 'not_allowed' });
  });

  it('a rejecting module never throws', async () => {
    const { mod, broken } = fakeOutbox();
    broken.on = true;
    install('KokonadaOutbox', mod);
    await expect(Outbox.enqueue(W)).resolves.toEqual({ queued: false, reason: 'not_allowed' });
    await expect(Outbox.setEraseToken('a', 't', 'e')).resolves.toBeUndefined();
    await expect(Outbox.list()).resolves.toEqual([]);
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
