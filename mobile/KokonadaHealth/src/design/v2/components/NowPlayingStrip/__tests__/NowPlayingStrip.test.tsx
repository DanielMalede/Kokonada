import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { AttributionSlot } from '../../AttributionSlot/AttributionSlot.tsx';
import { SPOTIFY_LOGO } from '../../AttributionSlot/manifest.ts';
import { CoverArt } from '../../CoverArt/CoverArt.tsx';
import { Icon } from '../../Icon/Icon.tsx';
import { LinkBack } from '../../LinkBack/LinkBack.tsx';
import { TrackMeta } from '../../TrackMeta/TrackMeta.tsx';
import { NowPlayingStrip, type NowPlayingStripProps } from '../NowPlayingStrip.tsx';

// NowPlayingStrip (F10 G8-6; P2 spec §8; F-STRIP A, CA-B2-04, CA-B2-05, compliance X2, X3, CMP-013, QA-128, RA-92, MB-070):
//   · An opaque plate in color.<face>.ground, the full width, padding spacing 3 (8); no hairline, no card, no radius, so
//     the logo never sits on the field.
//   · Row 1 (at least row.min, 56): CoverArt at 48 (cover.strip is planned; target.min stands in, UI-454), spacing 4 (12),
//     then TrackMeta's strip variant (title over the second line, one line each). The whole row is one button named by
//     the caller (strip.a11y and its state, strip.hint) that opens P3, single-flight: while the push is in flight further
//     presses do nothing.
//   · Row 2 (at least target.min, 48): AttributionSlot .s at the start, LinkBack at the end (null until the probe).
//   · Nothing in it animates (b2Closure.test.ts holds its closure to no Animated and no Reanimated); RTL mirrors the order,
//     never the art or the logo.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const LOGOS = {
  dark: { uri: SPOTIFY_LOGO.files.dark.file, width: SPOTIFY_LOGO.files.dark.size.width, height: SPOTIFY_LOGO.files.dark.size.height },
  light: { uri: SPOTIFY_LOGO.files.light.file, width: SPOTIFY_LOGO.files.light.size.width, height: SPOTIFY_LOGO.files.light.size.height },
};

function mount(props: Partial<NowPlayingStripProps> = {}, face: Face = 'dark') {
  const all: NowPlayingStripProps = {
    cover: { uri: 'https://i.scdn.co/image/synthetic' },
    title: 'Song',
    secondLine: 'Artist',
    fallback: { title: 'Untitled song', artist: 'Unknown artist' },
    script: 'latin',
    accessibilityLabel: 'Now playing: Song, Artist',
    accessibilityHint: 'Opens the player',
    onOpen: jest.fn(() => Promise.resolve()),
    attribution: { logos: LOGOS, label: 'Spotify' },
    linkBack: { label: 'OPEN SPOTIFY', onPress: jest.fn(), hint: 'Opens Spotify' },
    ...props,
  };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <NowPlayingStrip {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `strip${sub}`);
  const row1 = () => r.root.find((n) => !isHost(n) && n.props.testID === 'strip.open' && typeof n.props.onPress === 'function');
  return { r, all, byId, row1, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('NowPlayingStrip', () => {
  it.each(['dark', 'light'] as const)('%s: an opaque ground plate, padding 8, no hairline, no radius', (face) => {
    const view = mount({}, face);
    const s = flat(view.byId(''));
    expect(s).toMatchObject({ backgroundColor: DIRECTIONS.abyss.color[face].ground.hex, padding: BASE.spacing['3'], alignSelf: 'stretch' });
    expect([s.borderWidth, s.borderTopWidth, s.borderRadius, s.opacity, s.elevation]).toEqual([undefined, undefined, undefined, undefined, undefined]);
    view.unmount();
  });

  it('row 1: the cover at 48, 12, the strip metadata; at least 56 tall; one button named by the caller', () => {
    const view = mount();
    const row = view.row1();
    expect([row.props.accessibilityRole, row.props.accessibilityLabel, row.props.accessibilityHint]).toEqual(['button', 'Now playing: Song, Artist', 'Opens the player']);
    expect(flat(view.byId('.open'))).toMatchObject({ minHeight: BASE.row.min, flexDirection: 'row', alignItems: 'center' });
    const cover = view.r.root.findByType(CoverArt);
    expect([cover.props.side, cover.props.onPress, cover.props.cover]).toEqual([BASE.target.min, undefined, { uri: 'https://i.scdn.co/image/synthetic' }]);
    const meta = view.r.root.findByType(TrackMeta);
    expect([meta.props.variant, meta.props.title, meta.props.artist, meta.props.onTitlePress]).toEqual(['strip', 'Song', 'Artist', undefined]);
    expect(flat(view.byId('.meta'))).toMatchObject({ flex: 1, marginStart: BASE.spacing['4'] });
    view.unmount();
  });

  // D333-1: row 1 is one TalkBack stop (the button, named by the caller); row 2 is two (the logo image and the LinkBack).
  it('row 1 has exactly one accessible node, the button; row 2 has two, the logo and the LinkBack', () => {
    const view = mount();
    const accessibleIn = (n: Node) => n.findAll((x) => isHost(x) && x.props.accessible === true);
    expect(accessibleIn(view.byId('.open')).map((n) => n.props.testID)).toEqual(['strip.open']);
    expect(accessibleIn(view.byId('.credit')).map((n) => n.props.testID)).toEqual(['strip.attribution.logo', 'linkBack']);
    const cover = view.r.root.findByType(CoverArt);
    expect([cover.props.decorative, cover.props.accessibilityLabel]).toEqual([true, undefined]);
    view.unmount();
  });

  it('row 2: AttributionSlot .s at the start and the LinkBack at the end, at least 48 tall', () => {
    const view = mount();
    const row2 = view.byId('.credit');
    expect(flat(row2)).toMatchObject({ minHeight: BASE.target.min, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' });
    const slot = view.r.root.findByType(AttributionSlot);
    expect([slot.props.size, slot.props.label, slot.props.logos]).toEqual(['s', 'Spotify', LOGOS]);
    const link = view.r.root.findByType(LinkBack);
    expect([link.props.label, link.props.accessibilityHint]).toEqual(['OPEN SPOTIFY', 'Opens Spotify']);
    view.unmount();
  });

  it('before the probe answers, row 2 keeps the logo and draws no link', () => {
    const view = mount({ linkBack: { label: null, onPress: jest.fn() } });
    expect(view.r.root.findAllByType(AttributionSlot)).toHaveLength(1);
    expect(view.r.root.findAll((n) => isHost(n) && n.props.testID === 'linkBack')).toHaveLength(0);
    view.unmount();
  });

  it('row 1 opens P3 single-flight: presses while the push is in flight do nothing; after it settles the next press opens again', async () => {
    let settle!: () => void;
    const onOpen = jest.fn(() => new Promise<void>((resolve) => { settle = resolve; }));
    const view = mount({ onOpen });
    act(() => view.row1().props.onPress());
    act(() => view.row1().props.onPress());
    act(() => view.row1().props.onPress());
    expect(onOpen).toHaveBeenCalledTimes(1);
    await act(async () => { settle(); });
    act(() => view.row1().props.onPress());
    expect(onOpen).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it('a push that fails releases the latch too', async () => {
    const onOpen = jest.fn(() => Promise.reject(new Error('planted')));
    const view = mount({ onOpen });
    await act(async () => { view.row1().props.onPress(); });
    await act(async () => { view.row1().props.onPress(); });
    expect(onOpen).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  // The glyph's own strokes are drawn as rotated bars (Icon's renderer): static geometry, not motion, so they are set aside.
  it('nothing in it is faded or transformed, in LTR and RTL (the link glyph’s static strokes aside); the row order mirrors with the page', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount();
      const glyphParts = new Set(view.r.root.findAllByType(Icon).flatMap((i) => i.findAll((n) => isHost(n))));
      const styled = view.r.root.findAll((n) => isHost(n) && n.props.style !== undefined && !glyphParts.has(n));
      expect(styled.length).toBeGreaterThan(5);
      expect(styled.map((n) => [n.props.testID, flat(n).opacity, flat(n).transform]).filter(([, o, t]) => o !== undefined || t !== undefined)).toEqual([]);
      expect(flat(view.byId('.open')).direction).toBeUndefined();
      view.unmount();
      jest.restoreAllMocks();
    }
  });
});
