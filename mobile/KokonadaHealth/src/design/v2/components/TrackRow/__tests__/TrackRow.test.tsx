import React from 'react';
import { StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { FSI, PDI } from '../../TrackMeta/TrackMeta.tsx';
import { TrackRow, type TrackRowProps } from '../TrackRow.tsx';

// TrackRow (F10 G8-6; P3 §3 "Up Next sheet" item 3; RA-77): one queued track in Up Next.
//   · At least row.twoLine (72) tall. The text area (title in ui.body, text.primary, over the artist in ui.body,
//     text.secondary, both first-strong isolated and never truncated) is one button that jumps to the row; the caller's
//     LinkBack sits at the end, its own control. No per-row cover.
//   · From font 1.5 the link moves below the text, so neither is squeezed.
//   · Disconnected (inert): the text area is not pressable and says nothing it cannot do; the link still works.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const C = DIRECTIONS.abyss.color.dark;
const FALLBACK = { title: 'Untitled song', artist: 'Unknown artist' };

function mount(props: Partial<TrackRowProps>, fontScale = 1) {
  jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2.625, fontScale });
  const all: TrackRowProps = {
    title: 'Song',
    artist: 'Artist',
    fallback: FALLBACK,
    script: 'latin',
    accessibilityLabel: 'Song, Artist',
    onPress: jest.fn(),
    linkBack: <View testID="the.linkBack" />,
    ...props,
  };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <TrackRow {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `trackRow${sub}`);
  const text = () => r.root.findAll((n) => !isHost(n) && n.props.testID === 'trackRow.text' && typeof n.props.onPress === 'function');
  return { r, all, byId, text, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('TrackRow', () => {
  it('at least row.twoLine tall; the title and artist in ui.body, primary over secondary, isolated and never truncated; no cover', () => {
    const view = mount({});
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.row.twoLine });
    const title = view.byId('.title');
    const artist = view.byId('.artist');
    expect([title.props.children, artist.props.children]).toEqual([`${FSI}Song${PDI}`, `${FSI}Artist${PDI}`]);
    expect(flat(title)).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: C.text.primary.hex });
    expect(flat(artist)).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: C.text.secondary.hex });
    expect([title.props.numberOfLines, artist.props.numberOfLines]).toEqual([undefined, undefined]);
    expect(view.r.root.findAll((n) => String(n.type) === 'Image')).toHaveLength(0);
    view.unmount();
  });

  it('the text area is one button named by the caller that jumps to the row; the caller’s LinkBack is its own control at the end', () => {
    const view = mount({});
    const [text] = view.text();
    expect([text.props.accessibilityRole, text.props.accessibilityLabel]).toEqual(['button', 'Song, Artist']);
    act(() => text.props.onPress());
    expect(view.all.onPress).toHaveBeenCalledTimes(1);
    const kids = (view.byId('.layout').children as Node[]).map((n) => n.props.testID);
    expect(kids).toEqual(['trackRow.text', 'trackRow.link']);
    expect(flat(view.byId('.layout'))).toMatchObject({ flexDirection: 'row' });
    expect(view.r.root.findAll((n) => n.props.testID === 'the.linkBack').length).toBeGreaterThan(0);
    view.unmount();
  });

  it.each([[1.3, 'row'], [1.5, 'column'], [2, 'column']] as const)('at font %d the link sits %s', (scale, direction) => {
    const view = mount({}, scale);
    expect(flat(view.byId('.layout')).flexDirection).toBe(direction);
    view.unmount();
  });

  it('inert (disconnected): the text is not pressable and has no button role; the link is still there', () => {
    const view = mount({ inert: true });
    expect(view.text()).toHaveLength(0);
    expect(view.r.root.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
    expect(view.r.root.findAll((n) => n.props.testID === 'the.linkBack').length).toBeGreaterThan(0);
    view.unmount();
  });

  it('missing metadata shows the caller’s unknown keys', () => {
    const view = mount({ title: null, artist: ' ' });
    expect([view.byId('.title').props.children, view.byId('.artist').props.children]).toEqual([`${FSI}Untitled song${PDI}`, `${FSI}Unknown artist${PDI}`]);
    view.unmount();
  });
});
