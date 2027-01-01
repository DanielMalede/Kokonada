// P11 the age check (prototype V.age, L460): a birth month and year, a consent to keep the result, the privacy-policy link. The
// pickers are drawn here and the choice stays in this screen's memory: the birth date is never stored or sent (the age
// contract), the store only learns "16-17" or "under 16" from checkAge. Under 16 goes to the dead end.
// Layout from he-dark/age.json: the pebble at its scene (195, 250, r 84); the title (voice.m, centred) at y 372 with a 14 px
// line under it; two glass picks at y 540 (64 high, 12 apart, 30 from each edge); the consent line at y 624 and the privacy
// link under it; the primary at bottom 60, 262 wide.
import React, { useEffect, useRef, useState } from 'react';
import { View, type ScrollView } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { Glyph, PrimaryButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, space } from '../../../app/theme/pebble';
import { InnerScroll, useLeaveLayer } from '../../../design/pg/components/layers';
import { Chip } from '../../../design/pg/components/Selection';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { useBackToClose } from '../../../design/pg/surface/modalLayer';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { LARGE_TEXT } from '../../../design/pg/components/metrics';
import type { StrKey } from '../../../i18n/v3/t';
import { useEndNote, useWithdrawRefused } from '../../P12/v3/entryState';
import { CheckLine, EntryFrame, GlassNote, GlassSelect, PROTO, SmallLink, useProtoY } from '../../P12/v3/entryKit';
import { M } from '../../P12/v3/entryMetrics';
import { entryDraft, useDraftEnds } from '../../P12/v3/entryDraft';
import { YEAR_COLS, YEAR_START, nearestYearIndex, yearScrollOffset } from './ageYears';

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const EDGE = 30 - PROTO.padX;
const CTA_INSET = 64 - PROTO.padX;

/** Chips laid in rows of `cols`, each row an equal split: the prototype's repeat(3|4, 1fr) grid with an 8 gap. */
function ChipGrid({ cols, children, onRowLayout }: { cols: number; children: React.ReactElement[]; onRowLayout?: (h: number) => void }) {
  const rows: React.ReactElement[][] = [];
  for (let i = 0; i < children.length; i += cols) rows.push(children.slice(i, i + cols));
  return (
    <View testID={`chip-grid-${cols}`} style={{ gap: space.s8 }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.s8 }} onLayout={i === 0 && onRowLayout ? (e) => onRowLayout(e.nativeEvent.layout.height) : undefined}>
          {row.map((chip) => <View key={chip.key} style={{ flex: 1 }}>{chip}</View>)}
          {Array.from({ length: cols - row.length }, (_, k) => <View key={`pad${k}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

export function AgeScreen() {
  const tr = useT();
  const a = useActions();
  const { leave } = useLeaveLayer();
  const { c } = useUi();
  const y = useProtoY();
  const { note: endNote, clear: clearEndNote } = useEndNote();
  const endText = endNote ? (endNote.kind === 'deletedOn' ? tr('age.end.deletedOn', { at: endNote.at }) : tr(endNote.kind === 'out' ? 'age.end.out' : 'age.end.deleted')) : null;
  const refused = useWithdrawRefused();
  useDraftEnds();
  // Kept above the screen while the policy is read (D-9), never stored.
  const [month, setMonth] = useState<number | null>(() => entryDraft.read().month);
  const [year, setYear] = useState<number | null>(() => entryDraft.read().year);
  const [consented, setConsented] = useState(() => entryDraft.read().ageConsent);
  useEffect(() => { entryDraft.write({ month, year, ageConsent: consented }); }, [month, year, consented]);
  const { fontScale } = usePG();
  // :211 — from large text the pickers are two columns.
  const monthCols = fontScale >= LARGE_TEXT ? 2 : 3;
  const yearCols = fontScale >= LARGE_TEXT ? 2 : YEAR_COLS;
  const [picker, setPicker] = useState<'m' | 'y' | null>(null);
  const [invalid, setInvalid] = useState(false);

  /** The sheet falls as it stands, and is let go when it is down (T-7). */
  const falls = useRef(false);
  const shut = () => { falls.current = true; leave(() => { falls.current = false; setPicker(null); }); };
  // L986: Android's back on the year steps back to the month; on the month the sheet's own listener closes it.
  // Once the year is chosen its sheet falls, and there is no step back from it (RA-10).
  useBackToClose(picker === 'y', () => { if (!falls.current) setPicker('m'); });

  const band = month && year ? a.ageBand(month, year) : null;
  const minor = band === 'minor';
  const bounds = a.ageBounds();
  const years: number[] = [];
  for (let yr = bounds.max; yr >= bounds.min; yr--) years.push(yr);

  const go = () => {
    if (!month || !year) return;
    clearEndNote();
    const r = a.checkAge(month, year, consented);
    if (r === 'ok' || r === 'blocked') entryDraft.clear();
    setInvalid(r === 'invalid');
  };
  // The month leads straight to the year (:964); the year ends the choice.
  const choose = (k: 'm' | 'y', v: number) => {
    setInvalid(false);
    // A tick given under other words is not an agreement to these (D-8): a change of band takes it back.
    const m = k === 'm' ? v : month;
    const yr = k === 'y' ? v : year;
    if ((m && yr ? a.ageBand(m, yr) === 'minor' : false) !== minor) setConsented(false);
    if (k === 'm') { setMonth(v); setPicker('y'); } else { setYear(v); shut(); }
  };
  // The year list opens centred on the chosen year, or on 2000 (:1394).
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [rowH, setRowH] = useState(0);
  const [viewH, setViewH] = useState(0);
  const centre = nearestYearIndex(years, year ?? YEAR_START);
  useEffect(() => {
    if (picker === 'y' && rowH > 0 && viewH > 0) scroller.current?.scrollTo({ y: yearScrollOffset(centre, rowH, space.s8, viewH, yearCols), animated: false });
  }, [picker, rowH, viewH, centre, yearCols]);

  // The title block ends at 372 + 37 (title) + 8 + 21 (line) = 438; the picks start at 540.
  const picksGap = y(M.agePicksY, { shift: false }) - y(M.ageTitleEndY, { shift: false });

  return (
    <View style={{ flex: 1 }}>
      <EntryFrame testID="age" covered={picker !== null} footerBottom={60} footerInset={CTA_INSET + PROTO.padX}
        footer={<PrimaryButton label={tr('common.continue')} disabled={!month || !year || !consented || band === 'invalid'} onPress={go} />}>
        <View testID="age-title-block" style={{ marginTop: y(endText || refused ? M.ageTitleNoteY : M.ageTitleY), marginHorizontal: EDGE, alignItems: 'center' }}>
          {endText ? <View style={{ alignSelf: 'stretch', marginBottom: M.ageNoteGap }}><GlassNote testID="age-end-note" text={endText} /></View> : null}
          {refused ? <View style={{ alignSelf: 'stretch', marginBottom: M.ageNoteGap }}><GlassNote testID="age-wd-note" text={tr('vault.c.pendingLogin')} /></View> : null}
          <Txt v="voiceM" style={{ textAlign: 'center' }}>{tr('age.title')}</Txt>
          <Txt v="label" tone={2} style={{ textAlign: 'center', marginTop: space.s8, lineHeight: M.ageSubLine }}>{tr('age.sub')}</Txt>
        </View>
        <View testID="age-picks" style={{ flexDirection: 'row', gap: space.s12, marginTop: picksGap, marginHorizontal: EDGE }}>
          <GlassSelect testID="age-month" label={tr('age.month')} value={month ? tr(`month.${month}` as StrKey) : tr('age.choose')} accessibilityLabel={tr('age.monthLabel')} onPress={() => setPicker('m')} />
          <GlassSelect testID="age-year" label={tr('age.year')} value={year ? String(year) : tr('age.choose')} accessibilityLabel={tr('age.yearLabel')} onPress={() => setPicker('y')} />
        </View>
        <View style={{ marginTop: space.s20, marginHorizontal: EDGE }}>
          <CheckLine testID="age-consent" label={tr(minor ? 'age.consent18' : 'age.consent')} hint={tr('age.consentWhy')} checked={consented} onChange={setConsented} disabled={!month || !year}>
            <Txt v="label" style={{ lineHeight: 14 * 1.4 }}>{tr(minor ? 'age.consent18' : 'age.consent')}</Txt>
          </CheckLine>
          <View testID="age-legal-line" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s8, rowGap: space.s4, marginTop: space.s4 }}>
            <Txt v="caption" tone={2}>{tr('age.controller')} ·</Txt>
            <SmallLink testID="age-privacy" label={tr('age.privacy')} onPress={() => a.openDoc('privacy')} align="start" />
          </View>
        </View>
        {invalid || band === 'invalid' ? <View style={{ marginTop: space.s12 }}><GlassNote role="alert" testID="age-invalid" text={tr('age.invalid')} /></View> : null}
      </EntryFrame>
      {picker ? (
        <Sheet onClose={shut} testID="age-picker">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt v="voiceS">{tr(picker === 'm' ? 'age.monthLabel' : 'age.yearLabel')}</Txt>
            <Pressable48 testID="age-picker-close" onPress={shut} accessibilityLabel={tr('common.close')} scaleOnPress={false}>
              <Glyph name="close" sizeDp={22} color={rgba(c.text1)} />
            </Pressable48>
          </View>
          {picker === 'm' ? (
            <ChipGrid cols={monthCols}>
              {MONTHS.map((m) => <Chip key={m} testID={`age-m-${m}`} label={tr(`month.${m}` as StrKey)} selected={month === m} onPress={() => choose('m', m)} />)}
            </ChipGrid>
          ) : (
            <InnerScroll ref={scroller} testID="age-year-list" style={{ maxHeight: 340 }} onLayout={(e) => setViewH(e.nativeEvent.layout.height)}>
              <ChipGrid cols={yearCols} onRowLayout={setRowH}>
                {years.map((yr) => <Chip key={yr} testID={`age-y-${yr}`} label={String(yr)} selected={year === yr} onPress={() => choose('y', yr)} />)}
              </ChipGrid>
            </InnerScroll>
          )}
        </Sheet>
      ) : null}
    </View>
  );
}
