// EmotionListSheet (F10 group A; P10 §1 "The list", §2 List, §5, §7; DEC-195 FY-6; RA-128, RA-153): the list of every place
// on the plate, in a Sheet. PlateEntry (hero.listEntry) is the only path to it; a screen-reader user places a point here.
//
//   · The title (list.title) is a header that takes TalkBack's focus when the sheet opens. Then one row per place, each a
//     button of at least row.min (56), its label in ui.body, text.primary, start-aligned, never capped. Then Close
//     (list.close), a text Button. The rows scroll when they do not fit (font 2.0): the list takes the panel's shrink
//     below the top inset (#329's RA-1).
//   · Keyboard or D-pad focus on a row draws the focus ring (D329-1); the list leaves the ring's room on every side.
//   · A row hands its point to the caller's onPlace: the same callback, under the same 3-point cap, as a tap (RA-128). The
//     sheet sends, keeps and emits nothing (RA-39), and stays open until the caller closes it.
//   · Close, back and a tap on the scrim call onClose. Back closes the sheet before anything else (RA-153, the Sheet's
//     handler). Focus back to the plate node on close is the page's (P10 §5): onClosed is the Sheet's, once its fade-out
//     has unmounted the window, so the page moves focus only when nothing covers the plate.
//   · Every word and every point is the caller's (P2's list.* keys). No haptic (P10 §4).

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Button } from '../Button/Button.tsx';
import { Heading } from '../Heading/Heading.tsx';
import type { PlatePoint } from '../Plate/geometry.ts';
import { Sheet } from '../Sheet/Sheet.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface EmotionListItem {
  readonly key: string;
  /** The place's name, resolved by the caller (list.item.*). */
  readonly label: string;
  /** The point a choice places. */
  readonly point: PlatePoint;
}

export interface EmotionListSheetProps {
  readonly visible: boolean;
  readonly title: string;
  readonly closeLabel: string;
  readonly items: readonly EmotionListItem[];
  readonly onPlace: (point: PlatePoint) => void;
  readonly onClose: () => void;
  /** The Sheet's onClosed: once, after a finished fade-out has unmounted its window (P10 §5: focus back to the plate). */
  readonly onClosed?: () => void;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly topInset?: number;
  readonly bottomInset?: number;
  readonly testID?: string;
}

export function EmotionListSheet({ visible, title, closeLabel, items, onPlace, onClose, onClosed, script, tier, topInset, bottomInset, testID = 'emotionList' }: EmotionListSheetProps) {
  const tokens = useTokens();
  const { base } = tokens;
  // Room for a row's focus ring (D329-1): the list reaches out by the ring's size and pads its content back by the same,
  // so the ring is never clipped and the labels stay on the column.
  const out = base.focus.offset + base.focus.width;
  return (
    <Sheet visible={visible} onClose={onClose} onClosed={onClosed} tier={tier} topInset={topInset} bottomInset={bottomInset} testID={`${testID}.sheet`}>
      <Heading script={script} level="title" focusOnMount testID={`${testID}.title`}>
        {title}
      </Heading>
      <ScrollView
        style={[styles.list, { marginTop: base.spacing['3'], marginHorizontal: -out }]}
        contentContainerStyle={{ paddingHorizontal: out, paddingVertical: out }}
      >
        {items.map((item) => (
          <EmotionListRow key={item.key} item={item} onPlace={onPlace} script={script} testID={testID} />
        ))}
      </ScrollView>
      <View style={[styles.close, { marginTop: base.spacing['3'] }]}>
        <Button variant="text" label={closeLabel} onPress={onClose} script={script} tier={tier} testID={`${testID}.close`} />
      </View>
    </Sheet>
  );
}

interface EmotionListRowProps {
  readonly item: EmotionListItem;
  readonly onPlace: (point: PlatePoint) => void;
  readonly script: TextScript;
  readonly testID: string;
}

/** One place: a button of at least row.min that draws the focus ring under keyboard or D-pad focus (D329-1, WCAG 2.4.7). */
function EmotionListRow({ item, onPlace, script, testID }: EmotionListRowProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  const id = `${testID}.item.${item.key}`;
  return (
    <Pressable
      testID={id}
      onPress={() => onPlace(item.point)}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      style={[styles.row, { minHeight: tokens.base.row.min }]}
    >
      <Text testID={`${id}.label`} style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'primary')]}>
        {item.label}
      </Text>
      <FocusRing visible={focused} radius={tokens.direction.radius.xs} testID={`${id}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 0, flexShrink: 1 },
  row: { justifyContent: 'center' },
  close: { alignItems: 'flex-end' },
});
