// P14 · About (B3 P14 spec §2–§5; charter §1, §3, §4). In one quiet place: what Kokonada is and is not, which version
// this is, who runs it, whose work it is built on, and how to reach a person.
//
//   · Pushed: TopBar back + about.title over a scrolling ScreenFrame; P1's strip sits under it (P1's layout).
//   · Every R key renders through the copy port: while held it is a heldCopy ReservedSlot at its §6 budget, so the
//     page never moves when the text lands, and no regulated word is typed here (T11). The medical lines are
//     MedicalDisclaimer's held slots (RA-139 b).
//   · The contact never collapses: the bound address as a mailto Link, exactly; a rejected open shows about.mail.none
//     and the address as selectable text (RA-121: canOpenURL is never asked).
//   · Privacy and terms open P1's reader once bundled (M4); web deletion opens the browser once hosted (CMP-082), and a
//     rejection shows about.link.openFailed with the address (RA-139 a).
//   · The licence list is the pushed route P14.licences (P14-D), loaded only when it opens (RA-123).
//   · Legal text is never capped: no numberOfLines, adjustsFontSizeToFit or maxFontSizeMultiplier (DSN-037).

import React, { createContext, useCallback, useContext, useReducer, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AboutPorts } from '../../app/ports/about.ts';
import { Announcer } from '../../design/v2/components/Announcer/Announcer.tsx';
import { Heading } from '../../design/v2/components/Heading/Heading.tsx';
import { Link } from '../../design/v2/components/Link/Link.tsx';
import { ListRow } from '../../design/v2/components/ListRow/ListRow.tsx';
import { MedicalDisclaimer, type MedicalKey } from '../../design/v2/components/MedicalDisclaimer/MedicalDisclaimer.tsx';
import { useLabMode } from '../../design/v2/components/ReservedSlot/labMode.tsx';
import { ReservedSlot } from '../../design/v2/components/ReservedSlot/ReservedSlot.tsx';
import { ScreenFrame } from '../../design/v2/components/ScreenFrame/ScreenFrame.tsx';
import { Text, type TextScript, type TypeRole } from '../../design/v2/components/Text/Text.tsx';
import { TopBar } from '../../design/v2/components/TopBar/TopBar.tsx';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../../design/v2/insets/systemInsets.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { PRIVACY_POLICY_LABEL } from '../../legal/legalLinks.ts';
import { initialOpenState, legalRows, openReducer, operatorLine, scriptOf, showsGarmin } from './aboutModel.ts';
import { P14_R_BUDGETS, type P14RegulatedKey } from './copy/keys.ts';

const AboutPortsContext = createContext<AboutPorts | null>(null);

/** P1's AppRoot wraps the routes in this with the about adapter and the shell's motion ports. */
export function AboutPortsProvider({ ports, children }: { readonly ports: AboutPorts; readonly children?: ReactNode }) {
  return <AboutPortsContext.Provider value={ports}>{children}</AboutPortsContext.Provider>;
}

/** P14's ports; fails loudly with no provider above, never a guess. */
export function useAboutPorts(): AboutPorts {
  const ports = useContext(AboutPortsContext);
  if (ports === null) throw new Error('P14 needs an AboutPortsProvider above it');
  return ports;
}

/** The navigation members a P14 screen uses; the native stack passes them as the `navigation` prop. */
export interface AboutNavigation {
  goBack(): void;
  navigate(name: 'P14.licences'): void;
}

export interface AboutPageProps {
  readonly navigation?: AboutNavigation;
}

/** An R key: its approved text, or its held slot at the §6 budget. */
function Regulated({ k, role, script, tone = 'primary' }: { readonly k: P14RegulatedKey; readonly role: TypeRole; readonly script: TextScript; readonly tone?: 'primary' | 'secondary' }) {
  const copy = useCopy();
  const lab = useLabMode();
  const r = copy.resolve(k);
  if (r.kind === 'text') {
    return (
      <Text role={role} script={script} tone={tone} testID={k}>
        {r.text}
      </Text>
    );
  }
  const b = P14_R_BUDGETS[k];
  return <ReservedSlot kind="heldCopy" id={k} role={role} script={script} lines={b.lines[script]} lines2x={b.lines2x[script]} tag={lab ? `${k} · held` : undefined} testID={`${k}.held`} />;
}

export function AboutPage({ navigation }: AboutPageProps) {
  const { about, Mark } = useAboutPorts();
  const copy = useCopy();
  const tokens = useTokens();
  const insets = useSystemInsets();
  const lab = useLabMode();
  const script = scriptOf(copy.locale);
  const sp = tokens.base.spacing;
  const [opens, dispatch] = useReducer(openReducer, initialOpenState);

  const version = about.version();
  const versionArgs = { name: version.name, code: version.code };
  const versionLine = copy.text('about.version', versionArgs);
  const versionA11y = version.commit === null ? versionLine : copy.text('about.version.a11y', { ...versionArgs, commit: version.commit });

  const openMail = useCallback(async () => dispatch({ target: 'mail', result: await about.openMail() }), [about]);
  const openWeb = useCallback(async () => dispatch({ target: 'webDeletion', result: await about.openWebDeletion() }), [about]);
  const medical = (key: MedicalKey) => {
    const r = copy.resolve(key);
    return r.kind === 'text' ? r.text : null;
  };
  const readerHint = (() => {
    const r = copy.resolve('legal.reader.hint');
    return r.kind === 'text' ? r.text : undefined;
  })();

  const section = (id: string, titleKey: string, children: ReactNode) => (
    <View testID={`about.section.${id}`} style={{ marginTop: sp['8'] }}>
      <Heading script={script} testID={`about.section.${id}.title`}>
        {copy.text(titleKey)}
      </Heading>
      <View style={{ marginTop: sp['3'] }}>{children}</View>
    </View>
  );

  const failedLine = (id: string, key: string, address: string) => (
    <View testID={id} style={{ marginTop: sp['3'] }}>
      <Text role="body" script={script} tone="secondary" testID={key}>
        {copy.text(key)}
      </Text>
      <View style={styles.ltr}>
        <Text role="body" script="latin" selectable testID={`${id}.address`}>
          {address}
        </Text>
      </View>
    </View>
  );

  const rowHeld = (id: string) => (
    <ReservedSlot kind="heldCopy" id={id} role="body" script={script} lines={2} lines2x={3} tag={lab ? `${id} · held` : undefined} testID={`${id}.held`} />
  );

  // A row whose document or words are not here yet reserves its place only in the lab (the page-stability capture); on the phone it
  // is left out rather than drawn as a blank gap. The policy row is the one fixed link (PRIVACY_POLICY_LABEL, as P9's).
  const heldRow = (key: string, id: string) => (lab ? <View key={key}>{rowHeld(id)}</View> : null);
  const legal = legalRows(about).map((row) => {
    const id = `about.legal.${row.id}`;
    if (row.id !== 'privacy' && row.state === 'held') return heldRow(row.id, id);
    if (row.id === 'privacy') {
      if (row.state === 'held' && lab) return heldRow(row.id, id);
      return <Link key={row.id} label={PRIVACY_POLICY_LABEL} script={script} onPress={() => about.openLegalDoc('privacy')} accessibilityHint={readerHint} testID={id} />;
    }
    const labelKey = row.id === 'terms' ? 'about.terms.label' : 'about.webDeletion.label';
    const label = copy.resolve(labelKey);
    if (label.kind !== 'text') return heldRow(row.id, id);
    if (row.id === 'terms') {
      return <Link key={row.id} label={label.text} script={script} onPress={() => about.openLegalDoc('terms')} accessibilityHint={readerHint} testID={id} />;
    }
    return (
      <View key={row.id}>
        <Link label={label.text} script={script} onPress={openWeb} accessibilityHint={copy.text('about.link.browserHint')} testID={id} />
        {opens.webDeletion && about.webDeletionUrl !== null && failedLine('about.link', 'about.link.openFailed', about.webDeletionUrl)}
      </View>
    );
  });

  // The operator line only when a distinct operator is named ("Kokonada, operated by Kokonada." says nothing).
  const operatorResolved = copy.resolve('about.controller');
  const operator: { readonly kind: 'held' } | { readonly kind: 'text'; readonly text: string } | null =
    operatorResolved.kind !== 'text' ? { kind: 'held' } : operatorLine(operatorResolved.text) === null ? null : { kind: 'text', text: operatorResolved.text };

  const announcement = opens.mail ? copy.text('about.mail.none') : opens.webDeletion ? copy.text('about.link.openFailed') : null;

  return (
    <View testID="about" style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]}>
      <TopBar
        variant="pushed"
        title={copy.text('about.title')}
        back={{ label: copy.text('shell.back'), onPress: () => navigation?.goBack() }}
        script={script}
        topInset={insets.top}
        testID="about.topBar"
      />
      <ScreenFrame scroll insets={{ top: 0, bottom: insets.bottom }} testID="about.frame">
        <View testID="about.header" style={[styles.centre, { marginTop: sp['8'] }]}>
          {Mark !== undefined && (
            <View testID="about.mark" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginBottom: sp['5'] }}>
              <Mark size={tokens.base.brand.mark.page} />
            </View>
          )}
          {/* The mark is the page's identity: a second "Kokonada" title under it says it twice. Without a mark, the wordmark stands in. */}
          {Mark === undefined && (
            <Text role="title" script="latin" align="center" testID="about.wordmark">
              {copy.text('brand.wordmark')}
            </Text>
          )}
          <View testID="about.version" accessible accessibilityLabel={versionA11y} style={[styles.ltr, { marginTop: sp['5'] }]}>
            <Text role="body" script={script} tone="secondary" align="center" selectable testID="about.version.line">
              {versionLine}
            </Text>
            {version.commit !== null && (
              <View style={{ marginTop: sp['2'] }}>
                <Text role="body" script={script} tone="secondary" align="center" selectable testID="about.buildId">
                  {copy.text('about.buildId', { commit: version.commit })}
                </Text>
              </View>
            )}
          </View>
        </View>

        {section(
          'what',
          'about.section.what',
          <>
            <Regulated k="about.whatItIs" role="body" script={script} />
            <View style={{ marginTop: sp['4'] }}>
              <MedicalDisclaimer copy={medical} script={script} variant="content" labTag={lab ? 'legal.medical · held' : undefined} testID="about.medical" />
            </View>
          </>,
        )}

        {section(
          'contact',
          'about.section.contact',
          <>
            <Regulated k="about.contact.line" role="body" script={script} />
            <View style={styles.ltr}>
              <Link label={about.contactAddress} script="latin" onPress={openMail} testID="about.contact.mail" />
            </View>
            {opens.mail && failedLine('about.mail', 'about.mail.none', about.contactAddress)}
          </>,
        )}

        {section('accessibility', 'about.section.accessibility', <Regulated k="about.accessibility.statement" role="body" script={script} />)}

        {section(
          'legal',
          'about.section.legal',
          <>
            {legal}
            {operator !== null && (
              <View style={{ marginTop: sp['3'] }}>
                {operator.kind === 'held' ? <Regulated k="about.controller" role="legal" script={script} tone="secondary" /> : <Text role="legal" script={script} tone="secondary" testID="about.controller">{operator.text}</Text>}
              </View>
            )}
          </>,
        )}

        {section(
          'credits',
          'about.section.credits',
          <>
            <ListRow label={copy.text('about.licences.label')} script={script} onPress={() => navigation?.navigate('P14.licences')} accessibilityRole="button" testID="about.licences" />
            {showsGarmin(about, lab) && (
              <View style={{ marginTop: sp['4'] }}>
                <Regulated k="about.garmin.tm" role="legal" script={script} tone="secondary" />
              </View>
            )}
          </>,
        )}
        <View style={{ height: sp['7'] }} />
      </ScreenFrame>
      <Announcer message={announcement} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centre: { alignItems: 'center' },
  // the version, the build ID and the address are LTR-isolated blocks in both directions (spec §4)
  ltr: { direction: 'ltr', alignSelf: 'stretch' },
});
