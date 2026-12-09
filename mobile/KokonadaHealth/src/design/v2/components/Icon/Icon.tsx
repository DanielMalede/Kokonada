// The Icon (F10 group C; the DT-10 icon port): one glyph of the icon set (iconSet.ts, the mirror of design-tokens/icons/),
// drawn at an icon.* size with the icon.stroke token in a token ink.
//
//   · The renderer: plain views, one per stroke segment, ring or dot, never a Skia canvas per icon (the designer's DT-10
//     rule) and no new native dependency. A segment is a bar the stroke thick whose round ends sit on the source's end
//     points, so a polyline's joins are round; a ring is a bordered circle; an arc is the top half of one, clipped at its
//     diameter, with a round cap on each end. The stroke stays icon.stroke at every size; the geometry scales by size ÷
//     grid. DT-10's measured choice of renderer (an icon font, react-native-svg) is still owed (UI-371): this file is the
//     one place that changes.
//   · Ink: a text token by tone (text.primary by default), or a caller's own colour token (the nav's nav.* inks). Never a
//     literal.
//   · Decorative only: hidden from TalkBack and from touch. The control around it (IconButton, Checkbox) carries the
//     name, role and state.
//   · Direction: its parts are laid out left to right whatever the page's direction, so a glyph is never redrawn by the
//     RTL swap of left and right. Only a directional glyph (mirrorInRtl: the back and forward chevrons) is mirrored, and only in RTL.

import React from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import { useTokens, type Tokens } from '../../tokens/useTokens.ts';
import type { ColorValue } from '../../tokens/tokens.generated.ts';
import { ICONS, type IconName, type IconPoint, type IconSource } from './iconSet.ts';

export type { IconName } from './iconSet.ts';

/** The icon sizes: the keys of the icon.* size tokens (xs 16, s 20, m 24). */
export type IconSize = 'xs' | 's' | 'm';
/** The text inks an icon may take. */
export type IconTone = keyof Tokens['color']['text'];

export interface IconProps {
  readonly name: IconName;
  readonly size?: IconSize;
  readonly tone?: IconTone;
  /** A colour token that overrides the tone, for a control with its own ink tokens (the nav's). */
  readonly color?: ColorValue;
  readonly testID?: string;
}

/** One drawn part of a glyph, in dp on the icon's own box, from its top-left corner. */
export type IconPart =
  | { readonly kind: 'bar'; readonly left: number; readonly top: number; readonly width: number; readonly height: number; readonly radius: number; readonly rotate: number }
  | { readonly kind: 'ring'; readonly left: number; readonly top: number; readonly size: number; readonly border: number }
  | { readonly kind: 'dot'; readonly left: number; readonly top: number; readonly size: number }
  | { readonly kind: 'arc'; readonly left: number; readonly top: number; readonly width: number; readonly height: number; readonly ring: number; readonly border: number };

/** The parts that draw `source` on a `size` box with a `stroke` keyline. */
export function iconPlan(source: IconSource, size: number, stroke: number): IconPart[] {
  const k = size / source.grid;
  const bar = (a: IconPoint, b: IconPoint): IconPart => {
    const dx = (b[0] - a[0]) * k;
    const dy = (b[1] - a[1]) * k;
    const width = Math.hypot(dx, dy) + stroke;
    const cx = ((a[0] + b[0]) / 2) * k;
    const cy = ((a[1] + b[1]) / 2) * k;
    return { kind: 'bar', left: cx - width / 2, top: cy - stroke / 2, width, height: stroke, radius: stroke / 2, rotate: (Math.atan2(dy, dx) * 180) / Math.PI };
  };
  const dot = (cx: number, cy: number, d: number): IconPart => ({ kind: 'dot', left: cx - d / 2, top: cy - d / 2, size: d });
  const parts: IconPart[] = [];
  for (const shape of source.shapes) {
    if (shape.kind === 'line') parts.push(bar(shape.from, shape.to));
    else if (shape.kind === 'polyline') for (let i = 1; i < shape.points.length; i++) parts.push(bar(shape.points[i - 1], shape.points[i]));
    else if (shape.kind === 'dot') parts.push(dot(shape.centre[0] * k, shape.centre[1] * k, 2 * shape.r * k));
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

export function Icon({ name, size = 'm', tone = 'primary', color, testID = 'icon' }: IconProps) {
  const tokens = useTokens();
  const side = tokens.base.icon[size];
  const stroke = tokens.base.icon.stroke;
  const ink = (color ?? tokens.color.text[tone]).hex;
  const source: IconSource = ICONS[name];
  const mirrored = source.mirrorInRtl && I18nManager.isRTL;
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, { width: side, height: side }, mirrored && styles.mirror]}
    >
      {iconPlan(source, side, stroke).map((p, i) => {
        const id = `${testID}.part.${i}`;
        if (p.kind === 'bar') {
          return (
            <View
              key={i}
              testID={id}
              style={[styles.part, { left: p.left, top: p.top, width: p.width, height: p.height, borderRadius: p.radius, backgroundColor: ink, transform: [{ rotate: `${p.rotate}deg` }] }]}
            />
          );
        }
        if (p.kind === 'ring') {
          return <View key={i} testID={id} style={[styles.part, { left: p.left, top: p.top, width: p.size, height: p.size, borderRadius: p.size / 2, borderWidth: p.border, borderColor: ink }]} />;
        }
        if (p.kind === 'dot') {
          return <View key={i} testID={id} style={[styles.part, { left: p.left, top: p.top, width: p.size, height: p.size, borderRadius: p.size / 2, backgroundColor: ink }]} />;
        }
        return (
          <View key={i} testID={id} style={[styles.part, styles.clip, { left: p.left, top: p.top, width: p.width, height: p.height }]}>
            <View style={{ width: p.ring, height: p.ring, borderRadius: p.ring / 2, borderWidth: p.border, borderColor: ink }} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { direction: 'ltr' },
  mirror: { transform: [{ scaleX: -1 }] },
  part: { position: 'absolute' },
  clip: { overflow: 'hidden' },
});
