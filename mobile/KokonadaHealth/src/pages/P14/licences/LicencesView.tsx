// P14.licences (B3 P14 spec §2 "P14.licences", §3–§5; charter §1 P14-D, §4). Loaded only when the route opens
// (RA-123): route.ts requires this module on the route's first render, and only this module imports the notices.
//
//   · A virtualised SectionList: fonts (the per-family OFL texts, CMP-117), packages (generated, RA-122), Android
//     libraries (the curated native list, never empty at the cutover).
//   · Row: the name and version (ui.body, text.primary, LTR-isolated) over the licence id (ui.legal, text.secondary);
//     a button named about.licences.row.a11y, at least row.twoLine tall.
//   · A tap opens the Sheet (P5 §0.5): the name (a heading that takes focus) with close, the copyright lines, then the
//     full licence text in ui.legal, text.primary, selectable, an LTR block left-aligned in both directions; never
//     capped or truncated (DSN-037). The Sheet fades over motion.respond, or the reduced fade at the still tier.

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { Heading } from '../../../design/v2/components/Heading/Heading.tsx';
import { IconButton } from '../../../design/v2/components/IconButton/IconButton.tsx';
import { Sheet } from '../../../design/v2/components/Sheet/Sheet.tsx';
import { Text } from '../../../design/v2/components/Text/Text.tsx';
import { TopBar } from '../../../design/v2/components/TopBar/TopBar.tsx';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../../../design/v2/insets/systemInsets.ts';
import { useMotionPolicy } from '../../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import { useAboutPorts, type AboutNavigation } from '../AboutPage.tsx';
import { buildLicenceSections, licenceParagraphs, scriptOf, type LicenceRow } from '../aboutModel.ts';
import { NATIVE_NOTICES } from './nativeNotices.ts';
import { FONT_NOTICES, LICENCE_TEMPLATES, NOTICE_TEXTS, PACKAGE_NOTICES } from './notices.generated.ts';

const FSI = '⁨';
const PDI = '⁩';
const isolate = (s: string) => `${FSI}${s}${PDI}`;

export interface LicencesViewProps {
  readonly navigation?: Pick<AboutNavigation, 'goBack'>;
}

export function LicencesView({ navigation }: LicencesViewProps) {
  const { motion } = useAboutPorts();
  const tier = useMotionPolicy(motion);
  const copy = useCopy();
  const tokens = useTokens();
  const insets = useSystemInsets();
  const script = scriptOf(copy.locale);
  const sp = tokens.base.spacing;
  const gutter = tokens.direction.layout.gutter;

  const sections = useMemo(
    () =>
      buildLicenceSections({ fonts: FONT_NOTICES, packages: PACKAGE_NOTICES, texts: NOTICE_TEXTS, native: NATIVE_NOTICES, templates: LICENCE_TEMPLATES }).map((s) => ({
        id: s.id,
        title: copy.text(`about.licences.section.${s.id}`),
        data: s.data,
      })),
    [copy],
  );

  // the open licence stays mounted through the fade-out; visible drives the Sheet
  const [open, setOpen] = useState<LicenceRow | null>(null);
  const [visible, setVisible] = useState(false);

  const renderItem = ({ item }: { readonly item: LicenceRow }) => (
    <Pressable
      testID={`licences.row.${item.key}`}
      onPress={() => {
        setOpen(item);
        setVisible(true);
      }}
      accessibilityRole="button"
      accessibilityLabel={copy.text('about.licences.row.a11y', { name: item.name, licence: item.licence })}
      style={[styles.row, { minHeight: tokens.base.row.twoLine, paddingHorizontal: gutter }]}
    >
      <View testID="licences.row" style={styles.rowText}>
        <Text role="body" script="latin" testID="licences.row.name">
          {isolate(item.version === null ? item.name : `${item.name} ${item.version}`)}
        </Text>
        <Text role="legal" script="latin" tone="secondary" testID="licences.row.licence">
          {isolate(item.licence)}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View testID="licences" style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]}>
      <TopBar
        variant="pushed"
        title={copy.text('about.licences.title')}
        back={{ label: copy.text('shell.back'), onPress: () => navigation?.goBack() }}
        script={script}
        topInset={insets.top}
        testID="licences.topBar"
      />
      <SectionList
        testID="licences.list"
        sections={sections}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        renderSectionHeader={({ section }) => (
          <View style={{ paddingHorizontal: gutter, paddingTop: sp['7'], paddingBottom: sp['3'], backgroundColor: tokens.color.ground.hex }}>
            <Heading script={script} testID={`licences.section.${section.id}`}>
              {section.title}
            </Heading>
          </View>
        )}
        initialNumToRender={16}
        windowSize={7}
        contentContainerStyle={[styles.column, { maxWidth: tokens.base.content.maxWidth, paddingBottom: insets.bottom + sp['7'] }]}
        showsVerticalScrollIndicator
      />
      <Sheet visible={visible} onClose={() => setVisible(false)} onClosed={() => setOpen(null)} tier={tier} topInset={insets.top} bottomInset={insets.bottom} testID="licences.sheet">
        {open !== null && (
          <ScrollView testID="licences.sheet.scroll" contentContainerStyle={styles.sheetContent}>
            <View style={styles.sheetHead}>
              <View style={styles.fill}>
                <Heading script="latin" focusOnMount testID="licences.sheet.title">
                  {open.name}
                </Heading>
              </View>
              <IconButton name="close" label={copy.text('shell.modal.close')} onPress={() => setVisible(false)} testID="licences.sheet.close" />
            </View>
            <View testID="licences.sheet.block" style={[styles.ltr, { marginTop: sp['4'] }]}>
              {open.copyright.map((line, i) => (
                <Text key={line} role="legal" script="latin" tone="secondary" selectable testID={`licences.sheet.copyright.${i}`}>
                  {line}
                </Text>
              ))}
              {licenceParagraphs(open.text, open.copyright).map((paragraph, i) => (
                <View key={i} style={{ marginTop: i === 0 ? sp['5'] : sp['4'] }}>
                  <Text role="legal" script="latin" selectable testID={`licences.sheet.text.${i}`}>
                    {paragraph}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { width: '100%', alignSelf: 'center' },
  row: { justifyContent: 'center' },
  rowText: { direction: 'ltr' },
  sheetHead: { flexDirection: 'row', alignItems: 'center' },
  // the Sheet's panel already insets its content by the gutter: no second padding here (the close sits at the column's end)
  sheetContent: { paddingBottom: 0 },
  // licence texts are LTR blocks, left-aligned in both directions (spec §4)
  ltr: { direction: 'ltr', alignItems: 'flex-start' },
});
