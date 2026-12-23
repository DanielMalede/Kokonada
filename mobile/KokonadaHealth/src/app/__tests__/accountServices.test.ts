// The production account services: the flag is off, the facades cannot unlock or queue, and the phone's side doors
// say "unsupported" instead of pretending.
import { Linking } from 'react-native';
import { accountServices, phoneDevicePort } from '../accountServices';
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
    expect(s.outbox!.cancel).toBeUndefined();
  });

  it('the phone door: no mail app is false, copying and saving are unsupported, and the details carry no personal data', async () => {
    const d = phoneDevicePort();
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValueOnce(false);
    expect(await d.openMail('a@b.co', 's', 'b')).toBe(false);
    expect(await d.copy('x')).toBe(false);
    expect(await d.saveCard({ momentId: 'm', word: null, date: null })).toBe('unsupported');
    expect(await d.saveExport('h', [])).toBe('unsupported');
    expect(d.supportDetails()).toMatch(/^Kokonada .+ · Android /);
  });

  it('a mail app that opens gets the address, the subject and the body, encoded', async () => {
    const d = phoneDevicePort();
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValueOnce(true);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined as never);
    expect(await d.openMail('a@b.co', 'שלום', 'x y')).toBe(true);
    expect(open).toHaveBeenCalledWith(`mailto:a@b.co?subject=${encodeURIComponent('שלום')}&body=x%20y`);
  });
});
