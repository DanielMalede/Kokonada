// The mini player is drawn on the body and archive tabs as well as on the board while a set plays (prototype L560, L563, L577: `${MINI()}${TAB()}`
// on the screens that sit on the tab bar), so a set can be reached from every tab (and, after it ended, the line "הסט הסתיים" stays there: F13). The list fades out and ends over it (L104-105), so the
// mini player never covers its last card; with no set nothing is drawn and the list keeps its own end.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../app/ui/__tests__/__fixtures__/harness';
import { GlassScrollView } from '../../design/pg/glass/GlassScrollView';
import { PEBBLE } from '../../design/pg/tokens/pebble.generated';
import { BodyScreen } from '../P7/v3/BodyScreen';
import { ArchiveScreen } from '../P8/v3/ArchiveScreen';

/** How far above the bottom the list ends, and the height it fades over. */
const end = (root: any) => { const { style, fadeBottom } = root.findByType(GlassScrollView).props; return [StyleSheet.flatten(style).marginBottom, fadeBottom]; };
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
  it('while a set plays: the mini player with the track, above the tab bar, and the list ends over it', async () => {
    const h = await harness(opts);
    const r = await h.mount(screen());
    await flush();
    expect(host(r.root, 'mini')).toHaveLength(0);
    expect(end(r.root)).not.toEqual([156, 64]);
    await setPlaying(h);
    expect(host(r.root, 'mini')).toHaveLength(1);
    expect(texts(r.root)).toContain('Slow Water');
    expect(StyleSheet.flatten(host(r.root, 'mini')[0].props.style)).toMatchObject({ bottom: PEBBLE.layout.miniPlayer.bottomDp });
    expect(end(r.root)).toEqual([156, 64]);
  });

  // L2 F13: prototype MINI :440 + MST :928 keep the player after SETEND ("הסט הסתיים"); it used to be gone here. It leaves with the set
  // itself (a new moment, a reset), and the list ends over it as long as it stands.
  it('after the set ends the mini player stays with "הסט הסתיים", and the list still ends over it', async () => {
    const h = await harness(opts);
    const r = await h.mount(screen());
    await flush();
    await setPlaying(h);
    await act(async () => { h.store.setState({ set: { ...h.s().set, phase: 'ended' } } as never); });
    expect(host(r.root, 'mini')).toHaveLength(1);
    expect(texts(r.root)).toContain('הסט הסתיים');
    expect(end(r.root)).toEqual([156, 64]);
  });

  it('with the set gone (idle) the mini player is gone and the list has its own end back', async () => {
    const h = await harness(opts);
    const r = await h.mount(screen());
    await flush();
    const own = end(r.root);
    await setPlaying(h);
    expect(host(r.root, 'mini')).toHaveLength(1);
    await act(async () => { h.store.setState({ set: { ...h.s().set, phase: 'idle' } } as never); });
    expect(host(r.root, 'mini')).toHaveLength(0);
    expect(own).not.toEqual([156, 64]);
    expect(end(r.root)).toEqual(own);
  });
});
