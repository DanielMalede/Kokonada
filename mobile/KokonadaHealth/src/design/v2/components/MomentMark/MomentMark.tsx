// MomentMark (P8 §2 "MomentMark", P8-D B; DSN-017, DSN-025; B3D-23): a small static lens of a session's own points, the
// leading mark of P8's SessionRow (and a ListRow's leading slot, P5 §0.3).
//
//   · A 40 dp lens (spacing.9): plate.ring fill with a flat plate.rim.width rim in plate.rim.base.
//   · 1–3 beads of 8 dp (spacing.3), each filled with the hero group's own placement colour (beadModel's beadPaint, never
//     reimplemented), in a bead.setting.width ring of bead.setting outside the disc, as the hero's bead.
//   · Placed as DSN-025 places a point (wheelGeometry's mapping, y up) with R = 20 − 4: the hero group's own reading of a
//     tap (beadModel's readPoint, the clamp onto the unit disc that wheelGeometry's clampToDisc also applies), so the lens
//     stays inside src/design/v2 (isolation.test.ts). An absolute child is placed from the lens's padding box, inside the
//     rim, so each place is moved in by the rim's width.
//   · Always LTR: the lens lays out left to right under any page direction (Android swaps left and right in RTL), so the
//     RTL coordinates equal the LTR capture. No halo, depth, motion or field.
//   · With no points the lens is drawn alone, as decoration. A point that is not finite is not drawn; at most three are.
//     Which points are valid (finite, in [−1, 1], 1–3) is the page's parse (RA-114); this is the last line, not the first.
//   · Hidden from TalkBack and from touch: the row's label speaks the points (archive.row.a11y).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { beadPaint, readPoint } from '../Bead/beadModel.ts';
import type { PlatePoint } from '../Plate/geometry.ts';

export interface MomentMarkProps {
  /** The session's own points on the unit disc, y up, oldest first. */
  readonly points: readonly PlatePoint[];
  readonly testID?: string;
}

const MAX_BEADS = 3;

export function MomentMark({ points, testID = 'momentMark' }: MomentMarkProps) {
  const { id, face, base, direction, color } = useTokens();
  const side = base.spacing['9'];
  const bead = base.spacing['3'];
  const ring = direction.bead.setting.width;
  const rim = base.plate.rim.width;
  const r = side / 2 - bead / 2;
  const shown = points
    .filter(p => Number.isFinite(p.x) && Number.isFinite(p.y))
    .slice(0, MAX_BEADS);
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.lens,
        {
          width: side,
          height: side,
          borderRadius: side / 2,
          backgroundColor: color.plate.ring.hex,
          borderWidth: rim,
          borderColor: color.plate.rim.base.hex,
        },
      ]}
    >
      {shown.map((point, i) => {
        const p = readPoint(point);
        const at = { x: side / 2 + p.x * r, y: side / 2 - p.y * r };
        const paint = beadPaint(id, face, point);
        const box = bead + 2 * ring;
        return (
          <View
            key={i}
            testID={`${testID}.bead.${i}`}
            style={[
              styles.bead,
              {
                left: at.x - box / 2 - rim,
                top: at.y - box / 2 - rim,
                width: box,
                height: box,
                borderRadius: box / 2,
                borderWidth: ring,
                borderColor: paint.setting,
              },
            ]}
          >
            <View
              testID={`${testID}.bead.${i}.fill`}
              style={{
                width: bead,
                height: bead,
                borderRadius: bead / 2,
                backgroundColor: paint.fill,
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  lens: { direction: 'ltr' },
  bead: { position: 'absolute' },
});
