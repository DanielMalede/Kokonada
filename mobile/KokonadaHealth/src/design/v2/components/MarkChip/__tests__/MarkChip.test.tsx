import React from 'react';
import { Image, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { MarkChip, type MarkChipProps } from '../MarkChip.tsx';

// MarkChip (F10 group G; P6 §3 "MarkChip", CMP-074): a provider's mark in a 40 dp chip, the row's leading slot.
//
//   · 40 dp (spacing.9, the row's leading slot), radius.s.
//   · Dark face: the mark on a white chip, never on navy and never on the field (CMP-074). Light face: the mark on the light
//     ground, the chip transparent.
//   · The mark comes only from the caller (the asset manifest); the chip names no file and no provider. Never faded in.
//   · Hidden from TalkBack and from touch: the row's words name the provider.
//   · It never mirrors: a mark is a mark.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const MARK = { uri: 'file:///mark.png' };

function mount(props: MarkChipProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <MarkChip {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'markChip';
  return { r, chip: () => r.root.find((n) => isHost(n) && n.props.testID === id), unmount: () => act(() => r.unmount()) };
}

describe('MarkChip', () => {
  it('dark: a white chip of spacing.9 at radius.s, the mark inside it', () => {
    const view = mount({ source: MARK }, 'dark');
    expect(flat(view.chip())).toMatchObject({ width: BASE.spacing['9'], height: BASE.spacing['9'], borderRadius: T.radius.s, backgroundColor: T.color.light.surface1.hex });
    const image = view.r.root.findByType(Image);
    expect(image.props.source).toBe(MARK);
    view.unmount();
  });

  it('light: the chip is transparent, so the mark sits on the light ground', () => {
    const view = mount({ source: MARK }, 'light');
    const style = flat(view.chip());
    expect([style.width, style.borderRadius, style.backgroundColor]).toEqual([BASE.spacing['9'], T.radius.s, 'transparent']);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the mark is contained inside the chip’s padding, never cropped or stretched, and never faded in', (face) => {
    const view = mount({ source: MARK }, face);
    const image = view.r.root.findByType(Image);
    expect([image.props.resizeMode, image.props.fadeDuration]).toEqual(['contain', 0]);
    expect(flat(image)).toMatchObject({ width: BASE.spacing['9'] - 2 * BASE.spacing['3'], height: BASE.spacing['9'] - 2 * BASE.spacing['3'] });
    view.unmount();
  });

  it('hidden from TalkBack and from touch', () => {
    const view = mount({ source: MARK });
    const chip = view.chip();
    expect([chip.props.importantForAccessibility, chip.props.accessibilityElementsHidden, chip.props.pointerEvents]).toEqual(['no-hide-descendants', true, 'none']);
    expect(view.r.root.findByType(Image).props.accessible).toBe(false);
    view.unmount();
  });

  it('the chip’s colour is white: the light face’s surface1 token is OKLab L 1 with no chroma', () => {
    expect(T.color.light.surface1.oklab).toEqual([1, 0, 0]);
  });
});
