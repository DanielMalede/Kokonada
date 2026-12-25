// The update screen at the root (version lane, prototype V.update): with the store's `update` set the update screen takes the
// place of the screen (as the down screen does), without the tab bar or the avatar; behind the Kokonada lock nothing of it is drawn.
import React from 'react';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { UpdateScreen } from '../../../pages/P13/v3/UpdateScreen';
import { SessionScreen } from '../../../pages/P2/v3/SessionScreen';
import { ArchiveScreen } from '../../../pages/P8/v3/ArchiveScreen';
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
  // L1 F2: the update screen is a screen of its own, as the down screen is: nothing of the board is drawn behind its words, so
  // nothing sits under them and TalkBack has nothing behind to read.
  it('replaces the screen: no board node is drawn, and none is read', async () => {
    const { r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' } });
    expect(r.root.findAllByType(SessionScreen)).toHaveLength(0);
    for (const id of ['session', 'board-top', 'board-head', 'board-actions', 'session-pick', 'rim-row', 'pebble-word', 'screen-footer']) {
      expect(r.root.findAll((n: any) => n.props.testID === id)).toHaveLength(0);
    }
  });
  it('replaces any screen, not only the board', async () => {
    const h = await harness();
    h.s().go('archive');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => h.store.setState({ update: { need: '2.0.0', have: '1.0.0' } } as never));
    expect(r.root.findAllByType(ArchiveScreen)).toHaveLength(0);
    expect(r.root.findAllByType(UpdateScreen)).toHaveLength(1);
  });
  it('a board sheet that was open when the update came is not drawn over it', async () => {
    const { h, r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' } });
    await act(() => h.s().openSheet({ kind: 'pick' }));
    expect(r.root.findAll((n: any) => n.props.testID === 'pick-sheet')).toHaveLength(0);
  });
  it('a toast still stands over the update screen', async () => {
    const { h, r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' } });
    await act(() => h.s().showToast('gen.cancelled'));
    expect(r.root.findAll((n: any) => n.props.testID === 'toast').length).toBeGreaterThan(0);
    expect(r.root.findAllByType(UpdateScreen)).toHaveLength(1);
  });
  it('once the update is gone, the board is back', async () => {
    const { h, r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' } });
    await act(() => h.store.setState({ update: null } as never));
    expect(r.root.findAllByType(SessionScreen)).toHaveLength(1);
  });
  it('behind the lock nothing of it is drawn', async () => {
    const { r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' }, locked: true });
    expect(r.root.findAllByType(UpdateScreen)).toHaveLength(0);
  });
});
