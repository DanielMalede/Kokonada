// The three glyphs of the tab bar (design-tokens/icons/session, archive and person .svg, held equal by PGIcon.test), drawn
// as plain views at the size and stroke the tab bar's tokens give (22dp, 1.6dp) in the ink it is given. Decorative: hidden
// from TalkBack and from touch (the label next to it names the tab). Laid out left to right whatever the page's direction:
// none of the three is directional. This is the Pebble & Glass layer's own copy of the geometry; it imports nothing from
// the older design layers (T-25).
import React from 'react';
import { StyleSheet, View } from 'react-native';

type Point = readonly [number, number];
export type GlyphShape =
  | { readonly kind: 'ring'; readonly centre: Point; readonly r: number }
  | { readonly kind: 'dot'; readonly centre: Point; readonly r: number }
  | { readonly kind: 'polyline'; readonly points: readonly Point[] }
  | { readonly kind: 'arc'; readonly centre: Point; readonly r: number };

/** The glyphs, on the 24 grid of their SVG sources. */
export const TAB_GLYPHS = {
  session: [{ kind: 'ring', centre: [12, 12], r: 9 }, { kind: 'dot', centre: [15.5, 15.5], r: 1.5 }],
  archive: [{ kind: 'ring', centre: [12, 12], r: 9 }, { kind: 'polyline', points: [[12, 7], [12, 12], [15.5, 14]] }],
  person: [{ kind: 'ring', centre: [12, 7.5], r: 3.25 }, { kind: 'arc', centre: [12, 20.5], r: 7 }],
} as const satisfies Record<string, readonly GlyphShape[]>;
export type TabGlyph = keyof typeof TAB_GLYPHS;
const GRID = 24;

type Part =
  | { kind: 'bar'; left: number; top: number; width: number; height: number; radius: number; rotate: number }
  | { kind: 'ring'; left: number; top: number; size: number; border: number }
  | { kind: 'dot'; left: number; top: number; size: number }
  | { kind: 'arc'; left: number; top: number; width: number; height: number; ring: number; border: number };

function plan(shapes: readonly GlyphShape[], size: number, stroke: number): Part[] {
  const k = size / GRID;
  const parts: Part[] = [];
  const dot = (cx: number, cy: number, d: number): Part => ({ kind: 'dot', left: cx - d / 2, top: cy - d / 2, size: d });
  for (const shape of shapes) {
    if (shape.kind === 'polyline') {
      for (let i = 1; i < shape.points.length; i++) {
        const [a, b] = [shape.points[i - 1], shape.points[i]];
        const dx = (b[0] - a[0]) * k;
        const dy = (b[1] - a[1]) * k;
        const width = Math.hypot(dx, dy) + stroke;
        parts.push({ kind: 'bar', left: ((a[0] + b[0]) / 2) * k - width / 2, top: ((a[1] + b[1]) / 2) * k - stroke / 2, width, height: stroke, radius: stroke / 2, rotate: (Math.atan2(dy, dx) * 180) / Math.PI });
      }
    } else if (shape.kind === 'dot') parts.push(dot(shape.centre[0] * k, shape.centre[1] * k, 2 * shape.r * k));
    else if (shape.kind === 'ring') {
      const d = 2 * shape.r * k + stroke;
      parts.push({ kind: 'ring', left: shape.centre[0] * k - d / 2, top: shape.centre[1] * k - d / 2, size: d, border: stroke });
    } else {
      const r = shape.r * k;
      const ring = 2 * r + stroke;
      const [cx, cy] = [shape.centre[0] * k, shape.centre[1] * k];
      parts.push({ kind: 'arc', left: cx - ring / 2, top: cy - r - stroke / 2, width: ring, height: r + stroke / 2, ring, border: stroke });
      parts.push(dot(cx - r, cy, stroke), dot(cx + r, cy, stroke));
    }
  }
  return parts;
}

export type PGIconProps = { name: TabGlyph; sizeDp: number; strokeDp: number; color: string; testID?: string };

export function PGIcon({ name, sizeDp, strokeDp, color, testID = 'icon' }: PGIconProps) {
  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.box, { width: sizeDp, height: sizeDp }]}>
      {plan(TAB_GLYPHS[name], sizeDp, strokeDp).map((p, i) => {
        const id = `${testID}.part.${i}`;
        if (p.kind === 'bar') return <View key={i} testID={id} style={[styles.part, { left: p.left, top: p.top, width: p.width, height: p.height, borderRadius: p.radius, backgroundColor: color, transform: [{ rotate: `${p.rotate}deg` }] }]} />;
        if (p.kind === 'ring') return <View key={i} testID={id} style={[styles.part, { left: p.left, top: p.top, width: p.size, height: p.size, borderRadius: p.size / 2, borderWidth: p.border, borderColor: color }]} />;
        if (p.kind === 'dot') return <View key={i} testID={id} style={[styles.part, { left: p.left, top: p.top, width: p.size, height: p.size, borderRadius: p.size / 2, backgroundColor: color }]} />;
        return (
          <View key={i} testID={id} style={[styles.part, styles.clip, { left: p.left, top: p.top, width: p.width, height: p.height }]}>
            <View style={{ width: p.ring, height: p.ring, borderRadius: p.ring / 2, borderWidth: p.border, borderColor: color }} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { direction: 'ltr' },
  part: { position: 'absolute' },
  clip: { overflow: 'hidden' },
});
