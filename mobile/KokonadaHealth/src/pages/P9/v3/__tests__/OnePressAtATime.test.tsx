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
import { accountMount } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { button, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';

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
  // MB-828: the phone holds one question; a second one while its prompt is up is answered "error" (OneQuestion.kt).
  it.each([['exp', 'exp.go', 'exp.fail'], ['del', 'del.go', 'del.failed']] as const)('%s: two presses ask the phone once, and nothing says "failed" under the prompt', async (kind, go, failed) => {
    const h = await accountMount({ signedIn: 'uA' });
    h.lock.can = 'ok';
    let asked = 0;
    h.lock.authenticate = async () => { asked += 1; return asked === 1 ? never() : 'error'; };
    h.s().openSheet({ kind });
    const r = await h.mount(<></>);
    const press = button(r.root, t(go, 'he')).props.onPress; // the deletion's dialog is busy from the first press and has no button for a second (RA-14)
    await twice(press);
    expect(asked).toBe(1);
    expect(texts(r.root)).not.toContain(t(failed, 'he'));
  });
});
