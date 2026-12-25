// UI-982: a press while the same request is out does nothing. A second "לשתף" opened Android's share twice; a second press on
// the password dialog sent the password twice, and two wrong ones lock the account sooner.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PrimaryButton } from '../../../../app/ui/primitives';
import { Field } from '../../../../app/ui/forms';
import { ExpAuthDialog, ExpSheet } from '../ExportSheets';

const primary = (root: any) => root.findAllByType(PrimaryButton)[0];
const never = () => new Promise<never>(() => undefined);

describe('one request at a time', () => {
  it('the ready export\'s share: a second press while the first is out is ignored, and the button says busy', async () => {
    const h = await harness();
    h.store.setState({ exportView: { phase: 'ready', handle: 'x', sizeLabel: '1 MB' } } as never);
    h.s().openSheet({ kind: 'exp' } as never);
    const share = jest.spyOn(h.s(), 'shareExport').mockImplementation(never as never);
    const r = await h.mount(<ExpSheet />);
    await act(async () => { primary(r.root).props.onPress(); });
    await act(async () => { primary(r.root).props.onPress(); });
    expect(share).toHaveBeenCalledTimes(1);
    expect(primary(r.root).props.busy).toBe(true);
  });
  it('the password dialog: a second press while the first is out is ignored', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'expauth', then: 'export' } as never);
    const exp = jest.spyOn(h.s(), 'exportAll').mockImplementation(never as never);
    const r = await h.mount(<ExpAuthDialog then="export" />);
    const field = r.root.findAll((n: any) => n.props.testID === 'expauth-password' && typeof n.props.onChangeText === 'function')[0];
    await act(async () => { field.props.onChangeText('secret-pw'); });
    await act(async () => { primary(r.root).props.onPress(); });
    await act(async () => { primary(r.root).props.onPress(); });
    expect(exp).toHaveBeenCalledTimes(1);
  });
  it('the password dialog: a request that throws says the export failed', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'expauth', then: 'export' } as never);
    jest.spyOn(h.s(), 'exportAll').mockRejectedValue(new Error('net'));
    const r = await h.mount(<ExpAuthDialog then="export" />);
    const field = r.root.findAll((n: any) => n.props.testID === 'expauth-password' && typeof n.props.onChangeText === 'function')[0];
    await act(async () => { field.props.onChangeText('secret-pw'); });
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field)[0].props.error).toBe('הקובץ לא הוכן כי החיבור נותק. שום דבר לא נשמר בטלפון.');
    expect(primary(r.root).props.busy).toBe(false);
  });
});
