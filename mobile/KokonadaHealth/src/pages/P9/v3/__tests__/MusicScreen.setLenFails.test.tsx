// The set length on the music settings (prototype line 594) saves by itself, so a save the server refuses has to be said: without
// the toast the control springs back to the old length and nobody knows why.
import React from 'react';
import { act, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { MusicScreen } from '../MusicScreen';

async function open() {
  const h = await harness();
  const r = await h.mount(<MusicScreen />);
  await flush();
  const choose = async (min: number) => { await act(() => byTestId(r.root, `music-setlen-seg.${min}`)[0].props.onPress()); await flush(); };
  return { h, choose };
}

it('a length the server did not save is said in a toast, and the plan keeps the old one', async () => {
  const { h, choose } = await open();
  expect(h.s().nextPlan?.persistent.setLenMin).toBe(40);
  h.srv.failPlanPut = true;
  await choose(60);
  expect(h.s().toast?.key).toBe('plan.notSaved');
  expect(h.s().nextPlan?.persistent.setLenMin).toBe(40);
});

it('a length that was saved is in the plan, with no such toast', async () => {
  const { h, choose } = await open();
  await choose(60);
  expect(h.srv.nextPlan.persistent.setLenMin).toBe(60);
  expect(h.s().nextPlan?.persistent.setLenMin).toBe(60);
  expect(h.s().toast?.key).not.toBe('plan.notSaved');
});
