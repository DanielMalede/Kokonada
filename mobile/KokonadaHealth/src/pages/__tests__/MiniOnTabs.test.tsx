// The mini player is drawn on the body and archive tabs as well as on the board while a set plays (prototype L560, L563, L577: `${MINI()}${TAB()}`
// on the screens that sit on the tab bar), so a set can be reached from every tab. The scroll gets room under its last card so the
// mini player never covers it; with no set nothing is drawn and no room is left.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../app/ui/__tests__/__fixtures__/harness';
import { PEBBLE } from '../../design/pg/tokens/pebble.generated';
import { BodyScreen } from '../P7/v3/BodyScreen';
import { ArchiveScreen } from '../P8/v3/ArchiveScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

async function setPlaying(h: Awaited<ReturnType<typeof harness>>) {
  const st = h.s();
  await act(async () => {
    h.store.setState({ set: { ...st.set, phase: 'playing' }, tracks: [{ uri: 'u1', title: 'Slow Water', artist: 'Mira Lund', art: null }], player: { ...st.player, index: 0, playing: true } } as never);
  });
}

describe.each([
  ['body', () => <BodyScreen />, { granted: false }],
  ['body with data connected', () => <BodyScreen />, { granted: true }],
  ['archive', () => <ArchiveScreen />, { granted: true }],
] as const)('the mini player on %s', (_name, screen, opts) => {
  it('while a set plays: the mini player with the track, above the tab bar, and room under the last card', async () => {
    const h = await harness(opts);
    const r = await h.mount(screen());
    await flush();
    expect(host(r.root, 'mini')).toHaveLength(0);
    expect(host(r.root, 'mini-room')).toHaveLength(0);
    await setPlaying(h);
    expect(host(r.root, 'mini')).toHaveLength(1);
    expect(texts(r.root)).toContain('Slow Water');
    expect(StyleSheet.flatten(host(r.root, 'mini')[0].props.style)).toMatchObject({ bottom: PEBBLE.layout.miniPlayer.bottomDp });
    const room = StyleSheet.flatten(host(r.root, 'mini-room')[0].props.style);
    expect(room.height).toBeGreaterThan(0);
  });

  it('after the set ends the mini player and its room are gone', async () => {
    const h = await harness(opts);
    const r = await h.mount(screen());
    await flush();
    await setPlaying(h);
    await act(async () => { h.store.setState({ set: { ...h.s().set, phase: 'ended' } } as never); });
    expect(host(r.root, 'mini')).toHaveLength(0);
    expect(host(r.root, 'mini-room')).toHaveLength(0);
  });
});
