// BrandMark (F10 group H; P12 spec §1, §8, §10): the interim mark in the app, from markGeometry.ts.
//
//   · Views only: a lens disc in the face's lens role and the bead disc in its bead role, placed by markDiscs, y down.
//   · `brand.mark.page` (80) by default; the caller may pass another size, never a font-scaled one.
//   · Never mirrored: the root sets `direction:'ltr'` and the bead is placed by left/top, so RTL draws the same pixels.
//   · No Text and nothing that moves: no font scale and no motion reach it (QA-013).
//   · Decorative beside the wordmark (no label: hidden from accessibility); alone, one image named by the caller's
//     label (brand.mark.a11y, "Kokonada").

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { markColors, markDiscs } from '../../brand/markGeometry.ts';
import { useTokens } from '../../tokens/useTokens.ts';

export interface BrandMarkProps {
  /** The accessible name when the mark stands alone (brand.mark.a11y); omit it beside the wordmark (decorative). */
  readonly label?: string;
  /** The lens diameter in dp; brand.mark.page (80) by default. */
  readonly size?: number;
  readonly testID?: string;
}

export function BrandMark({ label, size, testID = 'brandMark' }: BrandMarkProps) {
  const { base, face, color } = useTokens();
  const d = size ?? base.brand.mark.page;
  const hex = markColors(color, face);
  const [lens, bead] = markDiscs(d);
  const named = label !== undefined;
  const a11y = named
    ? ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: label } as const)
    : ({ accessible: false, importantForAccessibility: 'no-hide-descendants', accessibilityElementsHidden: true } as const);
  return (
    <View testID={testID} {...a11y} style={[styles.root, { width: d, height: d }]}>
      <View
        testID={`${testID}.lens`}
        importantForAccessibility="no-hide-descendants"
        style={{ width: lens.r * 2, height: lens.r * 2, borderRadius: lens.r, backgroundColor: hex.lens }}
      />
      <View
        testID={`${testID}.bead`}
        style={[
          styles.bead,
          { left: bead.cx - bead.r, top: bead.cy - bead.r, width: bead.r * 2, height: bead.r * 2, borderRadius: bead.r, backgroundColor: hex.bead },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { direction: 'ltr' },
  bead: { position: 'absolute' },
});
