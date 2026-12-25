// L2 F6, the root's half: the set plan's sheet is drawn while the playing screen is open too (its link "לבחור סגנונות לסט הבא" asks for it),
// over the screen, leaving the set that plays alone (the sheet edits the plan of the NEXT set).
import React from 'react';
import { act, button } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../../../pages/P3/v3/PlayingScreen';
import { PebbleRoot } from '../PebbleRoot';

const named = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id);

async function playingRoot() {
  const h = await harness();
  await h.toPlaying();
  await h.s().go('playing');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return { h, r };
}

describe('the set plan sheet on the playing screen', () => {
  it('opens over it, and the set goes on: same set, same phase, the screen is still there', async () => {
    const { h, r } = await playingRoot();
    const before = { setId: h.s().set.setId, phase: h.s().set.phase, plan: h.s().set.plan, index: h.s().player.index, playing: h.s().player.playing };
    expect(before.phase).toBe('playing');
    await act(() => h.s().openSheet({ kind: 'setplan' }));
    await flush();
    expect(named(r.root, 'setplan-sheet').length).toBeGreaterThan(0);
    expect(r.root.findAllByType(PlayingScreen)).toHaveLength(1);
    expect(h.s().screen).toBe('playing');
    expect({ setId: h.s().set.setId, phase: h.s().set.phase, plan: h.s().set.plan, index: h.s().player.index, playing: h.s().player.playing }).toEqual(before);
  });
  it('closing it leaves the playing screen and the set as they were', async () => {
    const { h, r } = await playingRoot();
    const setId = h.s().set.setId;
    await act(() => h.s().openSheet({ kind: 'setplan' }));
    await act(() => h.s().closeSheet());
    await flush();
    expect(h.s().sheet).toBeNull();
    expect(h.s().screen).toBe('playing');
    expect(h.s().set.setId).toBe(setId);
    expect(h.s().set.phase).toBe('playing');
    expect(r.root.findAllByType(PlayingScreen)).toHaveLength(1);
  });
  it('saving it changes the next set\'s plan, never the plan of the set that plays', async () => {
    const { h, r } = await playingRoot();
    const playsWith = JSON.stringify(h.s().set.plan);
    await act(() => h.s().openSheet({ kind: 'setplan' }));
    await flush();
    const save = button(r.root, 'לשמור לסט הבא');
    await act(async () => { await save.props.onPress(); });
    await flush();
    expect(JSON.stringify(h.s().set.plan)).toBe(playsWith);
    expect(h.s().set.phase).toBe('playing');
  });
  it('the other screens still draw none of it (the archive, the body)', async () => {
    const { h, r } = await playingRoot();
    for (const screen of ['archive', 'body'] as const) {
      await act(() => h.s().go(screen));
      await act(() => h.s().openSheet({ kind: 'setplan' }));
      expect([h.s().screen, h.s().sheet]).toEqual([screen, { kind: 'setplan' }]); // it was asked for on this screen
      expect(named(r.root, 'setplan-sheet')).toHaveLength(0);
      await act(() => h.s().closeSheet());
    }
  });
});
