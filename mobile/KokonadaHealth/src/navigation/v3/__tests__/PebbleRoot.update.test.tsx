// The update screen at the root (version lane, prototype V.update): with the store's `update` set the overlay stands over the
// screen, without the tab bar or the avatar; behind the Kokonada lock nothing of it is drawn.
import React from 'react';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { UpdateScreen } from '../../../pages/P13/v3/UpdateScreen';
import { PebbleRoot } from '../PebbleRoot';

const tabs = (root: any) => root.findAll((n: any) => n.props.testID === 'tabs');
async function mountWith(state: Record<string, unknown>) {
  const h = await harness();
  h.s().go('session');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  await act(() => h.store.setState(state as never));
  return { h, r };
}

describe('the update screen at the root', () => {
  it('with an update needed: the overlay is drawn, the tab bar is not', async () => {
    const { r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' } });
    expect(r.root.findAllByType(UpdateScreen)).toHaveLength(1);
    expect(tabs(r.root)).toHaveLength(0);
  });
  it('behind the lock nothing of it is drawn', async () => {
    const { r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' }, locked: true });
    expect(r.root.findAllByType(UpdateScreen)).toHaveLength(0);
  });
});
