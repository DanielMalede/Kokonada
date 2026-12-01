import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { Icon } from '../../Icon/Icon.tsx';
import { CoverArt, type CoverArtProps } from '../CoverArt.tsx';

// CoverArt (F10 G8-6; P3 §2 item 3 and "Cover law", P2 spec §8 row 1, P4 §2 item 1; CMP-013, QA-128, compliance X3):
//   · The art square at the caller's side (P3's cover law, the strip's 48, P4's 64), at radius.art.phone, or
//     radius.art.large from radius.art.largeMinWidth (600) of window width.
//   · Someone else's art, drawn as it is: never tinted, dimmed, transformed, faded in (fadeDuration 0: Android's Image fades
//     a new source in over 300 ms by default) or scaled on press. A track change swaps it in one frame.
//   · 'retrying' and 'none' show the media.note placeholder (the note glyph on surface2, the same square), never a spinner.
//   · With onPress it is an image link (P3: the item page, DEC-193): the link role, the caller's label and hint; its press
//     feedback is the focus ring only. Without, a plain image named by the caller.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: Partial<CoverArtProps>, width = 360) {
  jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width, height: 800, scale: 2.625, fontScale: 1 });
  const all: CoverArtProps = { cover: { uri: 'https://i.scdn.co/image/synthetic' }, side: 256, accessibilityLabel: 'Cover art', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <CoverArt {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `coverArt${sub}`);
  const has = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `coverArt${sub}`).length > 0;
  return { r, all, byId, has, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('CoverArt', () => {
  it('the art at the caller’s side, radius.art.phone under 600 dp and radius.art.large from 600', () => {
    const phone = mount({ side: 256 });
    expect(phone.byId('.image').props.source).toEqual({ uri: 'https://i.scdn.co/image/synthetic' });
    expect(flat(phone.byId('.frame'))).toMatchObject({ width: 256, height: 256, borderRadius: BASE.radius.art.phone, overflow: 'hidden' });
    expect(flat(phone.byId('.image'))).toMatchObject({ width: 256, height: 256 });
    phone.unmount();
    const large = mount({ side: 360 }, BASE.radius.art.largeMinWidth);
    expect(flat(large.byId('.frame'))).toMatchObject({ borderRadius: BASE.radius.art.large });
    large.unmount();
  });

  it('never tinted, dimmed, transformed or faded in, in LTR and RTL: the art appears and changes in one frame', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount({});
      const img = view.byId('.image');
      expect([rtl, img.props.fadeDuration, img.props.tintColor, flat(img).opacity, flat(img).transform, flat(img).tintColor, img.props.resizeMode]).toEqual([rtl, 0, undefined, undefined, undefined, undefined, 'contain']);
      expect([flat(view.byId('.frame')).opacity, flat(view.byId('.frame')).transform]).toEqual([undefined, undefined]);
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  // CA333-1 (CMP-012; Spotify: "Don't crop the artwork in any way"): art that is not square is letterboxed, never cropped.
  it('a non-square cover is drawn whole: contain in the square box, the bars on surface2, nothing cropped or stretched', () => {
    const wide = { uri: 'https://i.scdn.co/image/synthetic-wide' };
    const view = mount({ cover: wide, side: 200 });
    const img = view.byId('.image');
    expect([img.props.source, img.props.resizeMode]).toEqual([wide, 'contain']);
    expect(flat(img)).toMatchObject({ width: 200, height: 200 });
    expect(flat(view.byId('.frame'))).toMatchObject({ width: 200, height: 200, backgroundColor: T.color.dark.surface2.hex });
    view.unmount();
  });

  // D333-1: inside a control that carries the name (the strip's row 1), the cover is decorative: no TalkBack stop of its own.
  it('decorative: not accessible, its descendants hidden, no label, nothing pressable', () => {
    const view = mount({ decorative: true, accessibilityLabel: undefined });
    const root = view.byId('');
    expect([root.props.accessible, root.props.importantForAccessibility, root.props.accessibilityLabel, root.props.accessibilityRole]).toEqual([false, 'no-hide-descendants', undefined, undefined]);
    expect(view.r.root.findAll((n) => isHost(n) && n.props.accessible === true)).toHaveLength(0);
    expect(view.r.root.findAll((n) => typeof n.props.onPress === 'function')).toHaveLength(0);
    view.unmount();
  });

  it.each(['retrying', 'none'] as const)('%s: the media.note placeholder on surface2 in the same square, no image and no spinner', (cover) => {
    const view = mount({ cover, side: 48 });
    expect(view.has('.image')).toBe(false);
    expect(flat(view.byId('.frame'))).toMatchObject({ width: 48, height: 48, backgroundColor: T.color.dark.surface2.hex });
    const glyph = view.r.root.findByType(Icon);
    expect([glyph.props.name, glyph.props.tone]).toEqual(['note', 'secondary']);
    view.unmount();
  });

  it('with onPress: an image link with the caller’s label and hint; press feedback is the focus ring only', () => {
    const onPress = jest.fn();
    const view = mount({ onPress, accessibilityHint: 'Opens this song on the Spotify website' });
    const link = view.r.root.find((n) => !isHost(n) && n.props.testID === 'coverArt' && typeof n.props.onPress === 'function');
    expect([link.props.accessibilityRole, link.props.accessibilityLabel, link.props.accessibilityHint]).toEqual(['link', 'Cover art', 'Opens this song on the Spotify website']);
    expect(typeof link.props.style).not.toBe('function');
    act(() => link.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(view.has('.focusRing')).toBe(false);
    act(() => link.props.onFocus());
    expect(view.has('.focusRing')).toBe(true);
    view.unmount();
  });

  it('without onPress: one image node named by the caller, nothing pressable', () => {
    const view = mount({ accessibilityLabel: 'Cover art' });
    const root = view.byId('');
    expect([root.props.accessible, root.props.accessibilityRole, root.props.accessibilityLabel]).toEqual([true, 'image', 'Cover art']);
    expect(view.r.root.findAll((n) => typeof n.props.onPress === 'function')).toHaveLength(0);
    view.unmount();
  });
});
