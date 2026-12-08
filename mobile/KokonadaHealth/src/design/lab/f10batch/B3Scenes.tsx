// The B3 scenes' bodies (G8, UI-516: PR-F10-B3, #342): ConsentChoicePair and ConsentDocument (P5 §11 G8-5), the Dialog
// (P6 §G8-3, P9 §G8-3, P5 §0.4; UI-517's two readings), MarkChip (P6 §G8-6), Skeleton and MomentMark (P8 §8) and
// StatusMark's B3 kinds (P6 §G8-4), each drawing the states a still frame can show, through the public props only.
//
//   · Synthetic: every word is the lab's own. The consent components get placeholder words, each marked as a lab sample
//     (never consent, legal or health copy, T11), and the Dialog's bodies are the lab's pseudo text cut to the lengths
//     G8-3 names. MarkChip draws the lab's placeholder mark, never a provider's.
//   · States a still launch cannot show are not faked: a press in flight (the pair's and the Dialog's scale), keyboard or
//     D-pad focus, the open and tap-through guards (two adb taps within 100 ms) and the Dialog's focus on onShow are filed
//     as owed (TASKS), never drawn as a picture of something else.

import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ConsentChoicePair, ConsentDocument, Dialog, DIALOG_GUARD_MS, ListRow, MarkChip, MomentMark, PreviewMarker, ScrollCue, Skeleton, StatusMark, Text,
  type ConsentBlock, type IconSize,
} from '../../v2/components';
import type { StatusMarkKind } from '../../v2/components/StatusMark/StatusMark';
import { BASE } from '../../v2/tokens/tokens.generated';
import { StateLabel } from '../f10/F10Stage';
import type { BatchScript, F10B3Item } from './batchIds';
import type { BatchBody, BatchBodyProps } from './BatchStage';
import { LAB_ART } from './labImages';
import { atLength } from './labText';

const NOOP = () => {};

/** The lab's own words, by script. Every consent placeholder carries the lab-sample mark. */
export const B3_WORDS: Readonly<Record<BatchScript, Readonly<Record<string, string>>>> = {
  latin: {
    no: 'Not this · lab sample', yes: 'Yes, this · lab sample', retry: 'Try again · lab sample',
    yesLong: 'Yes, this much longer answer has to wrap onto a second line · lab sample',
    noLong: 'Not this, a much longer answer that has to wrap onto a second line · lab sample',
    noHint: 'A lab sample hint', yesHint: 'Another lab sample hint',
    heading: 'LAB SAMPLE · a placeholder heading', heading2: 'A second placeholder heading',
    para: 'A placeholder paragraph in the lab\'s own words. It stands where the page\'s document will be and says nothing of its own.',
    para2: 'Another placeholder paragraph, a little shorter than the first.',
    item1: 'A first placeholder item', item2: 'A second placeholder item that runs long enough to wrap under its marker', item3: 'A third item',
    qualifier: 'A placeholder source line', marker: 'Lab sample · preview marker', cue: 'ScrollCue',
    page: 'A sample page under the Dialog, in the lab\'s own words.', title: 'A sample decision', titleRemove: 'Remove the sample item?',
    confirm: 'Continue', remove: 'Remove', dismiss: 'Not now', busy: 'Working on it',
    short: 'A short sample body for the Dialog.',
    pseudo: 'Pseudo text for the Dialog\'s body, in the lab\'s own words: it stands for a decision the page will word, and it runs as long as the capture asks, so the body scrolls between the pinned title and the pinned actions at the largest text size. It says nothing of its own and asks nothing; it only fills the space a real body would take, sentence after sentence, until the length the plan names is reached, and then it stops.',
    lead: 'A sample lead paragraph, in the lab\'s own words, that comes before the second paragraph of the body and says nothing of its own at all.',
    row: 'A sample provider row', done: 'Done', off: 'Off', unavailable: 'Unavailable', notice: 'A notice',
  },
  hebrew: {
    no: 'לא זה · דוגמת מעבדה', yes: 'כן, זה · דוגמת מעבדה', retry: 'ניסיון נוסף · דוגמת מעבדה',
    yesLong: 'כן, התשובה הארוכה הרבה יותר הזו צריכה להישבר לשורה שנייה · דוגמת מעבדה',
    noLong: 'לא זה, תשובה ארוכה הרבה יותר שצריכה להישבר לשורה שנייה · דוגמת מעבדה',
    noHint: 'רמז לדוגמה של המעבדה', yesHint: 'רמז נוסף לדוגמה של המעבדה',
    heading: 'דוגמת מעבדה · כותרת ממלאת מקום', heading2: 'כותרת שנייה ממלאת מקום',
    para: 'פסקה ממלאת מקום במילים של המעבדה. היא עומדת במקום שבו יהיה המסמך של העמוד ואינה אומרת דבר משלה.',
    para2: 'עוד פסקה ממלאת מקום, קצרה מעט מהראשונה.',
    item1: 'פריט ראשון ממלא מקום', item2: 'פריט שני ממלא מקום שארוך מספיק כדי להישבר מתחת לסימן שלו', item3: 'פריט שלישי',
    qualifier: 'שורת מקור ממלאת מקום', marker: 'דוגמת מעבדה · סימון תצוגה מקדימה', cue: 'קו הגלילה',
    page: 'עמוד לדוגמה מתחת לדיאלוג, במילים של המעבדה.', title: 'החלטה לדוגמה', titleRemove: 'להסיר את פריט הדוגמה?',
    confirm: 'המשך', remove: 'הסרה', dismiss: 'לא עכשיו', busy: 'עובדים על זה',
    short: 'גוף קצר לדוגמה לדיאלוג.',
    pseudo: 'טקסט מדומה לגוף הדיאלוג, במילים של המעבדה: הוא עומד במקום החלטה שהעמוד ינסח, והוא נמשך כמה שהצילום מבקש, כך שהגוף נגלל בין הכותרת הקבועה לבין הפעולות הקבועות בגודל הטקסט הגדול ביותר. הוא אינו אומר דבר משלו ואינו מבקש דבר; הוא רק ממלא את המקום שגוף אמיתי היה תופס, משפט אחר משפט, עד שמגיעים לאורך שהתוכנית קובעת, ואז הוא נעצר. וכדי שיהיה מספיק ממנו בכל אורך שהתוכנית קובעת, הוא ממשיך עוד קצת, במשפט נוסף שגם הוא אינו אומר דבר.',
    lead: 'פסקת פתיחה לדוגמה, במילים של המעבדה, שבאה לפני הפסקה השנייה של הגוף ואינה אומרת דבר משלה בכלל, אף לא מילה אחת, גם לא בסוף שלה.',
    row: 'שורת ספק לדוגמה', done: 'הושלם', off: 'כבוי', unavailable: 'לא זמין', notice: 'הודעה',
  },
};

type PairCase = { readonly key: string; readonly want: 'stacked' | 'side'; readonly latched?: boolean; readonly agree?: string; readonly decline?: string };

/** What the device draws for a case, said in the scene where it is not what the case asks for. */
function columnNote(want: PairCase['want'], measured: number): string | null {
  const max = BASE.content.maxWidth;
  const column = Math.min(measured, max);
  if (want === 'side') {
    return column >= max
      ? `side by side at content.maxWidth (${max} dp; this device's column ${Math.round(measured)} dp)`
      : `side by side needs a content.maxWidth column (${max} dp); this device's is ${Math.round(measured)} dp, so the pair stacks, as a page draws it`;
  }
  return column >= max ? `stacked needs a column under content.maxWidth; this device's is ${Math.round(measured)} dp, so the pair is side by side, as a page draws it` : null;
}

function pair(script: BatchScript, tier: BatchBodyProps['tier'], measured: number, c: PairCase) {
  const w = B3_WORDS[script];
  const column = Math.min(measured, BASE.content.maxWidth);
  const note = columnNote(c.want, measured);
  return (
    <React.Fragment key={c.key}>
      {note === null ? null : <StateLabel>{note}</StateLabel>}
      <View testID={`f10b3.${c.key}.page`} style={{ width: column }}>
        <ConsentChoicePair
          decline={{ label: c.decline ?? w.no, onPress: NOOP, hint: w.noHint }}
          agree={{ label: c.agree ?? w.yes, onPress: NOOP, hint: w.yesHint }}
          columnWidth={column}
          script={script} tier={tier} latched={c.latched ?? false} offer={0} testID={`f10b3.${c.key}`}
        />
      </View>
    </React.Fragment>
  );
}

/**
 * The pair scenes (UI-620, UI-621): each draws at the column the stage measured (BatchStage, `measuresColumn`), capped at
 * content.maxWidth as a page's column is (P5 §2.2); the stage holds READY until it has it (#352 RA-1).
 */
function pairs(cases: (w: Readonly<Record<string, string>>) => ReadonlyArray<readonly [string, PairCase]>): BatchBody {
  function PairBody({ script, tier, column }: BatchBodyProps) {
    if (column === undefined) throw new Error('a pair scene is drawn only at a measured column (measuresColumn)');
    return (
      <>
        {cases(B3_WORDS[script]).map(([label, c]) => (
          <React.Fragment key={c.key}>
            <StateLabel>{label}</StateLabel>
            {pair(script, tier, column, c)}
          </React.Fragment>
        ))}
      </>
    );
  }
  return Object.assign(PairBody, { measuresColumn: true });
}

const K01 = pairs((w) => [
  ['stacked · Decline above Agree', { key: 'k01.short', want: 'stacked' }],
  ['stacked · Agree forced to wrap (equal heights)', { key: 'k01.wrap', want: 'stacked', agree: w.yesLong }],
]);

/** k01's Decline-long pair, its own item (UI-661, D352-9: below the fold at 1.5 and 2.0 in k01), at every scale to 2.0. */
const K01b = pairs((w) => [
  ['stacked · Decline forced to wrap (equal heights)', { key: 'k01b.declinewrap', want: 'stacked', decline: w.noLong }],
]);

const K02 = pairs((w) => [
  ['side by side · Decline at the start', { key: 'k02.short', want: 'side' }],
  ['side by side · one label forced to wrap (equal heights)', { key: 'k02.wrap', want: 'side', agree: w.yesLong }],
]);

const K03 = pairs((w) => [
  ['latched · stacked (looks the same; TalkBack hears busy)', { key: 'k03.stacked', want: 'stacked', latched: true }],
  ['latched · side by side', { key: 'k03.side', want: 'side', latched: true }],
  ['Try again in the second slot (submit_error)', { key: 'k03.retry', want: 'stacked', agree: w.retry }],
]);

function blocks(script: BatchScript): readonly ConsentBlock[] {
  const w = B3_WORDS[script];
  return [
    { kind: 'heading', text: w.heading },
    { kind: 'paragraph', text: w.para },
    { kind: 'list', items: [{ text: w.item1, qualifier: w.qualifier }, { text: w.item2 }, { text: w.item3, qualifier: w.qualifier }] },
    { kind: 'heading', text: w.heading2 },
    { kind: 'paragraph', text: w.para2 },
  ];
}

function K04({ script }: BatchBodyProps) {
  const w = B3_WORDS[script];
  return (
    <>
      <ConsentDocument blocks={blocks(script)} script={script} marker={<PreviewMarker label={w.marker} script={script} />} testID="f10b3.k04.doc" />
      <StateLabel>ScrollCue · on (more below)</StateLabel>
      <ScrollCue visible testID="f10b3.k04.cue" />
    </>
  );
}

function K05({ script }: BatchBodyProps) {
  return (
    <>
      <ConsentDocument blocks={blocks(script)} script={script} testID="f10b3.k05.doc" />
      <StateLabel>ScrollCue · off (its 1 dp kept)</StateLabel>
      <ScrollCue visible={false} testID="f10b3.k05.cue" />
    </>
  );
}

type DialogCase = { readonly body: (s: BatchScript) => readonly string[]; readonly destructive?: boolean; readonly busy?: boolean };

const DIALOGS: Readonly<Record<'k06' | 'k07' | 'k08' | 'k09' | 'k10' | 'k11', DialogCase>> = {
  k06: { body: (s) => [B3_WORDS[s].short] },
  k07: { body: (s) => [B3_WORDS[s].short], destructive: true },
  k08: { body: (s) => [atLength(B3_WORDS[s].pseudo, 260)] },
  k09: { body: (s) => [atLength(B3_WORDS[s].pseudo, 330)] },
  // P9's age Dialog (P9-19): its lead, then a second paragraph; 340 characters together.
  k10: { body: (s) => [atLength(B3_WORDS[s].lead, 120), atLength(B3_WORDS[s].pseudo, 220)] },
  // UI-517 reading 1: busy keeps the title and swaps the body and the actions for the ProgressText line.
  k11: { body: (s) => [B3_WORDS[s].short], busy: true },
};

function dialog(item: keyof typeof DIALOGS) {
  const c = DIALOGS[item];
  return function DialogBody({ script, tier, insets }: BatchBodyProps) {
    const w = B3_WORDS[script];
    return (
      <>
        <Text role="body" script={script}>{w.page}</Text>
        <Dialog
          visible
          title={c.destructive ? w.titleRemove : w.title}
          body={c.body(script)}
          confirm={{ label: c.destructive ? w.remove : w.confirm, onPress: NOOP }}
          dismiss={{ label: w.dismiss, onPress: NOOP }}
          destructive={c.destructive}
          busy={c.busy ? w.busy : undefined}
          script={script} tier={tier} topInset={insets.top} bottomInset={insets.bottom}
          testID={`f10b3.${item}.dialog`}
        />
      </>
    );
  };
}

/**
 * When k11b switches the Dialog to busy (D352-3): after the open fade and twice the Dialog's guard (DIALOG_GUARD_MS), by
 * which time the panel has laid out not busy, so the busy panel holds that height. READY waits for the switch.
 */
export const K11B_SWITCH_MS = BASE.motion.respond.duration + 2 * DIALOG_GUARD_MS;

/** k11b: the Dialog opened not busy, then busy, in place (D352-3; UI-517 reading 1). */
function K11bBody({ script, tier, insets, release }: BatchBodyProps) {
  const w = B3_WORDS[script];
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const handle = setTimeout(() => setBusy(true), K11B_SWITCH_MS);
    return () => clearTimeout(handle);
  }, []);
  useEffect(() => {
    if (busy) release?.();
  }, [busy, release]);
  return (
    <>
      <Text role="body" script={script}>{w.page}</Text>
      <Dialog
        visible
        title={w.title}
        body={[w.short]}
        confirm={{ label: w.confirm, onPress: NOOP }}
        dismiss={{ label: w.dismiss, onPress: NOOP }}
        busy={busy ? w.busy : undefined}
        script={script} tier={tier} topInset={insets.top} bottomInset={insets.bottom}
        testID="f10b3.k11b.dialog"
      />
    </>
  );
}
const K11b: BatchBody = Object.assign(K11bBody, { holdsReady: true });

function K12({ script }: BatchBodyProps) {
  const w = B3_WORDS[script];
  return (
    <>
      <StateLabel>the chip alone (white on the dark face, clear on the light)</StateLabel>
      <MarkChip source={LAB_ART.mark} testID="f10b3.k12.chip" />
      <StateLabel>in a ListRow's leading slot</StateLabel>
      <ListRow label={w.row} script={script} leading={<MarkChip source={LAB_ART.mark} />} onPress={NOOP} accessibilityRole="button" testID="f10b3.k12.row" />
    </>
  );
}

function K13(_p: BatchBodyProps) {
  return (
    <>
      <StateLabel>day bar 64 × 12</StateLabel>
      <Skeleton shape="bar" width={64} height={12} />
      <StateLabel>disc 40</StateLabel>
      <Skeleton shape="disc" size={40} />
      <StateLabel>bars 96 × 14 and 144 × 12</StateLabel>
      <Skeleton shape="bar" width={96} height={14} />
      <View style={styles.gap} />
      <Skeleton shape="bar" width={144} height={12} />
      <StateLabel>a P8 row: disc, then the two bars</StateLabel>
      <View style={styles.row}>
        <Skeleton shape="disc" size={40} />
        <View style={styles.stack}>
          <Skeleton shape="bar" width={96} height={14} />
          <Skeleton shape="bar" width={144} height={12} />
        </View>
      </View>
      <StateLabel>a size that is not positive: draws nothing</StateLabel>
      <Skeleton shape="bar" width={0} height={12} testID="f10b3.k13.none" />
    </>
  );
}

type Point = { x: number; y: number };
const MARKS: ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, readonly Point[]]>]> = [
  ['0 to 3 beads', [['0', []], ['1', [{ x: 0.6, y: 0.3 }]], ['2', [{ x: 0.6, y: 0.3 }, { x: -0.4, y: -0.5 }]], ['3', [{ x: 0.2, y: 0.8 }, { x: -0.7, y: 0.1 }, { x: 0.5, y: -0.6 }]]]],
  ['the four quadrant anchors', [['+ +', [{ x: 0.7, y: 0.7 }]], ['− +', [{ x: -0.7, y: 0.7 }]], ['− −', [{ x: -0.7, y: -0.7 }]], ['+ −', [{ x: 0.7, y: -0.7 }]]]],
  ['neutral (r < 0.15) · on the rim (r = 1)', [['neutral', [{ x: 0.05, y: -0.04 }]], ['rim 1', [{ x: 1, y: 0 }]], ['rim 3', [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0.6, y: -0.8 }]]]],
];

function K14(_p: BatchBodyProps) {
  return (
    <>
      {MARKS.map(([label, row]) => (
        <React.Fragment key={label}>
          <StateLabel>{label}</StateLabel>
          <View style={styles.row}>
            {row.map(([name, points]) => <MomentMark key={name} points={points} testID={`f10b3.k14.${label}.${name}`} />)}
          </View>
        </React.Fragment>
      ))}
    </>
  );
}

const KINDS: readonly StatusMarkKind[] = ['notice', 'done', 'off', 'unavailable'];
const SIZES: readonly IconSize[] = ['xs', 's', 'm'];

function K15({ script }: BatchBodyProps) {
  const w = B3_WORDS[script];
  return (
    <>
      {SIZES.map((size) => (
        <React.Fragment key={size}>
          <StateLabel>{`${size} · notice · done · off · unavailable`}</StateLabel>
          <View style={styles.row}>{KINDS.map((kind) => <StatusMark key={kind} kind={kind} size={size} testID={`f10b3.k15.${kind}.${size}`} />)}</View>
        </React.Fragment>
      ))}
      <StateLabel>s beside a body line</StateLabel>
      {KINDS.map((kind) => (
        <View key={kind} style={styles.markRow}>
          <StatusMark kind={kind} size="s" line={{ role: 'body', script }} />
          <View style={styles.markText}><Text role="body" script={script}>{w[kind]}</Text></View>
        </View>
      ))}
    </>
  );
}

export const F10B3_BODIES: Readonly<Record<F10B3Item, BatchBody>> = {
  k01: K01, k01b: K01b, k02: K02, k03: K03, k04: K04, k05: K05,
  k06: dialog('k06'), k07: dialog('k07'), k08: dialog('k08'), k09: dialog('k09'), k10: dialog('k10'), k11: dialog('k11'), k11b: K11b,
  k12: K12, k13: K13, k14: K14, k15: K15,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: BASE.spacing['4'] },
  stack: { gap: BASE.spacing['2'] },
  gap: { height: BASE.spacing['2'] },
  markRow: { flexDirection: 'row', alignItems: 'flex-start', gap: BASE.spacing['3'], marginBottom: BASE.spacing['2'] },
  markText: { flex: 1 },
});
