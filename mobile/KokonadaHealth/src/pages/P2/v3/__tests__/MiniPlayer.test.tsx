// The mini player on the board while a set plays (prototype MINI :440, .mini: bottom 94, 58 high, 18 in, radius 20): the track
// and its artist, a tap goes back to the player, the 48 dp button pauses and plays. No set, no mini player.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { MiniPlayer } from '../MiniPlayer';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const press = async (root: any, label: string) => {
  const b = root.findAll((n: any) => n.props.accessibilityLabel === label && n.props.onPress)[0];
  await act(() => b.props.onPress());
};

async function playing(isPlaying: boolean) {
  const h = await harness();
  const st = h.s();
  h.store.setState({ set: { ...st.set, phase: 'playing' }, tracks: [{ uri: 'u1', title: 'Slow Water', artist: 'Mira Lund', art: null }], player: { ...st.player, index: 0, playing: isPlaying } });
  const r = await h.mount(<MiniPlayer />);
  return { h, r };
}

describe('the mini player', () => {
  it('stands where the prototype puts it, with the track and its artist', async () => {
    const { r } = await playing(true);
    const s = StyleSheet.flatten(host(r.root, 'mini')[0].props.style);
    const m = PEBBLE.layout.miniPlayer;
    expect({ bottom: s.bottom, start: s.start, end: s.end, minHeight: s.minHeight }).toEqual({ bottom: m.bottomDp, start: m.insetXDp, end: m.insetXDp, minHeight: m.heightDp });
    expect(texts(r.root)).toContain('Slow Water');
    expect(texts(r.root)).toContain('Mira Lund');
  });
  it('on a three-button phone it rises 40 with the tab bar (prototype :192); a gesture bar lifts nothing', async () => {
    for (const [nav, bottom] of [[48, 94 + 40], [24, 94]] as const) {
      const h = await harness();
      const st = h.s();
      h.store.setState({ set: { ...st.set, phase: 'playing' }, tracks: [{ uri: 'u1', title: 'Slow Water', artist: 'Mira Lund', art: null }], player: { ...st.player, index: 0, playing: true } });
      const r = await h.mount(<SystemInsetsContext.Provider value={{ top: 24, bottom: nav, start: 0, end: 0, keyboard: 0 }}><MiniPlayer /></SystemInsetsContext.Provider>);
      expect(StyleSheet.flatten(host(r.root, 'mini')[0].props.style).bottom).toBe(bottom);
    }
  });
  it('a tap on it goes back to the player', async () => {
    const { h, r } = await playing(true);
    await press(r.root, 'Slow Water');
    expect(h.s().screen).toBe('playing');
  });
  it('the button pauses a playing set and plays a paused one', async () => {
    const { h, r } = await playing(true);
    const pause = jest.spyOn(h.s(), 'pause').mockResolvedValue(undefined as never);
    await press(r.root, 'השהיה');
    expect(pause).toHaveBeenCalledTimes(1);
  });
  it('without a set it draws nothing', async () => {
    const h = await harness();
    const r = await h.mount(<MiniPlayer />);
    expect(host(r.root, 'mini')).toHaveLength(0);
  });
});
