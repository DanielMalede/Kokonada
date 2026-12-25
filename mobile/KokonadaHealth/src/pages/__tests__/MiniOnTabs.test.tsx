// The mini player is drawn on the body and archive tabs as well as on the board while a set plays (prototype L560, L563, L577: `${MINI()}${TAB()}`
// on the screens that sit on the tab bar), so a set can be reached from every tab (and, after it ended, the line "הסט הסתיים" stays there: F13). The list fades out and ends over it (L104-105), so the
// mini player never covers its last card; with no set nothing is drawn and the list keeps its own end.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, phone, texts } from '../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../app/ui/__tests__/__fixtures__/harness';
import { GlassScrollView } from '../../design/pg/glass/GlassScrollView';
import { PEBBLE } from '../../design/pg/tokens/pebble.generated';
import { layout } from '../../app/theme/pebble';
import { BODY_FADE } from '../P7/v3/metrics';
import { BodyScreen } from '../P7/v3/BodyScreen';
import { ArchiveScreen } from '../P8/v3/ArchiveScreen';

/** How far above the bottom the list ends, and the height it fades over. The body's head is fixed at normal text and only the block
 *  under it scrolls (L550-L554), so there the page around the list is what ends higher. */
const end = (root: any) => {
  const list = root.findByType(GlassScrollView);
  const { style, fadeBottom, testID } = list.props;
  if (testID !== 'body-scroll') return [StyleSheet.flatten(style).marginBottom, fadeBottom];
  let page = list.parent;
  while (typeof page.type !== 'string' || StyleSheet.flatten(page.props.style)?.paddingBottom === undefined) page = page.parent;
  return [StyleSheet.flatten(page.props.style).paddingBottom, fadeBottom];
};
/** A page that scrolls as one is masked: clear to 156, whole from 220 (L104-105). */
const MASKED = [156, 64];
/** The body's block ends whole over the mini player, a gap above its top edge, with its own 28 of fade (L554). */
const M = PEBBLE.layout.miniPlayer;
const BLOCK = [M.bottomDp + M.heightDp + layout.gap, BODY_FADE];
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

async function setPlaying(h: Awaited<ReturnType<typeof harness>>) {
  const st = h.s();
  await act(async () => {
    h.store.setState({ set: { ...st.set, phase: 'playing' }, tracks: [{ uri: 'u1', title: 'Slow Water', artist: 'Mira Lund', art: null }], player: { ...st.player, index: 0, playing: true } } as never);
  });
}

describe.each([
  ['body', () => <BodyScreen />, { granted: false }, 1, BLOCK],
  ['body with data connected', () => <BodyScreen />, { granted: true }, 1, BLOCK],
  ['body at 200%', () => <BodyScreen />, { granted: false }, 2, MASKED],
  ['body with data connected at 200%', () => <BodyScreen />, { granted: true }, 2, MASKED],
  ['archive', () => <ArchiveScreen />, { granted: true }, 1, MASKED],
  ['archive at 200%', () => <ArchiveScreen />, { granted: true }, 2, MASKED],
] as const)('the mini player on %s', (_name, screen, opts, fontScale, over) => {
  beforeEach(() => phone({ fontScale }));

  it('while a set plays: the mini player with the track, above the tab bar, and the list ends over it', async () => {
    const h = await harness(opts);
    const r = await h.mount(screen());
    await flush();
    expect(host(r.root, 'mini')).toHaveLength(0);
    expect(end(r.root)).not.toEqual(over);
    await setPlaying(h);
    expect(host(r.root, 'mini')).toHaveLength(1);
    expect(texts(r.root)).toContain('Slow Water');
    expect(StyleSheet.flatten(host(r.root, 'mini')[0].props.style)).toMatchObject({ bottom: PEBBLE.layout.miniPlayer.bottomDp });
    expect(end(r.root)).toEqual(over);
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
    expect(end(r.root)).toEqual(over);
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
    expect(own).not.toEqual(over);
    expect(end(r.root)).toEqual(own);
  });
});
