import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { FSI, PDI, TrackMeta, type TrackMetaProps } from '../TrackMeta.tsx';

// TrackMeta (F10 G8-6; P3 §2 item 5, P2 spec §8 row 1, P4 §2 item 1; CMP-014, RA-88, DEC-193):
//   · full (P3, P4): the title in ui.title, text.primary, with a two-line reserve (its box never shorter than two lines at
//     the font scale), in full: never truncated or scaled down. spacing 2 (4), then the artist in ui.body, text.secondary.
//     With onTitlePress the title is a link to the item page (its hint the caller's), and the artist stays plain.
//   · strip (P2's strip row 1, DSN-037 exception E1): title over the second line, both ui.body, each one line with a tail
//     ellipsis, the full strings being in the strip's accessible label and on P3.
//   · Both strings are first-strong isolated (FSI … PDI), so a Hebrew title on a Latin page, or the reverse, never
//     reorders what is around it. Missing or blank metadata shows the caller's track.unknownTitle / .unknownArtist.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const FALLBACK = { title: 'Untitled song', artist: 'Unknown artist' };

function mount(props: Partial<TrackMetaProps>, fontScale = 1) {
  jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2.625, fontScale });
  const all: TrackMetaProps = { title: 'שיר ארוך מאוד', artist: 'Artist', fallback: FALLBACK, script: 'latin', variant: 'full', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <TrackMeta {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `trackMeta${sub}`);
  return { r, all, byId, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('TrackMeta, full (P3, P4)', () => {
  it.each(['latin', 'hebrew'] as const)('%s: the title in ui.title, text.primary, isolated, never truncated, with a two-line reserve', (script) => {
    const view = mount({ script }, 2);
    const t = BASE.type.ui.title[script];
    const title = view.byId('.title');
    expect(title.props.children).toBe(`${FSI}שיר ארוך מאוד${PDI}`);
    expect(flat(title)).toMatchObject({ fontSize: t.size, lineHeight: t.lineHeight, color: T.color.dark.text.primary.hex, flex: 1 });
    // D352-1: the two-line reserve is two ui.title lines laid out by the platform (a strut beside the title), never
    // 2 × token × font scale, which over-reserves by about a line at 2.0 on Android 14 and later.
    expect(flat(title).minHeight).toBeUndefined();
    const line = view.byId('.titleLine');
    expect([flat(line).flexDirection, flat(line).alignItems]).toEqual(['row', 'flex-start']);
    const strut = view.byId('.titleLine.strut');
    expect([strut.props.children, flat(strut).lineHeight, flat(strut).fontSize, flat(strut).opacity]).toEqual(['\u200B\n\u200B', t.lineHeight, t.size, 0]);
    for (const prop of ['numberOfLines', 'ellipsizeMode', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier']) expect([prop, title.props[prop]]).toEqual([prop, undefined]);
    view.unmount();
  });

  it('spacing 2 (4), then the artist in ui.body, text.secondary, isolated, never truncated', () => {
    const view = mount({ artist: 'Ensemble' });
    const artist = view.byId('.artist');
    expect(artist.props.children).toBe(`${FSI}Ensemble${PDI}`);
    expect(flat(artist)).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: T.color.dark.text.secondary.hex, marginTop: BASE.spacing['2'] });
    expect(artist.props.numberOfLines).toBeUndefined();
    view.unmount();
  });

  it.each([[null, null], ['  ', '']] as const)('missing or blank metadata (%j, %j) shows the caller’s unknown keys', (title, artist) => {
    const view = mount({ title, artist });
    expect([view.byId('.title').props.children, view.byId('.artist').props.children]).toEqual([`${FSI}Untitled song${PDI}`, `${FSI}Unknown artist${PDI}`]);
    view.unmount();
  });

  it('with onTitlePress the title is a link to the item page with the caller’s hint and its bare text as its name; the artist stays plain', () => {
    const onTitlePress = jest.fn();
    const view = mount({ title: 'Song', onTitlePress, titleHint: 'Opens this song on the Spotify website' });
    const link = view.r.root.find((n) => !isHost(n) && n.props.testID === 'trackMeta.titleLink' && typeof n.props.onPress === 'function');
    expect([link.props.accessibilityRole, link.props.accessibilityLabel, link.props.accessibilityHint]).toEqual(['link', 'Song', 'Opens this song on the Spotify website']);
    act(() => link.props.onPress());
    expect(onTitlePress).toHaveBeenCalledTimes(1);
    expect(view.r.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.testID !== 'trackMeta.titleLink')).toHaveLength(0);
    expect(flat(view.byId('.titleLink'))).toMatchObject({ minHeight: BASE.target.min });
    view.unmount();
  });

  it('without onTitlePress nothing is pressable', () => {
    const view = mount({});
    expect(view.r.root.findAll((n) => typeof n.props.onPress === 'function')).toHaveLength(0);
    view.unmount();
  });
});

describe('TrackMeta, strip (P2 spec §8 row 1)', () => {
  it('both lines in ui.body, the title primary and the second line secondary, each one line with a tail ellipsis, no reserve', () => {
    const view = mount({ variant: 'strip', title: 'Song', artist: 'Paused' }, 2);
    const title = view.byId('.title');
    const second = view.byId('.artist');
    expect([title.props.numberOfLines, title.props.ellipsizeMode, second.props.numberOfLines, second.props.ellipsizeMode]).toEqual([1, 'tail', 1, 'tail']);
    expect(flat(title)).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: T.color.dark.text.primary.hex });
    expect(flat(title).minHeight).toBeUndefined();
    expect(flat(second)).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: T.color.dark.text.secondary.hex });
    expect([title.props.adjustsFontSizeToFit, second.props.adjustsFontSizeToFit]).toEqual([undefined, undefined]);
    view.unmount();
  });
});
