import React from 'react';
import { accountMount, act } from '../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../app/ui/__tests__/__fixtures__/rt';
import { t } from '../i18n/v3/t';
import { whenText } from '../i18n/v3/format';
import { DocScreen } from '../pages/P9/v3/DocScreen';

it('a withdrawal made offline is dated by when it was asked, never by its grant id', async () => {
  const h = await accountMount({ signedIn: true });
  await act(() => h.store.setState({ grantId: '65f0a1b2c3d4e5f6a7b8c9d0' }));
  h.s().setOnline(false);
  await act(async () => { await h.s().withdrawConsent(); });
  expect(h.s().withdrawPending).toBe('65f0a1b2c3d4e5f6a7b8c9d0');
  const at = h.s().withdrawSince;
  expect(at).not.toBeNull();
  h.s().openDoc('what');
  const r = await h.mount(<DocScreen />);
  expect(texts(r.root)).toContain(t('doc.what.pending', 'he', { at: whenText(at!, 'he') }));
});
