// UI-982: a press while the same request is out does nothing. A second "לשתף" opened Android's share twice; a second press on
// the password dialog sent the password twice, and two wrong ones lock the account sooner.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GlassButton, PrimaryButton } from '../../../../app/ui/primitives';
import { Field } from '../../../../app/ui/forms';
import { ExpAuthDialog, ExpSheet } from '../ExportSheets';

const primary = (root: any) => root.findAllByType(PrimaryButton)[0];
const share = (root: any) => root.findAllByType(GlassButton).filter((b: any) => b.props.testID === 'exp-share')[0];
const never = () => new Promise<never>(() => undefined);

describe('one request at a time', () => {
  // LOOK-3 11: "save on the phone" is the solid one now and "share" the glass one, so it is the glass one that stands off while its request is out.
  it('the ready export\'s share: a second press while the first is out is ignored, and the button stands off', async () => {
    const h = await harness();
    // Opened first: opening the export sheet drops a copy whose 24 hours are not known to run (expireExport).
    h.s().openSheet({ kind: 'exp' } as never);
    h.store.setState({ exportView: { phase: 'ready', handle: 'x', sizeLabel: '1 MB' } } as never);
    const out = jest.spyOn(h.s(), 'shareExport').mockImplementation(never as never);
    const r = await h.mount(<ExpSheet />);
    await act(async () => { share(r.root).props.onPress(); });
    await act(async () => { share(r.root).props.onPress(); });
    expect(out).toHaveBeenCalledTimes(1);
    expect(share(r.root).props.disabled).toBe(true);
    expect(primary(r.root).props.disabled).toBe(true); // nor can the save start meanwhile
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
