// P1·AGE, the ask (B1 P1 spec §A.1–A.3; charter §3, §4). One neutral question before anything else.
//   · Frame: plain ground, no chrome; a scroll between an empty top row and the fixed bottom Well (F5: it
//     rides on the keyboard). No autofocus.
//   · Values live in page memory only: cleared on submit and on unmount, never logged. A reset of the age
//     state remounts this page (the route keys it by ageEpoch), so a reset is empty and unticked.
//   · The box gates Continue; `consented` is read from the box at press time, never from the Well.
//   · Back dispatches the exit first and never prevents the default (item 81); only while this root is
//     focused, so back inside the reader pops the reader.
//   · The privacy row opens the in-app reader through the shell's port, never openURL (DEC-194 item 88).
//   · The R slots (title, notice, controller line, consent label) render held until M4 (§0.3).

import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../../design/v2/components/Button/Button.tsx';
import { Checkbox } from '../../../design/v2/components/Checkbox/Checkbox.tsx';
import { Icon } from '../../../design/v2/components/Icon/Icon.tsx';
import { LegalLinks } from '../../../design/v2/components/LegalLinks/LegalLinks.tsx';
import { Text } from '../../../design/v2/components/Text/Text.tsx';
import { TextField } from '../../../design/v2/components/TextField/TextField.tsx';
import { ScreenFrame } from '../../../design/v2/components/ScreenFrame/ScreenFrame.tsx';
import { InlineNotice } from '../../../design/v2/components/InlineNotice/index.ts';
import { Well } from '../../../design/v2/components/Well/index.ts';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../../../design/v2/insets/systemInsets.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import type { AgeNotice } from '../navigation/contract.ts';
import { useShell } from '../navigation/shellContext.ts';
import { useScreenFocus } from '../navigation/useScreenFocus.ts';
import { RegulatedText, useHeldText } from '../copy/RegulatedText.tsx';
import { checkAnswer, normaliseDigits } from './ageInput.ts';

/** The pinned focus order (spec §6 "Age ask order"; D345-8): the view order TalkBack walks. */
export const AGE_FOCUS_ORDER = [
  'age.notice',
  'copy.age.title',
  'copy.age.notice',
  'copy.age.controller',
  'age.privacy',
  'age.month',
  'age.year',
  'age.invalid',
  'age.consent',
  'age.well',
] as const;

/** The frame lays the viewport out again after the keyboard opens: scroll after that. */
const KEYBOARD_SETTLE_MS = 150;

type Invalid = 'month' | 'year' | 'future' | null;

export interface AgePageProps {
  readonly notice: AgeNotice;
}

export function AgePage({ notice }: AgePageProps) {
  const { ports, tier, language, script, privacy } = useShell();
  const copy = useCopy();
  const held = useHeldText();
  const tokens = useTokens();
  const insets = useSystemInsets();
  const focused = useScreenFocus();
  const space = tokens.base.spacing;

  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [monthJudged, setMonthJudged] = useState(false);
  const [yearJudged, setYearJudged] = useState(false);
  const [ticked, setTicked] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const keyboard = insets.keyboard ?? 0;
  const yearRef = useRef<React.ComponentRef<typeof import('react-native').TextInput>>(null);

  // The keyboard opening shrinks the viewport to the strip above the Well: once the frame has settled, show the end of the
  // ask (the consent row is its last line) so it never hides behind the keyboard (B1 designer 003).
  useEffect(() => {
    if (keyboard <= 0) return undefined;
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), KEYBOARD_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [keyboard]);

  // Unmount clears page memory by construction (state dies with the page); the reset remount does the same.
  useEffect(() => {
    if (!focused) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      ports.age.exit('back');
      return false; // never prevented: the default handler exits
    });
    return () => sub.remove();
  }, [focused, ports.age]);

  const bounds = ports.age.yearBounds();
  const birth = { month: month === '' ? Number.NaN : Number(month), year: year === '' ? Number.NaN : Number(year) };
  const check = checkAnswer(birth.month, birth.year, bounds, new Date());
  const valid = month !== '' && year.length === 4 && check === 'ok';

  let invalid: Invalid = null;
  if (monthJudged && month !== '' && check === 'invalidMonth') invalid = 'month';
  else if (yearJudged && year !== '' && check === 'invalidYear') invalid = 'year';
  else if (monthJudged && yearJudged && check === 'future') invalid = 'future';

  const invalidText = invalid === 'month'
    ? copy.text('age.invalid.month' as never)
    : invalid === 'year'
      ? copy.text('age.invalid.year' as never, { min: bounds.min, max: bounds.max })
      : invalid === 'future'
        ? copy.text('age.invalid.future' as never)
        : null;

  const submit = () => {
    // Re-checked by the page at press time (a press during a held hide does nothing unless both hold).
    if (!valid || !ticked) return;
    ports.age.submit({ month: birth.month, year: birth.year, consented: true, language });
    setMonth('');
    setYear('');
    setTicked(false);
    setMonthJudged(false);
    setYearJudged(false);
  };

  const noticeBody = notice === 'sessionEnded'
    ? copy.text('shell.notice.sessionEnded' as never)
    : notice === 'signInIncomplete'
      ? copy.text('shell.notice.signInIncomplete' as never)
      : null;
  const hasNotice = noticeBody !== null || notice === 'accountDeleted';

  const footer = (
    <View testID="age.well" style={{ paddingTop: space['5'], paddingBottom: space['7'] }}>
      <Well actionShown={valid && ticked} hint={copy.text('age.hint' as never)} script={script} tier={tier} host="button" hintAlign="start">
        <Button label={copy.text('age.continue' as never)} variant="ink" height="cta" script={script} tier={tier} onPress={submit} testID="age.continue" />
      </Well>
    </View>
  );

  return (
    <ScreenFrame scroll insets={{ top: insets.top, bottom: insets.bottom, keyboard: insets.keyboard }} footer={footer} scrollRef={scrollRef} testID="age.frame">
      <View style={{ height: tokens.base.topBar.height }} />
      {hasNotice && (
        <View testID="age.notice" style={{ marginBottom: space['7'] }}>
          {noticeBody !== null
            ? <InlineNotice body={noticeBody} script={script} testID="age.notice.inline" />
            : <RegulatedText k="shell.notice.accountDeleted" role="body" script={script} />}
        </View>
      )}
      {!hasNotice && <View style={{ height: space['8'] }} />}
      <RegulatedText k="age.title" role="display" script={script} />
      <View style={{ height: space['5'] }} />
      <RegulatedText k="age.notice" role="legal" script={script} tone="secondary" />
      <View style={{ height: space['3'] }} />
      <RegulatedText k="age.controller" role="legal" script={script} tone="secondary" selectable noBreakAddresses />
      <View style={{ height: space['3'] }} />
      <View testID="age.privacy">
        <LegalLinks
          items={[{ doc: 'privacy', label: privacy.label }]}
          onOpen={(doc) => ports.links.openLegalDoc(doc)}
          hint={held('legal.reader.hint')}
          script={script}
          testID="age.privacy"
        />
      </View>
      <View style={[styles.row, { marginTop: space['7'] }]}>
        <View style={{ marginEnd: space['5'] }}>
          <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ marginBottom: space['3'] }}>
            <Text role="label" script={script} tone="secondary">{copy.text('age.field.month' as never)}</Text>
          </View>
          <TextField
            value={month}
            onChangeText={(t) => {
              const next = normaliseDigits(t).slice(0, 2);
              setMonth(next);
              if (next.length === 2) setMonthJudged(true);
            }}
            onBlur={() => setMonthJudged(true)}
            label={copy.text('age.field.month' as never)}
            script={script}
            maxLength={2}
            minWidth={space['10'] * 2}
            returnKeyType="next"
            onSubmitEditing={() => yearRef.current?.focus()}
            testID="age.month"
          />
        </View>
        <View>
          <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ marginBottom: space['3'] }}>
            <Text role="label" script={script} tone="secondary">{copy.text('age.field.year' as never)}</Text>
          </View>
          <TextField
            value={year}
            onChangeText={(t) => {
              const next = normaliseDigits(t).slice(0, 4);
              setYear(next);
              if (next.length === 4) setYearJudged(true);
            }}
            onBlur={() => setYearJudged(true)}
            label={copy.text('age.field.year' as never)}
            script={script}
            maxLength={4}
            minWidth={space['10'] * 3}
            returnKeyType="done"
            onSubmitEditing={() => { setYearJudged(true); setMonthJudged(true); if (valid && ticked) submit(); }}
            inputRef={yearRef}
            testID="age.year"
          />
        </View>
      </View>
      <View testID="age.invalid" accessibilityLiveRegion="polite" style={[styles.invalid, { marginTop: space['3'], minHeight: invalidText !== null ? undefined : 0 }]}>
        {invalidText !== null && (
          <>
            <Icon name="info" size="xs" tone="primary" />
            <View style={[styles.flex, { marginStart: space['3'] }]}>
              <Text role="body" script={script} testID="age.invalid.text">{invalidText}</Text>
            </View>
          </>
        )}
      </View>
      <View style={{ marginTop: space['5'] }}>
        <Checkbox checked={ticked} onChange={setTicked} label={held('age.consent.label')} script={script} tier={tier} testID="age.consent" />
        {held('age.consent.label') === '' && <RegulatedText k="age.consent.label" role="body" script={script} testID="age.consent.held" />}
      </View>
      {/* The Well is the frame's own footer, below the scroll; this keeps the last line clear of it at large type. */}
      <View testID="age.endSpacer" style={{ height: space['7'] }} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  invalid: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
});
