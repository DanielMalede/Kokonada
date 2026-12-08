// P1.legalDoc{doc} (B1 P1 charter §2 "The legal reader route"; spec §B; DEC-194 items 88 and 89): the
// one in-app reader, a modal over whatever the machine resolves, before sign-in too. It shares P9 and
// P14's openLegalDoc.
//   · The document comes from the injected resolveLegalDoc (src/app binds the real documents, the lab the
//     sample); this file imports nothing under src/legal/documents (P1-R2-3).
//   · The address is the bound constant, passed to the reader as a prop (P1-R2-5): selectable, never a
//     link. No network module, no Linking, no WebView (item 89).
//   · Back and Close pop it (beforeRemove observed, never prevented).
//   · Until the held branch bundles the documents the resolver returns null: the route then shows the
//     hosted address alone with Close (no state is designed for it; the RA-121 gate keeps the route out
//     of a production table until then).

import React from 'react';
import { View } from 'react-native';
import { ScreenFrame } from '../../../design/v2/components/ScreenFrame/ScreenFrame.tsx';
import { Text } from '../../../design/v2/components/Text/Text.tsx';
import { TopBar } from '../../../design/v2/components/TopBar/TopBar.tsx';
import { LegalReader, type LegalBlock, type LegalDocument } from '../../../design/v2/components/LegalReader/index.ts';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../../../design/v2/insets/systemInsets.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import type { LegalDoc, LegalDocName } from './contract.ts';
import { useShell } from './shellContext.ts';
import { useHeldText } from '../copy/RegulatedText.tsx';

/** A bundled document as the F10 reader reads it: each section is a heading, then its paragraphs. */
export function toReaderDocument(doc: LegalDoc): LegalDocument {
  const blocks: LegalBlock[] = [];
  for (const section of doc.sections) {
    blocks.push({ kind: 'heading', text: section.heading });
    for (const p of section.paragraphs) blocks.push({ kind: 'paragraph', text: p });
  }
  return { title: doc.title, version: String(doc.version), dateLabel: doc.dateLabel, blocks };
}

export interface LegalDocRouteProps {
  readonly route: { readonly params?: { readonly doc?: LegalDocName } };
  readonly navigation: { goBack(): void };
}

export function LegalDocRoute({ route, navigation }: LegalDocRouteProps) {
  const { ports, tier, language, script, privacy } = useShell();
  const copy = useCopy();
  const held = useHeldText();
  const tokens = useTokens();
  const insets = useSystemInsets();
  const doc: LegalDocName = route.params?.doc === 'terms' ? 'terms' : 'privacy';
  const address = doc === 'privacy' ? privacy.url : '';
  const bundled = ports.links.resolveLegalDoc(doc, language);
  const close = () => navigation.goBack();
  const closeLabel = copy.text('legal.reader.close' as never);

  if (bundled !== null) {
    return (
      <LegalReader
        document={toReaderDocument(bundled)}
        script={script}
        address={address}
        lines={{
          current: () => held('legal.reader.online'),
          version: (version, date) => copy.text('legal.reader.version' as never, { version, date }),
        }}
        closeLabel={closeLabel}
        onClose={close}
        tier={tier}
        insets={{ top: insets.top, bottom: insets.bottom }}
      />
    );
  }
  return (
    <ScreenFrame insets={{ top: 0, bottom: insets.bottom }} testID="legalDoc.frame">
      <View style={{ marginHorizontal: -tokens.direction.layout.gutter }}>
        <TopBar variant="modal" title="" topInset={insets.top} close={{ label: closeLabel, onPress: close }} script={script} />
      </View>
      {address !== '' && (
        <View style={{ marginTop: tokens.base.spacing['7'] }}>
          <Text role="legal" script={script} tone="secondary" selectable testID="legalDoc.address">{address}</Text>
        </View>
      )}
    </ScreenFrame>
  );
}
