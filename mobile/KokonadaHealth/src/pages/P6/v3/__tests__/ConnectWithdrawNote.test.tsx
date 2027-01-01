// While a withdrawal of the consent is on its way, the connect screen says when connecting is possible again and offers no way to connect
// Health Connect or the strap (prototype L1372: the note under the body-data label, the buttons taken out).
import React from 'react';
import { accountMount, act } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { ConnectScreen } from '../ConnectScreen';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');

describe('the connect screen while a withdrawal is on its way', () => {
  it('shows the note and no Health Connect or strap button; the music row is untouched', async () => {
    const h = await accountMount();
    const r = await h.mount(<ConnectScreen />);
    expect(byTestId(r.root, 'connect-hc').length + byTestId(r.root, 'connect-strap').length).toBeGreaterThan(0);
    expect(texts(r.root)).not.toContain(he('connect.afterWd'));
    await act(() => h.store.setState({ withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00.000Z' }));
    expect(texts(r.root)).toContain(he('connect.afterWd'));
    expect(texts(r.root)).toContain('אפשר לחבר שוב אחרי שביטול ההסכמה יושלם.');
    expect(byTestId(r.root, 'connect-hc')).toHaveLength(0);
    expect(byTestId(r.root, 'connect-strap')).toHaveLength(0);
    expect(byTestId(r.root, 'connect-spotify').length + (texts(r.root).includes(t('connect.sp.on', 'he')) ? 1 : 0)).toBe(1);
  });
});
