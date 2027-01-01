// UI-988: the password change and the phone's confirmation run once per press-while-out; a change that throws says the
// server failed and the button is free again.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PrimaryButton } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { BioSheet, PwChgSheet } from '../StepUpSheets';

const never = () => new Promise<never>(() => undefined);
const primary = (root: any) => root.findAllByType(PrimaryButton)[0];
const typeIn = async (root: any, id: string, v: string) => {
  const f = root.findAll((n: any) => n.props.testID === id && typeof n.props.onChangeText === 'function')[0];
  await act(async () => { f.props.onChangeText(v); });
};

describe('step-up sheets: one request at a time', () => {
  it('password change: two taps in one frame send once', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pwchg' } as never);
    const chg = jest.spyOn(h.s(), 'changePassword').mockImplementation(never as never);
    const r = await h.mount(<PwChgSheet />);
    await typeIn(r.root, 'pw-current', 'old-secret');
    await typeIn(r.root, 'pw-new', 'new-secret-long');
    const b = primary(r.root);
    await act(async () => { b.props.onPress(); b.props.onPress(); });
    expect(chg).toHaveBeenCalledTimes(1);
  });
  it('password change that throws: the server error, and the button not busy', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pwchg' } as never);
    jest.spyOn(h.s(), 'changePassword').mockRejectedValue(new Error('x'));
    const r = await h.mount(<PwChgSheet />);
    await typeIn(r.root, 'pw-current', 'old-secret');
    await typeIn(r.root, 'pw-new', 'new-secret-long');
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(texts(r.root)).toContain(t('e.err.server', 'he'));
    expect(primary(r.root).props.busy).toBe(false);
  });
  it('the phone\'s confirmation: "try again" twice asks once', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'bio', for: 'unlock' } as never);
    const confirm = jest.spyOn(h.s(), 'confirmDevice').mockImplementation(never as never);
    const r = await h.mount(<BioSheet reason="unlock" />);
    await act(async () => { primary(r.root).props.onPress(); });
    await act(async () => { primary(r.root).props.onPress(); });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(primary(r.root).props.busy).toBe(true);
  });
});
