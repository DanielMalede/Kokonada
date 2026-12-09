// P2's frame (B2 P2 spec §2, the frame at 360 dp and the P2 plate law). Pure arithmetic over tokens, in the page's
// own coordinates (the field is full-bleed under transparent chrome, X-3), so the plate's centre and D are known
// before layout and the field draws its ring under the Plate's own box.
//
//   top: inset + topBar.height · AI line (spacing.3 + its held lines at 1.0 + spacing.3) · the region [voice box,
//   plate] · the pinned Well (spacing.3 + well.height + spacing.3) · the strip band (strip.minHeight, planned: 112)
//   · the nav (nav.height + inset).
//
// D = clamp(min(W − 2·plate.viewportMargin, H_free − R), plate.minDiameter, plate.maxDiameter), H_free at font 1.0,
// R = spacing.3 + one voice.m line + spacing.5. Font scale never moves D or the centre; at 1.5 and above the voice
// box moves below the plate and reserves nothing above it.

import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import type { Rect } from '../../P1/navigation/contract.ts';
import { useSystemInsets } from '../../../design/v2/insets/systemInsets.ts';
import { BASE, DIRECTIONS } from '../../../design/v2/tokens/tokens.generated.ts';

/** strip.minHeight (planned token, spec §8): reserved on P2 always. */
export const STRIP_MIN_HEIGHT = 112;
/** spec §2: the AI line's held lines at 1.0. */
const AI_LINES = { latin: 4, hebrew: 5 } as const;

export type LayoutScript = 'latin' | 'hebrew';

export interface SessionLayoutInput {
  readonly width: number;
  readonly height: number;
  readonly insets: { readonly top: number; readonly bottom: number };
  readonly fontScale: number;
  readonly script: LayoutScript;
}

export interface SessionLayout {
  readonly width: number;
  readonly height: number;
  readonly diameter: number;
  readonly centre: readonly [number, number];
  readonly scrolls: boolean;
  readonly gutter: number;
  /** The OS font scale this layout was laid out for (the field, the plate and the rim take the same one). */
  readonly fontScale: number;
  readonly aiLine: Rect;
  /** The tallest the AI line's box may grow: past it the line scrolls inside its box, spacing.3 clear of the plate
   *  (or of the voice box when that sits above it). Never under the 1.0 reserve. */
  readonly aiMaxHeight: number;
  readonly voiceBox: Rect;
  readonly well: Rect;
  readonly stripBand: Rect;
  /** Where the region [voice box, plate] starts and its height. */
  readonly region: { readonly y: number; readonly height: number };
}

export function sessionLayout({ width, height, insets, fontScale, script }: SessionLayoutInput): SessionLayout {
  const s3 = BASE.spacing['3'];
  const s5 = BASE.spacing['5'];
  const gutter = DIRECTIONS.abyss.layout.gutter;
  const content = Math.max(0, width - 2 * gutter);
  const voiceLine = BASE.type.voice.m[script].lineHeight;
  const legalLine = BASE.type.ui.legal[script].lineHeight;

  const topBar = insets.top + BASE.topBar.height;
  const aiLine: Rect = { x: gutter, y: topBar + s3, width: content, height: AI_LINES[script] * legalLine };
  const regionTop = aiLine.y + aiLine.height + s3;

  const nav = BASE.nav.height + insets.bottom;
  const stripBand: Rect = { x: 0, y: height - nav - STRIP_MIN_HEIGHT, width, height: STRIP_MIN_HEIGHT };
  const wellBand = s3 + BASE.well.height + s3;
  const well: Rect = { x: gutter, y: stripBand.y - wellBand + s3, width: content, height: BASE.well.height };
  const regionBottom = stripBand.y - wellBand;

  const hFree = regionBottom - regionTop;
  const r = s3 + voiceLine + s5;
  const raw = Math.min(width - 2 * BASE.plate.viewportMargin, hFree - r);
  const diameter = Math.min(BASE.plate.maxDiameter, Math.max(BASE.plate.minDiameter, raw));
  const scrolls = hFree - r < BASE.plate.minDiameter;

  const blockTop = regionTop + Math.max(0, (hFree - (r + diameter)) / 2);
  const centreY = blockTop + r + diameter / 2;
  const below = fontScale >= 1.5;
  const voiceHeight = voiceLine * Math.max(1, fontScale);
  const voiceBox: Rect = below
    ? { x: gutter, y: centreY + diameter / 2 + s3, width: content, height: voiceHeight }
    // One line reserved; a longer line grows upward into the free space above the block.
    : { x: gutter, y: blockTop + s3 + voiceLine - voiceHeight, width: content, height: voiceHeight };

  const plateTop = centreY - diameter / 2;
  const aiCeiling = (below ? plateTop : voiceBox.y) - s3;
  const aiMaxHeight = Math.max(aiLine.height, aiCeiling - aiLine.y);

  return {
    width,
    height,
    fontScale,
    aiMaxHeight,
    diameter,
    centre: [width / 2, centreY],
    scrolls,
    gutter,
    aiLine,
    voiceBox,
    well,
    stripBand,
    region: { y: regionTop, height: Math.max(hFree, r + diameter + (below ? voiceHeight + s3 : 0)) },
  };
}

export function useSessionLayout(script: LayoutScript): SessionLayout {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSystemInsets();
  return useMemo(
    () => sessionLayout({ width, height, insets: { top: insets.top, bottom: insets.bottom }, fontScale, script }),
    [width, height, insets.top, insets.bottom, fontScale, script],
  );
}
