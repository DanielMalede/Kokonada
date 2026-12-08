// The F10 scenes' bodies (G8, the designer's capture plan of 2026-12-01 §7): one per component, each drawing the states the
// plan lists that a still frame can show, through the component's public props only.
//
//   · Synthetic: every word is the lab's own (never a catalog's, never legal copy), every person is invented, and a press
//     does nothing but count. No real user data is drawn.
//   · States a still launch cannot show (mid-press, keyboard or D-pad focus, a fade in flight, a voiced announcement) are
//     not faked here: the capture plan files them as owed (TASKS), never as a picture of something else.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AiDisclosure, Announcer, AppleSignInSlot, Avatar, Button, Checkbox, ConnectionBanner, EmotionListSheet, ErrorState,
  GoogleSignInButton, Heading, Icon, IconButton, LabModeProvider, LegalLinks, Link, NavBar, NavItem, PagerDots, ProgressText,
  ReservedSlot, ScreenFrame, Sheet, StatusMark, Text, TextField, TopBar, VoiceText,
  type IconName, type IconSize, type IconTone, type NavTab, type TypeRole,
} from '../../v2/components';
import type { StatusMarkKind } from '../../v2/components/StatusMark/StatusMark';
import { BASE, DIRECTIONS } from '../../v2/tokens/tokens.generated';
import type { F10Item, F10Script } from './f10Ids';
import { GOOGLE_IMAGES } from './googleImages';
import { StateLabel, type F10BodyProps } from './F10Stage';

const NOOP = () => {};
/** A press the emulator proof must see (RA-9): a logcat line the harness never reads as a lab line. */
const labPress = (id: string) => () => console.log(`F10_PRESS ${id}`);

/** The lab's own words, by script. */
const W: Readonly<Record<F10Script, Readonly<Record<string, string>>>> = {
  latin: {
    go: 'Continue', more: 'Another option', skip: 'Skip', long: 'A longer action label that has to wrap at the largest text size',
    back: 'Back', close: 'Close', field: 'Year', link: 'A sample link', hint: 'A sample hint, read after the label',
    check: 'I agree to a sample statement that wraps beside its box at the largest size',
    progress: 'Working on it', progress2: 'Almost there', said: 'A sample announcement',
    title: 'A sample page title', display: 'Sample display', body: 'Body text on the ground, in the lab\'s own words.',
    numbers: 'Step 2 of 3', tab1: 'Session', tab2: 'Body', tab3: 'Archive', pushed: 'A long pushed title that wraps at the largest size',
    profile: 'Your profile', down: 'No connection', downBody: 'The sample server cannot be reached right now.', retry: 'Try again',
    reconnecting: 'Reconnecting', back2: 'Back online', error: 'Something went wrong in this sample', privacy: 'Privacy policy',
    terms: 'Terms of use', legalHint: 'Opens the document', voice: 'Place a point where you are', step: 'Step', sheetTitle: 'Choose a feeling',
    row: 'Sample row', rowLong: 'a longer entry that wraps at the largest text size',
    google: 'Sign in with Google', inline: 'Reconnecting, inline', reserved: 'RESERVED · not final', sheetBody: 'Sheet content in the lab\'s own words. It scrolls when it is longer than the panel.',
    pseudo: 'Pseudo text at the budget: this line stands in for the held sentence and runs to the length the spec allows for it, no more.',
  },
  hebrew: {
    go: 'המשך', more: 'אפשרות אחרת', skip: 'דילוג', long: 'תווית פעולה ארוכה יותר שצריכה להישבר בגודל הטקסט הגדול ביותר',
    back: 'חזרה', close: 'סגירה', field: 'שנה', link: 'קישור לדוגמה', hint: 'רמז לדוגמה, שנקרא אחרי התווית',
    check: 'אני מסכים להצהרה לדוגמה שנשברת לצד התיבה בגודל הגדול ביותר',
    progress: 'עובדים על זה', progress2: 'כמעט שם', said: 'הודעה לדוגמה',
    title: 'כותרת עמוד לדוגמה', display: 'תצוגה לדוגמה', body: 'טקסט גוף על הרקע, במילים של המעבדה.',
    numbers: 'שלב 2 מתוך 3', tab1: 'מפגש', tab2: 'גוף', tab3: 'ארכיון', pushed: 'כותרת ארוכה של עמוד פנימי שנשברת בגודל הגדול ביותר',
    profile: 'הפרופיל שלך', down: 'אין חיבור', downBody: 'אי אפשר להגיע לשרת לדוגמה כרגע.', retry: 'ניסיון נוסף',
    reconnecting: 'מתחבר מחדש', back2: 'החיבור חזר', error: 'משהו השתבש בדוגמה הזו', privacy: 'מדיניות הפרטיות',
    terms: 'תנאי השימוש', legalHint: 'פותח את המסמך', voice: 'הניחו נקודה איפה שאתם', step: 'שלב', sheetTitle: 'בחירת תחושה',
    row: 'שורה לדוגמה', rowLong: 'רשומה ארוכה יותר שנשברת בגודל הטקסט הגדול ביותר',
    google: 'כניסה לדוגמה עם Google', inline: 'מתחבר מחדש, בשורה', reserved: 'RESERVED · not final', sheetBody: 'תוכן הגיליון במילים של המעבדה. הוא נגלל כשהוא ארוך מהלוח.',
    pseudo: 'טקסט מדומה בתקציב: השורה הזו עומדת במקום המשפט המוחזק ומגיעה לאורך שהמפרט מתיר לו, לא יותר מזה בכלל.',
  },
};

const Row = ({ children }: { readonly children: React.ReactNode }) => <View style={styles.row}>{children}</View>;

const ICONS: readonly IconName[] = ['back', 'check', 'close', 'info', 'person', 'session', 'body', 'archive'];
const SIZES: readonly IconSize[] = ['xs', 's', 'm'];
// The other tones at m: primary is the sizes' rows already.
const TONES: readonly IconTone[] = ['secondary', 'onInk'];

function C01({ face }: F10BodyProps) {
  const ink = DIRECTIONS.abyss.color[face].text.primary.hex;
  return (
    <>
      {SIZES.map((size) => (
        <React.Fragment key={size}>
          <StateLabel>{`${size} · primary`}</StateLabel>
          <Row>{ICONS.map((name) => <Icon key={name} name={name} size={size} testID={`f10.c01.${name}.${size}`} />)}</Row>
        </React.Fragment>
      ))}
      {TONES.map((tone) => (
        <React.Fragment key={tone}>
          <StateLabel>{`m · ${tone}`}</StateLabel>
          <View style={tone === 'onInk' ? [styles.row, { backgroundColor: ink }] : styles.row}>
            {ICONS.map((name) => <Icon key={name} name={name} tone={tone} />)}
          </View>
        </React.Fragment>
      ))}
    </>
  );
}

function C02({ script, tier }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>ink · idle</StateLabel>
      <Button label={w.go} variant="ink" script={script} tier={tier} onPress={NOOP} />
      <StateLabel>ink · busy</StateLabel>
      <Button label={w.go} variant="ink" script={script} tier={tier} onPress={NOOP} busy />
      <StateLabel>secondary · idle</StateLabel>
      <Button label={w.more} variant="secondary" script={script} tier={tier} onPress={NOOP} />
      <StateLabel>text · ui.label · height 48 (target)</StateLabel>
      <Button label={w.skip} variant="text" script={script} tier={tier} onPress={NOOP} testID="f10.c02.text48" />
      <StateLabel>text · ui.label · height 56 (cta)</StateLabel>
      <Button label={w.skip} variant="text" height="cta" script={script} tier={tier} onPress={NOOP} testID="f10.c02.text56" />
      <StateLabel>text · align center</StateLabel>
      <Button label={w.close} variant="text" align="center" script={script} tier={tier} onPress={NOOP} testID="f10.c02.textCentre" />
      <StateLabel>ink · long label</StateLabel>
      <Button label={w.long} variant="ink" script={script} tier={tier} onPress={NOOP} />
    </>
  );
}

function C03({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>back · close · idle</StateLabel>
      <Row>
        <IconButton name="back" label={w.back} onPress={NOOP} testID="f10.c03.back" />
        <IconButton name="close" label={w.close} onPress={NOOP} testID="f10.c03.close" />
        <IconButton name="back" label={w.back} tone="secondary" onPress={NOOP} />
      </Row>
      <StateLabel>at a TopBar edge</StateLabel>
      <TopBar variant="pushed" title={w.title} back={{ label: w.back, onPress: NOOP }} script={script} />
    </>
  );
}

const ROLES: readonly TypeRole[] = ['display', 'title', 'body', 'label', 'nav', 'legal', 'caption'];

function C04({ face, script }: F10BodyProps) {
  const w = W[script];
  const color = DIRECTIONS.abyss.color[face];
  return (
    <>
      {ROLES.map((role) => (
        <Text key={role} role={role} script={script}>{`${role} · ${w.numbers}`}</Text>
      ))}
      {(['ground', 'surface1', 'surface2'] as const).map((surface) => (
        <View key={surface} style={[styles.panel, { backgroundColor: color[surface].hex }]}>
          <StateLabel>{surface}</StateLabel>
          {(['primary', 'secondary', 'tertiary'] as const).map((tone) => (
            <Text key={tone} role="body" script={script} tone={tone}>{`${tone} · ${w.body}`}</Text>
          ))}
        </View>
      ))}
    </>
  );
}

function C05({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>title · start · focusOnMount</StateLabel>
      <Heading script={script} focusOnMount>{w.title}</Heading>
      <StateLabel>title · centre</StateLabel>
      <Heading script={script} align="center">{w.title}</Heading>
      <StateLabel>display · start</StateLabel>
      <Heading script={script} level="display">{w.display}</Heading>
      <StateLabel>display · centre</StateLabel>
      <Heading script={script} level="display" align="center">{w.display}</Heading>
    </>
  );
}

function C06({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>idle · with hint</StateLabel>
      <Link label={w.link} script={script} onPress={NOOP} accessibilityHint={w.hint} />
      <StateLabel>long · wraps</StateLabel>
      <Link label={w.long} script={script} onPress={NOOP} />
    </>
  );
}

function C07({ script }: F10BodyProps) {
  const w = W[script];
  const [filled, setFilled] = useState('1990');
  const [empty, setEmpty] = useState('');
  return (
    <>
      <StateLabel>empty</StateLabel>
      <TextField value={empty} onChangeText={setEmpty} label={w.field} script={script} maxLength={4} testID="f10.c07.empty" />
      <StateLabel>filled</StateLabel>
      <TextField value={filled} onChangeText={setFilled} label={w.field} script={script} maxLength={4} returnKeyType="done" testID="f10.c07.filled" />
    </>
  );
}

function C08({ script, tier }: F10BodyProps) {
  const w = W[script];
  const [checked, setChecked] = useState(true);
  return (
    <>
      <StateLabel>unchecked</StateLabel>
      <Checkbox checked={false} onChange={NOOP} label={w.check} script={script} tier={tier} />
      <StateLabel>checked</StateLabel>
      <Checkbox checked={checked} onChange={setChecked} label={w.check} script={script} tier={tier} />
      <StateLabel>checked · busy</StateLabel>
      <Checkbox checked onChange={NOOP} label={w.check} script={script} tier={tier} busy />
    </>
  );
}

// The held body slot with pseudo-text over it (UI-482): the budget's words drawn on the slot's own top, so a capture at
// font 1.0, 1.5 and 2.0 shows whether the held lines hold them. The words overflow the outline rather than clip, so a
// slot too short shows. The legal slot below keeps its outline and tag clear.
function C09({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>reservedPlace · lab on</StateLabel>
      <ReservedSlot kind="reservedPlace" id="f10.place" tag={w.reserved} minHeight={BASE.spacing['10']} testID="f10.c09.place" />
      <StateLabel>reservedPlace · lab off (no space, 0 × 0)</StateLabel>
      <LabModeProvider value={false}>
        <ReservedSlot kind="reservedPlace" id="f10.placeOff" tag={w.reserved} minHeight={BASE.spacing['10']} testID="f10.c09.labOff" />
      </LabModeProvider>
      <StateLabel>heldCopy · body · 3 lines, 6 at 2.0 · pseudo-text over it</StateLabel>
      <View>
        <ReservedSlot kind="heldCopy" id="f10.held.body" role="body" script={script} lines={3} lines2x={6} testID="f10.c09.heldBody" />
        <View style={styles.over} pointerEvents="none">
          <Text role="body" script={script} testID="f10.c09.pseudo">{w.pseudo}</Text>
        </View>
      </View>
      <StateLabel>heldCopy · legal · 4 lines, 8 at 2.0</StateLabel>
      <ReservedSlot kind="heldCopy" id="f10.held.legal" tag={w.reserved} role="legal" script={script} lines={4} lines2x={8} testID="f10.c09.heldLegal" />
    </>
  );
}

// The reserved line: the outline is the lab's, drawn around the inline ProgressText, so its box (the line the delayed ones
// hold from mount at opacity 0) shows in a still frame. The 400 ms before the delayed words show is a filmstrip (UI-485).
function C10({ face, script, tier }: F10BodyProps) {
  const w = W[script];
  const line = DIRECTIONS.abyss.color[face].line.control.hex;
  return (
    <>
      <StateLabel>centre</StateLabel>
      <ProgressText label={w.progress} script={script} tier={tier} testID="f10.c10.centre" />
      <StateLabel>start</StateLabel>
      <ProgressText label={w.progress2} script={script} tier={tier} align="start" testID="f10.c10.start" />
      <StateLabel>inline · start (no delay, no fade)</StateLabel>
      <View testID="f10.c10.reserved" style={[styles.outline, { borderColor: line }]}>
        <ProgressText label={w.inline} script={script} tier={tier} align="start" inline testID="f10.c10.inline" />
      </View>
    </>
  );
}

function C11({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>one message (voiced once; nothing drawn)</StateLabel>
      <Announcer message={w.said} />
      <Text role="body" script={script} tone="secondary">{w.said}</Text>
    </>
  );
}

function C12({ script, tier, bottomInset }: F10BodyProps) {
  const w = W[script];
  return (
    <View style={styles.fill}>
      <ScreenFrame
        insets={{ top: 0, bottom: bottomInset }}
        footer={<Button label={w.go} variant="ink" script={script} tier={tier} onPress={NOOP} />}
        testID="f10.c12.frame"
      >
        <Heading script={script}>{w.title}</Heading>
        <Text role="body" script={script}>{w.body}</Text>
      </ScreenFrame>
    </View>
  );
}

const tabs = (w: Readonly<Record<string, string>>): readonly [NavTab, NavTab, NavTab] => [
  { key: 'session', icon: 'session', label: w.tab1 },
  { key: 'body', icon: 'body', label: w.tab2 },
  { key: 'archive', icon: 'archive', label: w.tab3 },
];

function H01({ script, tier }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      {(['session', 'body', 'archive'] as const).map((key) => (
        <React.Fragment key={key}>
          <StateLabel>{`${key} active`}</StateLabel>
          <NavBar items={tabs(w)} selected={key} onSelect={NOOP} script={script} tier={tier} testID={`f10.h01.${key}`} />
        </React.Fragment>
      ))}
    </>
  );
}

function H02({ script, tier }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>selected · unselected</StateLabel>
      <Row>
        <View style={styles.fill}><NavItem icon="session" label={w.tab1} selected onPress={NOOP} script={script} tier={tier} /></View>
        <View style={styles.fill}><NavItem icon="body" label={w.tab2} selected={false} onPress={NOOP} script={script} tier={tier} /></View>
      </Row>
    </>
  );
}

function H03({ script, tier }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>root · with Avatar</StateLabel>
      <TopBar variant="root" end={<Avatar letter="D" label={w.profile} onPress={NOOP} script={script} tier={tier} />} />
      <StateLabel>pushed · long title · hairline</StateLabel>
      <TopBar variant="pushed" title={w.pushed} back={{ label: w.back, onPress: NOOP }} script={script} hairline />
      <StateLabel>pushed · no hairline</StateLabel>
      <TopBar variant="pushed" title={w.title} back={{ label: w.back, onPress: NOOP }} script={script} />
      <StateLabel>modal · close · hairline</StateLabel>
      <TopBar variant="modal" title={w.title} close={{ label: w.close, onPress: NOOP }} script={script} hairline />
    </>
  );
}

function H04({ script, tier }: F10BodyProps) {
  const w = W[script];
  // Invented monograms: a Latin letter, a Hebrew letter, a digit, a letter with a combining mark, and no letter (the glyph).
  const letters: readonly (string | null)[] = ['D', 'ד', '7', 'é', null];
  return (
    <>
      <StateLabel>Latin · Hebrew · digit · combining · glyph</StateLabel>
      <Row>{letters.map((letter, i) => <Avatar key={i} letter={letter} label={w.profile} onPress={NOOP} script={script} tier={tier} />)}</Row>
    </>
  );
}

function H05({ script, tier }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>down</StateLabel>
      <ConnectionBanner state="down" title={w.down} body={w.downBody} retry={{ label: w.retry, onPress: labPress('h05.retry') }} script={script} tier={tier} />
      <StateLabel>reconnecting</StateLabel>
      <ConnectionBanner state="reconnecting" label={w.reconnecting} script={script} tier={tier} />
      <StateLabel>backOnline</StateLabel>
      <ConnectionBanner state="backOnline" label={w.back2} script={script} tier={tier} />
    </>
  );
}

const KINDS: readonly StatusMarkKind[] = ['notice', 'done', 'off', 'unavailable'];

function H06({ script }: F10BodyProps) {
  const w = W[script];
  const lines: ReadonlyArray<readonly [IconSize, TypeRole]> = [['xs', 'legal'], ['s', 'body'], ['m', 'title']];
  return (
    <>
      {lines.map(([size, role]) => (
        <React.Fragment key={size}>
          <StateLabel>{`${size} beside ${role}`}</StateLabel>
          <View style={styles.markRow}>
            <StatusMark kind="notice" size={size} line={{ role, script }} />
            <View style={styles.markText}><Text role={role} script={script}>{w.body}</Text></View>
          </View>
        </React.Fragment>
      ))}
      <StateLabel>s · primary</StateLabel>
      <StatusMark kind="notice" size="s" tone="primary" />
      <StateLabel>s · secondary</StateLabel>
      <StatusMark kind="notice" size="s" testID="f10.h06.secondary" />
      <StateLabel>kind · notice · done · off · unavailable (s)</StateLabel>
      <Row>{KINDS.map((kind) => <StatusMark key={kind} kind={kind} size="s" testID={`f10.h06.${kind}`} />)}</Row>
    </>
  );
}

function H07({ script, tier }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>tab · retry only</StateLabel>
      <ErrorState title={w.error} retry={{ label: w.retry, onPress: NOOP }} script={script} tier={tier} testID="f10.h07.tab" />
      <StateLabel>modal · retry and close</StateLabel>
      <ErrorState title={w.error} retry={{ label: w.retry, onPress: NOOP }} close={{ label: w.close, onPress: NOOP }} script={script} tier={tier} testID="f10.h07.modal" />
    </>
  );
}

function H08({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>one link</StateLabel>
      <LegalLinks items={[{ doc: 'privacy', label: w.privacy }]} onOpen={NOOP} hint={w.legalHint} script={script} testID="f10.h08.one" />
      <StateLabel>two links</StateLabel>
      <LegalLinks items={[{ doc: 'privacy', label: w.privacy }, { doc: 'terms', label: w.terms }]} onOpen={NOOP} hint={w.legalHint} script={script} testID="f10.h08.two" />
    </>
  );
}

function H09({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>m · centre</StateLabel>
      <VoiceText script={script}>{w.voice}</VoiceText>
      <StateLabel>l · centre</StateLabel>
      <VoiceText script={script} size="l">{w.voice}</VoiceText>
      <StateLabel>m · start</StateLabel>
      <VoiceText script={script} align="start">{w.voice}</VoiceText>
    </>
  );
}

function H10({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>held (no approved sentence)</StateLabel>
      <AiDisclosure copy={() => null} script={script} labTag={w.reserved} testID="f10.h10.held" />
      <StateLabel>pseudo-text at the budget</StateLabel>
      <AiDisclosure copy={() => w.pseudo} script={script} testID="f10.h10.filled" />
    </>
  );
}

function H11({ script, tier }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      {[0, 1, 2].map((index) => (
        <React.Fragment key={index}>
          <StateLabel>{`index ${index} of 3`}</StateLabel>
          <PagerDots count={3} index={index} label={`${w.step} ${index + 1}`} tier={tier} testID={`f10.h11.${index}`} />
        </React.Fragment>
      ))}
    </>
  );
}

function H12({ script, tier, bottomInset }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <Text role="body" script={script}>{w.body}</Text>
      <Sheet visible onClose={NOOP} tier={tier} bottomInset={bottomInset} testID="f10.h12.sheet">
        <Heading script={script}>{w.title}</Heading>
        <Text role="body" script={script}>{w.sheetBody}</Text>
        <Button label={w.close} variant="text" script={script} tier={tier} onPress={NOOP} />
      </Sheet>
    </>
  );
}

function H13({ script, tier, bottomInset }: F10BodyProps) {
  return <EmotionList script={script} tier={tier} bottomInset={bottomInset} count={8} />;
}

// D335-2: H13's four-item state, the panel shrunk to a short list.
function H16({ script, tier, bottomInset }: F10BodyProps) {
  return <EmotionList script={script} tier={tier} bottomInset={bottomInset} count={4} />;
}

function EmotionList({ script, tier, bottomInset, count }: Omit<F10BodyProps, 'face'> & { readonly count: 4 | 8 }) {
  const w = W[script];
  // Neutral placeholders, never affect words (D335-1): the list's words are the page's. In the eight-item list the last
  // one wraps at 2.0.
  const items = [1, 2, 3, 4, 5, 6, 7, 8].slice(0, count).map((n, i) => ({
    key: `row${n}`,
    label: n === 8 ? `${w.row} ${n}, ${w.rowLong}` : `${w.row} ${n}`,
    point: { x: Math.cos(i) * 0.5, y: Math.sin(i) * 0.5 },
  }));
  return (
    <>
      <Text role="body" script={script}>{w.body}</Text>
      <EmotionListSheet visible title={w.sheetTitle} closeLabel={w.close} items={items} onPlace={NOOP} onClose={NOOP} script={script} tier={tier} bottomInset={bottomInset} />
    </>
  );
}

function H14({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>idle</StateLabel>
      <GoogleSignInButton images={GOOGLE_IMAGES} label={w.google} onPress={NOOP} testID="f10.h14.idle" />
      <StateLabel>busy</StateLabel>
      <GoogleSignInButton images={GOOGLE_IMAGES} label={w.google} onPress={NOOP} busy testID="f10.h14.busy" />
    </>
  );
}

function H15({ script }: F10BodyProps) {
  const w = W[script];
  return (
    <>
      <StateLabel>Android: draws nothing (bounds 0 × 0)</StateLabel>
      <AppleSignInSlot tag={w.reserved} testID="f10.h15.slot" />
    </>
  );
}

export const F10_BODIES: Readonly<Record<F10Item, (p: F10BodyProps) => React.ReactNode>> = {
  c01: C01, c02: C02, c03: C03, c04: C04, c05: C05, c06: C06, c07: C07, c08: C08, c09: C09, c10: C10, c11: C11, c12: C12,
  h01: H01, h02: H02, h03: H03, h04: H04, h05: H05, h06: H06, h07: H07, h08: H08, h09: H09, h10: H10, h11: H11, h12: H12,
  h13: H13, h14: H14, h15: H15, h16: H16,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: BASE.spacing['4'] },
  fill: { flex: 1 },
  panel: { paddingHorizontal: BASE.spacing['3'], paddingBottom: BASE.spacing['3'], marginTop: BASE.spacing['3'] },
  markRow: { flexDirection: 'row', alignItems: 'flex-start', gap: BASE.spacing['3'] },
  markText: { flex: 1 },
  over: { position: 'absolute', top: 0, start: 0, end: 0 },
  outline: { borderWidth: DIRECTIONS.abyss.button.keyline, borderStyle: 'dashed' },
});
