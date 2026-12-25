// UI-983: the rights sheet's copy, the AI-sentence report and the app lock's "open" each start one request; a second press while
// it is out does nothing (two exports, two reports, two fingerprint prompts before).
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GlassButton, PrimaryButton } from '../../../../app/ui/primitives';
import { AiReportSheet, RightsSheet } from '../SupportSheets';
import { AppLockScreen } from '../LockScreens';
import { Row } from '../kit';
import { t } from '../../../../i18n/v3/t';

const never = () => new Promise<never>(() => undefined);
const twice = async (fn: () => void) => { await act(async () => { fn(); }); await act(async () => { fn(); }); };

describe('one press, one request', () => {
  it('rights: "a copy of my data" exports once', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'rights' } as never);
    const exp = jest.spyOn(h.s(), 'exportAll').mockImplementation(never as never);
    const r = await h.mount(<RightsSheet />);
    const copy = r.root.findAllByType(Row).filter((n: any) => n.props.title === t('rights.copy', 'he'))[0];
    await twice(() => copy.props.onPress());
    expect(exp).toHaveBeenCalledTimes(1);
  });
  it('the AI sentence report sends once, and its button says busy', async () => {
    const h = await harness();
    const report = jest.spyOn(h.s(), 'reportSentence').mockImplementation(never as never);
    const r = await h.mount(<AiReportSheet sentence="s" momentId="m1" sentenceKey="rcpt.head.auto" />);
    await act(async () => { r.root.findAllByType(GlassButton)[0].props.onPress(); });
    await twice(() => r.root.findAllByType(PrimaryButton)[0].props.onPress());
    expect(report).toHaveBeenCalledTimes(1);
    expect(r.root.findAllByType(PrimaryButton)[0].props.busy).toBe(true);
  });
  it('the app lock asks the phone once', async () => {
    const h = await harness();
    const confirm = jest.spyOn(h.s(), 'confirmDevice').mockImplementation(never as never);
    const r = await h.mount(<AppLockScreen />);
    await twice(() => r.root.findAllByType(PrimaryButton)[0].props.onPress());
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(r.root.findAllByType(PrimaryButton)[0].props.busy).toBe(true);
  });
});
