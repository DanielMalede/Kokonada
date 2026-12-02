import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, type Face } from '../../../tokens/tokens.generated.ts';
import { AttributionSlot, type AttributionLogos, type AttributionSlotProps } from '../AttributionSlot.tsx';
import { attributionGeometry, SPOTIFY_LOGO } from '../manifest.ts';

// AttributionSlot (F10 G8-6; P3 §2 item 7, P2 spec §8 row 2, P4 §2 item 1; compliance X2, X5, CA-B2-05): the one place a
// Spotify logo is drawn.
//   · The face picks the file: white on dark, black on light. .s draws the file 20 dp tall (icon.s), .m 24 (icon.m), the
//     visible mark at least 70 dp wide, with clear space of half the icon's visible height on every side (manifest.ts).
//   · Never tinted, dimmed, scaled by a transform, mirrored or faded in: no tintColor, no opacity, no transform, and
//     fadeDuration 0 (Android's Image fades a new source in over 300 ms by default; the logo appears in one frame).
//   · One image node named by the caller's label ("Spotify", locked); never a button.
//   · It refuses a source whose own size is not the manifest's: only the two Full Logo files fit.
// The logos are the composition root's Metro assets (src/design/v2 imports nothing outside itself), so here they are
// stand-ins of the same shape: a source with the file's own size.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const LOGOS: AttributionLogos = {
  dark: { uri: SPOTIFY_LOGO.files.dark.file, width: SPOTIFY_LOGO.files.dark.size.width, height: SPOTIFY_LOGO.files.dark.size.height },
  light: { uri: SPOTIFY_LOGO.files.light.file, width: SPOTIFY_LOGO.files.light.size.width, height: SPOTIFY_LOGO.files.light.size.height },
};

function mount(props: Partial<AttributionSlotProps> = {}, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <AttributionSlot size="s" logos={LOGOS} label="Spotify" {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'attribution';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  return { r, byId, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('AttributionSlot', () => {
  it.each(['dark', 'light'] as const)('%s: the face picks the file (white on dark, black on light)', (face) => {
    const view = mount({}, face);
    expect(view.byId('.logo').props.source).toBe(LOGOS[face]);
    view.unmount();
  });

  it.each(['s', 'm'] as const)('.%s: the file at the manifest’s size, with the clear space as padding around it', (size) => {
    const g = attributionGeometry(size, BASE.icon);
    const view = mount({ size });
    expect(flat(view.byId('.logo'))).toMatchObject({ width: g.logo.width, height: g.logo.height });
    expect(flat(view.byId(''))).toMatchObject({ paddingTop: g.padding.top, paddingBottom: g.padding.bottom, paddingLeft: g.padding.left, paddingRight: g.padding.right });
    expect(g.markWidth).toBeGreaterThanOrEqual(70);
    view.unmount();
  });

  it('font scale changes nothing: the logo is sized in dp from the manifest, never from type', () => {
    const view = mount({ size: 's' });
    const at1 = flat(view.byId('.logo'));
    view.unmount();
    jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2.625, fontScale: 2 });
    const at2 = mount({ size: 's' });
    expect(flat(at2.byId('.logo'))).toEqual(at1);
    at2.unmount();
  });

  it('never tinted, dimmed, transformed or faded in, in LTR and RTL; the padding is left and right, the file’s margins being equal', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount();
      const img = view.byId('.logo');
      const s = flat(img);
      expect([rtl, img.props.tintColor, s.tintColor, s.opacity, s.transform, img.props.fadeDuration, img.props.resizeMode]).toEqual([rtl, undefined, undefined, undefined, undefined, 0, 'stretch']);
      expect([flat(view.byId('')).opacity, flat(view.byId('')).transform]).toEqual([undefined, undefined]);
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  it('one image node named by the caller’s label, never a button or a link', () => {
    const view = mount({ label: 'Spotify' });
    const img = view.byId('.logo');
    expect([img.props.accessible, img.props.accessibilityRole, img.props.accessibilityLabel]).toEqual([true, 'image', 'Spotify']);
    expect(view.r.root.findAll((n) => typeof n.props.onPress === 'function')).toHaveLength(0);
    view.unmount();
  });

  it('refuses a source that is not one of the manifest’s files by its own size (a square icon, a cropped mark)', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const square = { uri: 'icon.png', width: 512, height: 512 };
    expect(() => mount({ logos: { dark: square, light: square } })).toThrow(/manifest/);
  });
});
