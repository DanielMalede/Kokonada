// LegalLinks (F10 group F, the legal group; P1 A.1 item 6, P11 S.1 item 3): the row of the legal documents a page links.
//
//   · One Link per document, in the caller's order: ui.body, text.primary, underlined, each a row of at least target.min.
//     Side by side, 24 apart, wrapping when they do not fit (P11 S.1 item 3); the age page passes one.
//   · No copy of its own: each label is the caller's bound constant (PRIVACY_POLICY_LABEL, TERMS_OF_USE_LABEL, with their
//     Hebrew twins on the held branch), and the hint is the caller's legal.reader.hint for every link.
//   · A press hands the document's name to the caller's opener (ShellPorts.links.openLegalDoc), which opens P1's reader. It
//     never holds or opens an address, and cannot fail to open (P1 A.1 item 6; the closure test bans Linking and openURL).
//   · It mirrors with the page: the first document sits at the start.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { Link } from '../Link/Link.tsx';
import type { TextScript } from '../Text/Text.tsx';

/** The documents P1's reader holds (P1 §B). */
export type LegalDoc = 'privacy' | 'terms';

export interface LegalLinkItem<D extends LegalDoc = LegalDoc> {
  readonly doc: D;
  /** The bound label, resolved by the caller. */
  readonly label: string;
}

export interface LegalLinksProps {
  /** The privacy policy alone (the age page), or the privacy policy then the terms (sign-in); never one document twice
   *  (#329 RA-9). */
  readonly items: readonly [LegalLinkItem<'privacy'>] | readonly [LegalLinkItem<'privacy'>, LegalLinkItem<'terms'>];
  /** Opens the document in the reader (ShellPorts.links.openLegalDoc). */
  readonly onOpen: (doc: LegalDoc) => void;
  /** The links' hint, resolved by the caller (legal.reader.hint). */
  readonly hint: string;
  readonly script: TextScript;
  readonly testID?: string;
}

export function LegalLinks({ items, onOpen, hint, script, testID = 'legalLinks' }: LegalLinksProps) {
  const tokens = useTokens();
  return (
    <View testID={testID} style={[styles.row, { columnGap: tokens.base.spacing['7'] }]}>
      {items.map((item) => (
        <Link key={item.doc} label={item.label} script={script} accessibilityHint={hint} onPress={() => onOpen(item.doc)} testID={`${testID}.${item.doc}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'stretch' },
});
