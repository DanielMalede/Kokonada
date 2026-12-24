// P9 the in-app document reader (V.doc, prototype.html line 633): the privacy policy, the terms, the licences, the accessibility statement and
// the record of the health-data consent. Legal copy: the prototype's text verbatim, with its bracketed placeholders
// for what the owner supplies (owner (c)). A legal surface: neutral pebble. Layout only here: the back bar, the title in the
// voice face, a glass note, and the sections separated by a hairline (a 16/500 heading over 16/1.6 body text).
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { LateFade, Txt, useUi, BackBar } from '../../../app/ui/primitives';
import { PGText } from '../../../design/pg/components/PGText';
import { Card, GlassCta, PageList, PageScroll, Para } from './kit';
import type { StrKey } from '../../../i18n/v3/t';
import type { DocId } from '../../../state/v3/accountSlice';
import { layout, rgba, space, stroke, type } from '../../../app/theme/pebble';
import { FONT_NOTICES } from './fontNotices.generated';
import { licenseRows, type LicenseRow } from './libraryLicenseRows';

const SECTIONS: Record<Exclude<DocId, 'what'>, { title: StrKey; parts: Array<[StrKey, StrKey]> }> = {
  privacy: {
    title: 'doc.privacy',
    parts: [['doc.s.who', 'doc.s.who.body'], ['doc.s.collect', 'doc.s.collect.body'], ['doc.s.why', 'doc.s.why.body'], ['doc.s.support', 'doc.s.support.body'],
      ['doc.s.where', 'doc.s.where.body'], ['doc.s.basis', 'doc.s.basis.body'], ['doc.s.how', 'doc.s.how.body'], ['doc.s.share', 'doc.s.share.body'],
      ['doc.s.required', 'doc.s.required.body'], ['doc.s.long', 'doc.s.long.body'], ['doc.s.rights', 'doc.s.rights.body'], ['doc.s.complaints', 'doc.s.complaints.body']],
  },
  terms: {
    title: 'doc.terms',
    parts: [['doc.s.service', 'doc.s.service.body'], ['doc.s.age', 'doc.s.age.body'], ['doc.s.music', 'doc.s.music.body'], ['doc.s.reporting', 'doc.s.reporting.body'], ['doc.s.changes', 'doc.s.changes.body']],
  },
  licenses: { title: 'doc.licenses', parts: [['doc.s.fonts', 'doc.s.fonts.body'], ['doc.s.libs', 'doc.s.libs.body']] },
  a11y: { title: 'doc.a11y', parts: [['doc.s.a11y', 'doc.s.a11y.body'], ['doc.s.a11yGaps', 'doc.s.a11yGaps.body'], ['doc.s.a11yWho', 'doc.s.a11yWho.body']] },
};

const CONSENT: Array<[StrKey, StrKey]> = [
  ['consent.s.who', 'consent.s.who.body'], ['consent.s.from', 'consent.s.from.body'], ['consent.s.what', 'consent.s.what.body'],
  ['consent.s.when', 'consent.s.when.body'], ['consent.s.why', 'consent.s.why.body'], ['consent.s.sees', 'consent.s.sees.body'],
  ['consent.s.keep', 'consent.s.keep.body'], ['consent.s.how', 'consent.s.how.body'],
];

// CMP-117: each bundled font family's copyright line and its full OFL text, generated from assets/fonts. The licence is
// English, so it is laid out left to right even in the Hebrew UI.
const LTR = { writingDirection: 'ltr', textAlign: 'left' } as const;

function FontNotices() {
  return (
    <>
      {FONT_NOTICES.map((n) => (
        <View key={n.family} style={{ gap: space.s4 }} testID={`font-notice-${n.family}`}>
          <Txt v="label" style={LTR}>{`${n.family} ${n.version}`}</Txt>
          <Txt v="caption" tone={2} style={LTR}>{n.copyright}</Txt>
          <Txt v="caption" tone={2} style={LTR} testID={`font-licence-${n.family}`}>{n.licence}</Txt>
        </View>
      ))}
    </>
  );
}

/** One section of a document: a hairline over it, its heading at 16/500 and its text at 16/1.6 (the prototype's `.t2` body). */
function Section({ heading, body, children, first }: { heading: string; body: string; children?: React.ReactNode; first?: boolean }) {
  const { c } = useUi();
  return (
    <View style={[{ gap: space.s4 }, first ? null : { borderTopWidth: stroke.hairline, borderColor: rgba(c.hairline), paddingTop: space.s12 - space.s2 }]}>
      <PGText step="label" weight={500} style={{ fontSize: type.body, lineHeight: type.body * 1.45, textAlign: 'left' }} accessibilityRole="header">{heading}</PGText>
      <Para size={16} line={1.6}>{body}</Para>
      {children}
    </View>
  );
}

/** The licences document: the fonts, then every shipped library and each distinct licence text once, in a virtualised list. */
function LibraryRow({ row }: { row: LicenseRow }) {
  const tr = useT();
  const { c } = useUi();
  const top = { borderTopWidth: stroke.hairline, borderColor: rgba(c.hairline), paddingTop: space.s12 - space.s2 };
  if (row.kind === 'texts') {
    return <View style={[top, { gap: space.s4 }]}><PGText step="label" weight={500} style={{ fontSize: type.body, lineHeight: type.body * 1.45, textAlign: 'left' }} accessibilityRole="header">{tr('doc.libs.texts')}</PGText></View>;
  }
  if (row.kind === 'text') {
    return (
      <View style={[top, { gap: space.s4 }]} testID={`lib-text-${row.n}`}>
        <Txt v="label" style={LTR}>{`${tr('doc.libs.textN', { n: row.n })} · ${row.licenses}`}</Txt>
        <Txt v="caption" tone={3} style={LTR}>{tr('doc.libs.usedBy', { names: row.usedBy })}</Txt>
        <Txt v="caption" tone={2} style={LTR}>{row.text}</Txt>
      </View>
    );
  }
  return (
    <View style={[top, { gap: space.s2 }]} testID={`lib-${row.name}`}>
      <Txt v="label" style={LTR}>{`${row.name} ${row.version}`}</Txt>
      <Txt v="caption" tone={2} style={LTR}>{row.copyright ? `${row.license} · ${row.copyright}` : row.license}</Txt>
      <Txt v="caption" tone={3} style={LTR}>{row.n ? tr('doc.libs.textN', { n: row.n }) : tr('doc.libs.noText')}</Txt>
    </View>
  );
}

export function DocScreen() {
  const tr = useT();
  const a = useActions();
  const { doc, grantId, withdrawPending } = useApp(useShallow((s) => ({ doc: s.doc, grantId: s.grantId, withdrawPending: s.withdrawPending })));
  const back = <BackBar label={tr('doc.back')} onPress={() => a.go(doc.back)} />;

  if (doc.id === 'what') {
    const given = !!grantId;
    return (
      <PageScroll testID="doc">
        {back}
        <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('doc.what')}</PGText>
        {/* Each part after the title fades in once the pebble has left (.efade, .35 s after .45 s). */}
        <LateFade><Para testID="doc-what-state" style={{ marginTop: -space.s4 - space.s2 }}>{tr(given ? 'doc.versionDate' : withdrawPending ? 'doc.what.wordForWord' : 'doc.what.none')}</Para></LateFade>
        <LateFade><Card><Para live={withdrawPending !== null && !given}>{tr(given ? 'doc.what.active' : withdrawPending ? 'doc.what.wordForWord' : 'doc.what.preview')}</Para></Card></LateFade>
        {CONSENT.map(([h, b], i) => <LateFade key={h}><Section first={i === 0} heading={tr(h)} body={tr(b)} /></LateFade>)}
        <LateFade><Para tone={3} size={12} line={1.5}>{tr('doc.current')}</Para></LateFade>
        {given ? null : <LateFade><GlassCta label={tr('doc.connect')} onPress={() => a.go('consent')} /></LateFade>}
      </PageScroll>
    );
  }

  const sec = SECTIONS[doc.id];
  if (doc.id === 'licenses') {
    return (
      <PageList
        testID="doc"
        data={licenseRows}
        keyExtractor={(r) => r.key}
        renderItem={({ item }) => <LibraryRow row={item} />}
        header={(
          <View style={{ gap: layout.gap, paddingBottom: layout.gap }}>
            {back}
            <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr(sec.title)}</PGText>
            <Section first heading={tr('doc.s.fonts')} body={tr('doc.s.fonts.body')}><FontNotices /></Section>
            <Section heading={tr('doc.s.libs')} body={tr('doc.s.libs.body')} />
          </View>
        )}
        footer={<Para tone={3} size={12} line={1.5}>{tr('doc.lastUpdated')}: {tr('doc.date')}</Para>}
      />
    );
  }
  return (
    <PageScroll testID="doc">
      {back}
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr(sec.title)}</PGText>
      {sec.parts.map(([h, b], i) => (
        <LateFade key={h}><Section first={i === 0} heading={tr(h)} body={tr(b)}>{h === 'doc.s.fonts' ? <FontNotices /> : null}</Section></LateFade>
      ))}
      <LateFade><Para tone={3} size={12} line={1.5}>{tr('doc.lastUpdated')}: {tr('doc.date')}</Para></LateFade>
    </PageScroll>
  );
}
