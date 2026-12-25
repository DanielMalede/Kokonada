// While a withdrawal is on its way the consent screen cannot be agreed to: "לאשר" is off, and a line says when connecting is possible again
// (prototype L1372, `V.consent`). "לא, תודה" stays.
import React from 'react';
import { act, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ConsentScreen } from '../ConsentScreen';
import { t } from '../../../../i18n/v3/t';

describe('the consent screen while a withdrawal is on its way', () => {
  it('the agree button is disabled and the line says when it can be given again', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    const yes = () => byTestId(r.root, 'consent-choice').find((b) => b.props.accessibilityLabel === t('consent.yes', 'he'))!;
    expect(yes().props.disabled).toBeFalsy();
    expect(texts(r.root)).not.toContain(t('connect.afterWd', 'he'));
    await act(() => h.store.setState({ withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00.000Z' }));
    expect(yes().props.disabled).toBe(true);
    expect(texts(r.root)).toContain(t('connect.afterWd', 'he'));
    expect(byTestId(r.root, 'consent-choice').find((b) => b.props.accessibilityLabel === t('consent.no', 'he'))!.props.disabled).toBeFalsy();
  });
});
