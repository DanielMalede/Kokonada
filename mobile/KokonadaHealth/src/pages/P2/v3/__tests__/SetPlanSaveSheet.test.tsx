// C-9 (resilience review of the screens): saving the plan answers late. If the sheet was closed and another opened meanwhile, the
// answer closes nothing of the other's; a failure that arrives after the sheet is gone is told by a toast.
import React from 'react';
import { act, press } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SetPlanSheet } from '../BoardSheets';

async function slowSave(failing: boolean) {
  const h = await harness();
  if (failing) h.srv.failPlanPut = true;
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  const http = h.srv.http as { request: (...a: any[]) => Promise<unknown> };
  const real = http.request.bind(http);
  http.request = async (method: string, path: string, ...rest: unknown[]) => {
    if (method === 'PUT' && path === '/api/plan/next') await gate;
    return real(method, path, ...rest);
  };
  h.s().openSheet({ kind: 'setplan' });
  const r = await h.mount(<SetPlanSheet />);
  await press(r.root, 'לשמור לסט הבא');
  return { h, r, release };
}

describe('saving the plan, answered late', () => {
  it('another sheet opened meanwhile stays open when the save succeeds', async () => {
    const { h, release } = await slowSave(false);
    await act(() => { h.s().closeSheet(); h.s().openSheet({ kind: 'pick' }); });
    await act(async () => { release(); await flush(); });
    expect(h.s().sheet).toEqual({ kind: 'pick' });
  });
  it('the sheet itself still closes on success', async () => {
    const { h, release } = await slowSave(false);
    await act(async () => { release(); await flush(); });
    expect(h.s().sheet).toBeNull();
  });
  it('a failure that comes after the sheet is gone is said by a toast', async () => {
    const { h, release } = await slowSave(true);
    await act(() => { h.s().closeSheet(); });
    await act(async () => { release(); await flush(); });
    expect(h.s().toast?.key).toBe('plan.notSaved');
  });
  it('a failure while the sheet is open is said on the sheet, not by a toast', async () => {
    const { h, release } = await slowSave(true);
    await act(async () => { release(); await flush(); });
    expect(h.s().sheet).toEqual({ kind: 'setplan' });
    expect(h.s().toast?.key).not.toBe('plan.notSaved');
  });
});
