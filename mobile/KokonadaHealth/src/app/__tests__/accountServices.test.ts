// The production account services: the flag is off, the facades cannot unlock or queue, and the phone's side doors
// say "unsupported" instead of pretending.
import { Linking, NativeModules, Platform } from 'react-native';
import { emit, fakeOutbox } from '../../native/__tests__/__fixtures__/fakes';
import { accountServices, phoneDevicePort } from '../accountServices';
import { sizeLabelOf } from '../exportFiles';
import { onPhoneRows } from '../exportHtml';
import { EMAIL_ACCOUNTS_ENABLED } from '../flags';

describe('accountServices', () => {
  it('email accounts are off for the tester build, and the services say so', () => {
    expect(EMAIL_ACCOUNTS_ENABLED).toBe(false);
    expect(accountServices().emailAccounts).toBe(false);
  });

  it('the native facades never unlock or queue by default (their JS fallback)', async () => {
    const s = accountServices();
    expect(await s.appLock!.canAuthenticate()).toBe('unsupported');
    expect(await s.appLock!.authenticate({ title: 't', cancel: 'c' })).toBe('error');
    expect(await s.outbox!.enqueue({ kind: 'account_delete', id: 'i', accountId: 'a', clientAt: '2026-12-01T00:00:00Z', deviceId: 'd' }))
      .toEqual({ queued: false, reason: 'not_allowed' });
    expect(await s.outbox!.cancel!('a', 'i')).toBe(false); // nothing is ever said to be cancelled by a phone that cannot tell
    expect(await s.outbox!.deletionConfirmed!('a', 'i')).toBe(false);
  });

  it('the phone door: no mail app is false, copying and saving without their modules are unsupported, and the details carry no personal data', async () => {
    const d = phoneDevicePort();
    jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no activity found'));
    expect(await d.openMail('a@b.co', 's', 'b')).toBe(false);
    expect(await d.copy('x')).toBe(false);
    expect(await d.saveExport('h', [])).toBe('unsupported');
    expect(d.supportDetails()).toMatch(/^Kokonada .+ · Android/);
  });

  describe('with the native modules', () => {
    const modules = NativeModules as Record<string, unknown>;
    beforeEach(() => { (Platform as any).OS = 'android'; });
    afterEach(() => { for (const n of ['KokonadaOutbox', 'KokonadaInstallation', 'KokonadaExport']) delete modules[n]; (Platform as any).OS = 'ios'; });

    it('an offline deletion names this phone: the outbox refuses one that does not (Kotlin OutboxItem.fromMap)', async () => {
      const { mod, s } = fakeOutbox();
      modules.KokonadaOutbox = mod;
      modules.KokonadaInstallation = { installationId: async () => 'inst-1' };
      await mod.setEraseToken('a', 't', '2027-01-01T00:00:00.000Z');
      await mod.setSignedIn('a');
      expect(await accountServices().outbox!.enqueue({ kind: 'account_delete', id: 'i', accountId: 'a', clientAt: '2026-12-01T00:00:00Z', deviceId: '' })).toEqual({ queued: true });
      expect(s.items[0].deviceId).toBe('inst-1');
    });

    it('the answer to a waiting withdrawal is told by its item, and only a withdrawal\'s (MB-834)', () => {
      const { mod } = fakeOutbox();
      modules.KokonadaOutbox = mod;
      const told = jest.fn();
      const off = accountServices().outbox!.onWithdrawal!(told);
      emit('outboxSent', { id: 'd', kind: 'account_delete', result: 'needs_sign_in' });
      emit('outboxSent', { id: 'wd-g', kind: 'consent_withdraw', result: 'needs_sign_in' });
      emit('outboxSent', { id: 'wd-g', kind: 'consent_withdraw', result: 'done' });
      off();
      emit('outboxSent', { id: 'wd-g', kind: 'consent_withdraw', result: 'done' });
      expect(told.mock.calls).toEqual([['wd-g', 'needs_sign_in'], ['wd-g', 'done']]);
    });

    it('what an account\'s item waits for is read from the outbox itself, signed out too (MB-854)', async () => {
      const { mod, s, broken } = fakeOutbox();
      expect(await accountServices().outbox!.waiting!('a', 'wd-g')).toBeNull(); // no module
      modules.KokonadaOutbox = mod;
      const box = accountServices().outbox!;
      await box.enqueue({ kind: 'consent_withdraw', id: 'wd-g', accountId: 'a', grantId: 'g', clientAt: '2026-12-01T00:00:00Z', deviceId: 'd' });
      expect([await box.waiting!('a', 'wd-g'), await box.waiting!('b', 'wd-g'), await box.waiting!('a', 'wd-x')]).toEqual(['queued', 'gone', 'gone']);
      s.items[0].state = 'sending';
      expect(await box.waiting!('a', 'wd-g')).toBe('queued');
      s.items[0].state = 'needs_sign_in';
      expect(await box.waiting!('a', 'wd-g')).toBe('needs_sign_in');
      broken.on = true; // MB-860: not read is not "not there"
      expect(await box.waiting!('a', 'wd-g')).toBeNull();
    });

    it('a waiting deletion is taken back by its account and id, and only its own confirmation is told', async () => {
      const { mod, s } = fakeOutbox();
      modules.KokonadaOutbox = mod;
      await mod.setEraseToken('a', 't', '2027-01-01T00:00:00.000Z');
      await mod.setSignedIn('a');
      const box = accountServices().outbox!;
      await box.enqueue({ kind: 'account_delete', id: 'i', accountId: 'a', clientAt: '2026-12-01T00:00:00Z', deviceId: 'd' });
      expect([await box.cancel!('b', 'i'), await box.cancel!('a', 'i'), await box.cancel!('a', 'i'), s.items]).toEqual([false, true, false, []]);
      const told = jest.fn();
      const off = box.onDeletionSent!(told);
      emit('outboxSent', { id: 'm', kind: 'moment_delete', result: 'done' });
      emit('outboxSent', { id: 'i', kind: 'account_delete', result: 'needs_sign_in' });
      expect(told).not.toHaveBeenCalled();
      emit('outboxSent', { id: 'i', kind: 'account_delete', result: 'done' });
      expect(told).toHaveBeenCalledTimes(1);
      off();
      emit('outboxSent', { id: 'i', kind: 'account_delete', result: 'done' });
      expect(told).toHaveBeenCalledTimes(1);
      s.confirmed.push('a i');
      expect([await box.deletionConfirmed!('a', 'i'), await box.deletionConfirmed!('a', 'j')]).toEqual([true, false]);
    });

    it('both files of the export are saved with the words of this phone, read only now and handed to native code alone', async () => {
      const calls: unknown[] = [];
      modules.KokonadaExport = {
        save: async (...a: unknown[]) => { calls.push(a); return 'ok'; },
        share: async (...a: unknown[]) => { calls.push(a); return 'ok'; },
      };
      const onPhone = [{ momentId: 'm1', at: '2026-12-20T10:00:00.000Z', words: { read: () => 'יום <ארוך>' } }] as never;
      const d = phoneDevicePort();
      expect(await d.saveExport('h', onPhone)).toBe('ok');
      expect(await d.shareExport('h', onPhone)).toBe('ok');
      const journal = JSON.stringify([{ momentId: 'm1', at: '2026-12-20T10:00:00.000Z', words: 'יום <ארוך>' }]);
      const rows = onPhoneRows([{ momentId: 'm1', at: '2026-12-20T10:00:00.000Z', words: 'יום <ארוך>' }]);
      expect(rows).toContain('יום &lt;ארוך&gt;');
      expect(calls).toEqual([['h', journal, rows], ['h', journal, rows, 'Kokonada']]);
    });

    it.each([['cancelled', 'cancelled'], ['no_space', 'no_space'], ['gone', 'gone'], ['failed', 'failed']])(
      'native %s reads as %s: the sheet never says saved', async (native, port) => {
        modules.KokonadaExport = { save: async () => native, share: async () => native };
        expect(await phoneDevicePort().saveExport('h', [])).toBe(port);
      });
  });

  it.each([[1, '1 KB'], [1023, '1 KB'], [40_960, '40 KB'], [1_048_576, '1 MB'], [1_572_864, '1.5 MB']])('%i bytes read as %s', (n, label) => {
    expect(sizeLabelOf(n)).toBe(label);
  });

  it('a mail app that opens gets the address, the subject and the body, encoded, though Android 11+ says no app can (MB-808)', async () => {
    const d = phoneDevicePort();
    const can = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined as never);
    expect(await d.openMail('a@b.co', 'שלום', 'x y')).toBe(true);
    expect(open).toHaveBeenCalledWith(`mailto:a@b.co?subject=${encodeURIComponent('שלום')}&body=x%20y`);
    can.mockRestore();
  });
});
