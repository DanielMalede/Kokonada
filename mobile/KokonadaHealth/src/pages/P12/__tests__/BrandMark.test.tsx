import React from 'react';
import { I18nManager, StyleSheet, Text, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { BrandMark, type BrandMarkProps } from '../../../design/v2/components/BrandMark/BrandMark.tsx';
import { markDiscs } from '../../../design/v2/brand/markGeometry.ts';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../design/v2/tokens/tokens.generated.ts';

// BrandMark (P12 spec §1, §8, §10; F10 group H): Views only, two discs, a root `direction:'ltr'`, never mirrored, no Text
// and no geometry that depends on font scale or direction (QA-013, QA-038). Decorative beside the wordmark; an image
// labelled brand.mark.a11y when alone.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: BrandMarkProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <BrandMark {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'brandMark';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  return { r, byId, unmount: () => act(() => r.unmount()) };
}

const ROLES = {
  dark: { lens: T.color.dark.field.restGlow.hex, bead: T.color.dark.text.primary.hex },
  light: { lens: T.color.light.plate.rim.base.hex, bead: T.color.light.bead.setting.hex },
} as const;

describe('BrandMark', () => {
  it.each(['dark', 'light'] as const)('%s: an 80 dp lens in its role with the bead disc in its role, y down', (face) => {
    const view = mount({}, face);
    const size = BASE.brand.mark.page;
    expect(size).toBe(80);
    expect(flat(view.byId(''))).toMatchObject({ width: size, height: size, direction: 'ltr' });
    expect(flat(view.byId('.lens'))).toMatchObject({ width: size, height: size, borderRadius: size / 2, backgroundColor: ROLES[face].lens });
    const [, bead] = markDiscs(size);
    expect(flat(view.byId('.bead'))).toMatchObject({
      position: 'absolute',
      left: bead.cx - bead.r,
      top: bead.cy - bead.r,
      width: bead.r * 2,
      height: bead.r * 2,
      borderRadius: bead.r,
      backgroundColor: ROLES[face].bead,
    });
    expect(T.color[face].ground.hex).not.toBe(ROLES[face].lens);
    view.unmount();
  });

  it('takes a size and keeps the geometry in proportion', () => {
    const view = mount({ size: 128 });
    const [, bead] = markDiscs(128);
    expect(flat(view.byId(''))).toMatchObject({ width: 128, height: 128 });
    expect(flat(view.byId('.bead'))).toMatchObject({ left: bead.cx - bead.r, width: bead.r * 2 });
    view.unmount();
  });

  it('Views only: no Text and no Image anywhere, and exactly two discs', () => {
    const view = mount({ label: 'Kokonada' });
    expect(view.r.root.findAllByType(Text)).toHaveLength(0);
    const hosts = view.r.root.findAll((n) => isHost(n));
    expect(hosts.every((n) => String(n.type) === 'View')).toBe(true);
    expect(view.r.root.findAllByType(View)).toHaveLength(3);
    view.unmount();
  });

  it('never mirrored: the root is ltr and the bead uses left, never start, under an RTL layout', () => {
    const was = I18nManager.isRTL;
    (I18nManager as { isRTL: boolean }).isRTL = true;
    try {
      const view = mount({});
      expect(flat(view.byId(''))).toMatchObject({ direction: 'ltr' });
      const bead = flat(view.byId('.bead'));
      expect(bead).toHaveProperty('left');
      expect(bead).not.toHaveProperty('start');
      expect(bead).not.toHaveProperty('right');
      view.unmount();
    } finally {
      (I18nManager as { isRTL: boolean }).isRTL = was;
    }
  });

  it('decorative without a label: hidden from accessibility', () => {
    const view = mount({});
    expect(view.byId('').props).toMatchObject({ accessible: false, importantForAccessibility: 'no-hide-descendants', accessibilityElementsHidden: true });
    expect(view.byId('').props.accessibilityLabel).toBeUndefined();
    view.unmount();
  });

  it('alone, with a label: one image named by the caller (brand.mark.a11y)', () => {
    const view = mount({ label: 'Kokonada' });
    expect(view.byId('').props).toMatchObject({ accessible: true, accessibilityRole: 'image', accessibilityLabel: 'Kokonada' });
    expect(view.byId('.lens').props).toMatchObject({ importantForAccessibility: 'no-hide-descendants' });
    view.unmount();
  });
});
