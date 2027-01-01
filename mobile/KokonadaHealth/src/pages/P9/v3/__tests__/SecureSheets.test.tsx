// MB-846 (SP-17, contract N-03): the sheets that hold a code, a password or an address are hidden from recents, a recording and a
// cast while they stand, and the phone is released when they go. A sheet is drawn in the activity's own window, so its flag covers it.
import React from 'react';
import { accountMount, act } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { Secure } from '../../../../native';
import { EmChgSheet, PwChgSheet, StepUpSheet } from '../StepUpSheets';
import { GLinkSheet, GUnlinkDialog } from '../GoogleLinkSheets';
import { DelDialog } from '../DeleteSheets';
import { ExpAuthDialog } from '../ExportSheets';

it.each([
  ['the code', StepUpSheet], ['the password change', PwChgSheet], ['the address change', EmChgSheet],
  ['adding Google', GLinkSheet], ['taking Google off', GUnlinkDialog],
  ['deleting the account', DelDialog], ['the password before a copy', ExpAuthDialog], // MB-855: they open outside the vault too
] as Array<[string, React.ComponentType]>)('%s: secure while shown, released after', async (_n, Sheet) => {
  const on = jest.spyOn(Secure, 'setSecure');
  const h = await accountMount({ emailAccounts: true });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null, googleLinked: true });
  h.store.setState({ stepUp: { action: 'password', sent: true, sendErr: null, err: null, busy: false } });
  const r = await h.mount(<Sheet />);
  expect(on).toHaveBeenLastCalledWith(true);
  await act(() => r.unmount());
  expect(on).toHaveBeenLastCalledWith(false);
  on.mockRestore();
});
