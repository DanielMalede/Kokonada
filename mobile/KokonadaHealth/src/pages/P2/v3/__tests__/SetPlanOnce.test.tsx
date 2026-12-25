// UI-992: two taps on "לשמור לסט הבא" in one frame write the plan once (counted on the fake server's PUTs); a save that throws
// says it was not saved.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PrimaryButton } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { SetPlanSheet } from '../BoardSheets';

describe('saving the plan: once per frame', () => {
  it('two taps in one frame: one PUT', async () => {
    const h = await harness();
    let puts = 0;
    const http = h.srv.http as { request: (...a: any[]) => Promise<unknown> };
    const real = http.request.bind(http);
    http.request = async (method: string, path: string, ...rest: unknown[]) => {
      if (method === 'PUT' && path === '/api/plan/next') puts += 1;
      return real(method, path, ...rest);
    };
    h.s().openSheet({ kind: 'setplan' });
    const r = await h.mount(<SetPlanSheet />);
    const b = r.root.findAllByType(PrimaryButton)[0];
    await act(async () => { b.props.onPress(); b.props.onPress(); });
    await flush();
    expect(puts).toBe(1);
  });
  it('a save that throws: "not saved", and the button is free', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'setplan' });
    jest.spyOn(h.s(), 'editPlan').mockRejectedValue(new Error('x'));
    const r = await h.mount(<SetPlanSheet />);
    await act(async () => { r.root.findAllByType(PrimaryButton)[0].props.onPress(); });
    await flush();
    expect(texts(r.root)).toContain(t('plan.notSaved', 'he'));
    expect(r.root.findAllByType(PrimaryButton)[0].props.busy).toBe(false);
  });
});
