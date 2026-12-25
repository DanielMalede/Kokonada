// The update screen at the root (version lane, prototype V.update): with the store's `update` set the update screen takes the
// place of the screen (as the down screen does), without the tab bar or the avatar; behind the Kokonada lock nothing of it is drawn.
import React from 'react';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { UpdateScreen } from '../../../pages/P13/v3/UpdateScreen';
import { SessionScreen } from '../../../pages/P2/v3/SessionScreen';
import { ArchiveScreen } from '../../../pages/P8/v3/ArchiveScreen';
import { StyleSheet } from 'react-native';
import { rgbaString } from '../../../design/pg/color/colour';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { PrimaryButton, PrimaryScope } from '../../../design/pg/components/Buttons';
import { UpdateOverlay } from '../../../pages/P13/v3/UpdateOverlay';
import { PebbleRoot } from '../PebbleRoot';

/** The fill of each solid (primary) button, by its host node: a testID also sits on the component that draws it. */
const fillsOf = (root: any, ...ids: string[]) => root.findAll((n: any) => typeof n.type === 'string' && ids.includes(n.props.testID)).map((n: any) => StyleSheet.flatten(n.props.style)?.backgroundColor);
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
  // UI-1143 (the lab's UI-910): a board with a point has its own primary button. The update screen has one too and stands over it
  // in the same surface scope, so the debug app threw and a release drew "update" as a plain glass button. The overlay has a
  // scope of its own: the update button is the primary, whatever else the surface holds, and nothing throws.
  it('over a board with a point the update button is the primary (ivory), and nothing throws', async () => {
    const h = await harness();
    h.s().go('session');
    h.s().tapPlate({ x: 0.3, y: -0.4 });
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => h.store.setState({ update: { need: '2.0.0', have: '1.0.0' } } as never));
    const ivory = rgbaString(PEBBLE.themes.night.primary.fill);
    expect(fillsOf(r.root, 'primary.visual')).toEqual([ivory]);
  });
  it('the overlay\'s scope is its own: a primary elsewhere in the surface does not take its slot', async () => {
    const h = await harness();
    h.s().go('session');
    await act(() => h.store.setState({ update: { need: '2.0.0', have: '1.0.0' } } as never));
    // As the root draws it (PebbleRoot): the overlay in its own scope, inside the surface's.
    const r = await h.mount(<PrimaryScope><PrimaryButton label="x" onPress={() => undefined} testID="other" /><PrimaryScope><UpdateOverlay /></PrimaryScope></PrimaryScope>);
    await flush();
    const ivory = rgbaString(PEBBLE.themes.night.primary.fill);
    expect(fillsOf(r.root, 'primary.visual', 'other.visual')).toEqual([ivory, ivory]);
  });
  it('behind the lock nothing of it is drawn', async () => {
    const { r } = await mountWith({ update: { need: '2.0.0', have: '1.0.0' }, locked: true });
    expect(r.root.findAllByType(UpdateScreen)).toHaveLength(0);
  });
});
