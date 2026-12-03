// ConsentDocument (F10 group F; P5 §2.1 "ConsentDocument", §0.2, §3; QA-139, RA-133): the consent text in the reader's
// block grammar, laid out inside the page's own scroll. A consent surface: it draws the blocks it is given and nothing
// else. Which text, which version and what is hashed are the page's (C-P5-4's text module).
//
//   · Sections: headings in ui.title at the direction's weight, text.primary, each a header (the LegalReader grammar,
//     P1 spec §B.1); paragraphs in ui.body, text.primary; the reader's gaps (readerSpace, blockGaps).
//   · The category list: the reader's list grammar, a listIndent hanging column holding a "•" in text.secondary that
//     TalkBack does not read, listItemGap between items, the text at flex 1. A source qualifier sits on its own line
//     under its item in ui.legal, text.secondary.
//   · Every line is selectable (the selection token), never an image, never pressable and never scroll-gated (QA-139).
//   · RA-133: the blocks render the caller's text exactly, with no truncation props and no transform (no address
//     isolation, no trimming), so what is drawn is what the page hashes.
//   · PreviewMarker (preview mode only): ui.label in text.primary with the info glyph aligned to its first line,
//     spacing.3, a 1 dp line.control hairline across the column, then spacing.5. Its words are the caller's.
//   · ScrollCue: the 1 dp line.control line on the bottom block's top edge, drawn only while more content is below
//     (moreBelow). It always keeps its 1 dp of room, so the bottom block never moves when it shows.
//   · The 1 dp is topBar.hairline, the reader's hairline (P1 spec §B.1), until a consent or dialog hairline token of its
//     own lands (UI-511). It mirrors with the page: no side is named.

import React from 'react';
import { Text, View, useWindowDimensions, type NativeScrollEvent, type TextStyle } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { Icon } from '../Icon/Icon.tsx';
import { glyphOffset } from '../InlineNotice/actionLayout.ts';
import { blockGaps, listMarker } from '../LegalReader/legalDocument.ts';
import { readerSpace } from '../LegalReader/readerSpace.ts';
import { textStyle, type TextScript } from '../Text/Text.tsx';

export interface ConsentListItem {
  readonly text: string;
  /** A source qualifier, drawn on its own line under the item. */
  readonly qualifier?: string;
}

export type ConsentBlock =
  | { readonly kind: 'heading'; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string }
  | { readonly kind: 'list'; readonly items: readonly ConsentListItem[] };

export interface ConsentDocumentProps {
  readonly blocks: readonly ConsentBlock[];
  readonly script: TextScript;
  /** The preview marker, preview mode only (a PreviewMarker). */
  readonly marker?: React.ReactNode;
  readonly testID?: string;
}

// React Native lays 'left' at the paragraph's start, the right under RTL (as the LegalReader).
const START: TextStyle = { textAlign: 'left' };

export function ConsentDocument({ blocks, script, marker, testID = 'consentDocument' }: ConsentDocumentProps) {
  const tokens = useTokens();
  const space = readerSpace(tokens);
  const gaps = blockGaps(blocks.map((b) => (b.kind === 'list' ? { kind: 'list' as const, items: [] } : b)), space);
  const selection = tokens.color.selection.hex;
  const heading = textStyle(tokens, 'title', script, 'primary');
  const body = textStyle(tokens, 'body', script, 'primary');
  const bullet = textStyle(tokens, 'body', script, 'secondary');
  const legal = textStyle(tokens, 'legal', script, 'secondary');
  return (
    <View testID={testID}>
      {marker !== undefined && <View testID={`${testID}.marker`}>{marker}</View>}
      <View testID={`${testID}.blocks`}>
        {blocks.map((block, i) => {
          const gap = i === 0 ? undefined : { marginTop: gaps[i] };
          if (block.kind === 'heading') {
            return (
              <Text key={i} testID={`${testID}.heading`} accessibilityRole="header" selectable selectionColor={selection} style={[START, heading, gap]}>
                {block.text}
              </Text>
            );
          }
          if (block.kind === 'paragraph') {
            return (
              <Text key={i} testID={`${testID}.paragraph`} selectable selectionColor={selection} style={[START, body, gap]}>
                {block.text}
              </Text>
            );
          }
          return (
            <View key={i} testID={`${testID}.list`} role="list" style={gap}>
              {block.items.map((item, j) => (
                <View key={j} testID={`${testID}.list.item`} role="listitem" style={[ROW, j > 0 ? { marginTop: space.listItemGap } : undefined]}>
                  <View testID={`${testID}.list.marker`} style={{ width: space.listIndent }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                    <Text style={[START, bullet]}>{listMarker(false, j)}</Text>
                  </View>
                  <View style={FILL}>
                    <Text testID={`${testID}.list.text`} selectable selectionColor={selection} style={[START, body]}>
                      {item.text}
                    </Text>
                    {item.qualifier !== undefined && (
                      <Text testID={`${testID}.list.qualifier`} selectable selectionColor={selection} style={[START, legal]}>
                        {item.qualifier}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const ROW = { flexDirection: 'row', alignItems: 'flex-start' } as const;
const FILL = { flex: 1 } as const;

export interface PreviewMarkerProps {
  /** The marker's words (consent.preview.marker), the caller's. */
  readonly label: string;
  readonly script: TextScript;
  readonly testID?: string;
}

export function PreviewMarker({ label, script, testID = 'previewMarker' }: PreviewMarkerProps) {
  const tokens = useTokens();
  const { fontScale } = useWindowDimensions();
  const { base, color } = tokens;
  const glyph = base.icon.xs;
  return (
    <View testID={testID} style={{ marginBottom: base.spacing['5'] }}>
      <View style={[ROW, { gap: base.spacing['3'] }]}>
        <View
          testID={`${testID}.glyph`}
          style={{ marginTop: glyphOffset(base.type.ui.label[script].lineHeight, fontScale, glyph) }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Icon name="info" size="xs" tone="primary" />
        </View>
        <Text testID={`${testID}.label`} style={[START, FILL, textStyle(tokens, 'label', script, 'primary')]}>
          {label}
        </Text>
      </View>
      <View testID={`${testID}.hairline`} style={{ marginTop: base.spacing['3'], height: base.topBar.hairline, backgroundColor: color.line.control.hex }} />
    </View>
  );
}

/** Whether the scroll has more content below its viewport (half a pixel's tolerance). Anything not finite says yes. */
export function moreBelow(e: Pick<NativeScrollEvent, 'contentOffset' | 'layoutMeasurement' | 'contentSize'>): boolean {
  const seen = e.contentOffset.y + e.layoutMeasurement.height;
  if (!Number.isFinite(seen) || !Number.isFinite(e.contentSize.height)) return true;
  return seen < e.contentSize.height - 0.5;
}

export interface ScrollCueProps {
  /** More content is below (moreBelow on the page's scroll). */
  readonly visible: boolean;
  readonly testID?: string;
}

export function ScrollCue({ visible, testID = 'scrollCue' }: ScrollCueProps) {
  const { base, color } = useTokens();
  return (
    <View
      testID={testID}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ height: base.topBar.hairline, backgroundColor: visible ? color.line.control.hex : 'transparent' }}
    />
  );
}
