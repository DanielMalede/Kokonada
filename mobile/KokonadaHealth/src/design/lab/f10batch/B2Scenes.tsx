// The B2 scenes' bodies (G8, UI-451: PR-F10-B2, #333): the media group (P2 §8, P3 §2 and §3, P4 §2), MedicalDisclaimer,
// NumberText, EmptyState and the Options controls, each drawing the states its spec and UI-451 list that a still frame can
// show, through the component's public props only.
//
//   · Synthetic: every word is the lab's own (never a catalog's, never legal or medical copy), the art and the titles are
//     invented, and a press does nothing. The only fixed words are the locked LinkBack labels and the logo's name, which
//     the spec locks in Latin on every page (P3 §5): they are drawn as the strip draws them.
//   · States a still launch cannot show (mid-press, keyboard or D-pad focus, a re-probe on foreground) are not faked: the
//     capture plan files them as owed (TASKS), never as a picture of something else.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AttributionSlot, CoverArt, EmptyState, Icon, LinkBack, ListRow, MedicalDisclaimer, MEDICAL_CONSULT_KEY, MEDICAL_DISCLAIMER_KEY,
  NowPlayingStrip, NumberText, ProgressTrack, RadioGroup, ReservedSlot, SourceTag, Toggle, TrackMeta, TrackRow, Transport,
  type CoverSource, type MedicalKey,
} from '../../v2/components';
import { BASE } from '../../v2/tokens/tokens.generated';
import { StateLabel } from '../f10/F10Stage';
import type { F10B2Item, BatchScript } from './batchIds';
import type { BatchBodyProps } from './BatchStage';
import { LAB_ART } from './labImages';
import { atLength } from './labText';
import { SPOTIFY_LOGOS } from './spotifyLogos';

const NOOP = () => {};
const OPENED = () => Promise.resolve();

/** The lab's own words, by script. openApp, getApp and spotify are the locked Latin labels (P3 §5). */
export const B2_WORDS: Readonly<Record<BatchScript, Readonly<Record<string, string>>>> = {
  latin: {
    openApp: 'OPEN SPOTIFY', getApp: 'GET SPOTIFY FREE', spotify: 'Spotify', appHint: 'Opens the app', storeHint: 'Opens the store',
    title: 'A sample title', titleLong: 'A much longer sample title that runs past two lines at the largest text size of the lab',
    artist: 'A sample artist', artistLong: 'A sample artist with a longer name that wraps', unknownTitle: 'Unknown title',
    unknownArtist: 'Unknown artist', paused: 'Paused', disconnected: 'Disconnected', endOfSet: 'End of the set',
    coverFailed: 'Cover not available', strip: 'Now playing, a sample title by a sample artist', stripHint: 'Opens the player',
    cover: 'Cover art', coverRetry: 'Cover loading', openItem: 'Opens the item', row: 'Jump to this track',
    previous: 'Previous', next: 'Next', play: 'Play', pause: 'Pause', restricted: 'Some controls are not available for this track.',
    position: 'Position in the track', beta: 'Beta', betaLong: 'A longer sample source line that wraps at the largest text size',
    held: 'RESERVED · not final', unit: 'units', unitLong: 'sample units that wrap under the value',
    emptyTitle: 'Nothing here yet', emptyBody: 'A sample sentence that says why the list is empty.', emptyAction: 'A sample action',
    emptyInk: 'More of the same', toggle: 'A sample switch', toggleExplain: 'A sample explanation under the label, which wraps beside the switch.',
    toggleLong: 'A sample switch with a longer label that wraps at the largest size', radio: 'Choose one',
    opt0: 'None', opt1: 'Option one', opt2: 'Option two', opt3: 'Option three', opt4: 'Option four', opt5: 'Option five', opt6: 'Option six',
    rowPlain: 'A plain sample row', rowButton: 'A row that does something', rowRadio: 'A chosen row',
    rowLong: 'A row with a much longer label that wraps beside its mark at the largest text size',
    pseudo: 'Lab sample · Pseudo text at the budget, the lab\'s own words standing in for the held line, as long as the budget allows and no longer than it at all, ever, in this lab sample.',
  },
  hebrew: {
    openApp: 'OPEN SPOTIFY', getApp: 'GET SPOTIFY FREE', spotify: 'Spotify', appHint: 'פותח את האפליקציה', storeHint: 'פותח את החנות',
    title: 'כותרת לדוגמה', titleLong: 'כותרת ארוכה הרבה יותר לדוגמה שעוברת שתי שורות בגודל הטקסט הגדול ביותר של המעבדה',
    artist: 'אמן לדוגמה', artistLong: 'אמן לדוגמה עם שם ארוך יותר שנשבר', unknownTitle: 'כותרת לא ידועה',
    unknownArtist: 'אמן לא ידוע', paused: 'מושהה', disconnected: 'מנותק', endOfSet: 'סוף הסט',
    coverFailed: 'העטיפה לא זמינה', strip: 'מתנגן עכשיו, כותרת לדוגמה של אמן לדוגמה', stripHint: 'פותח את הנגן',
    cover: 'עטיפה', coverRetry: 'העטיפה נטענת', openItem: 'פותח את הפריט', row: 'מעבר לשיר הזה',
    previous: 'הקודם', next: 'הבא', play: 'ניגון', pause: 'השהיה', restricted: 'חלק מהפקדים לא זמינים לשיר הזה.',
    position: 'המיקום בשיר', beta: 'בטא', betaLong: 'שורת מקור ארוכה יותר לדוגמה שנשברת בגודל הטקסט הגדול ביותר',
    held: 'שמור · לא סופי', unit: 'יחידות', unitLong: 'יחידות לדוגמה שנשברות מתחת לערך',
    emptyTitle: 'אין כאן עדיין כלום', emptyBody: 'משפט לדוגמה שאומר למה הרשימה ריקה.', emptyAction: 'פעולה לדוגמה',
    emptyInk: 'עוד מאותו הדבר', toggle: 'מתג לדוגמה', toggleExplain: 'הסבר לדוגמה מתחת לתווית, שנשבר לצד המתג.',
    toggleLong: 'מתג לדוגמה עם תווית ארוכה יותר שנשברת בגודל הגדול ביותר', radio: 'בחירה אחת',
    opt0: 'כלום', opt1: 'אפשרות אחת', opt2: 'אפשרות שתיים', opt3: 'אפשרות שלוש', opt4: 'אפשרות ארבע', opt5: 'אפשרות חמש', opt6: 'אפשרות שש',
    rowPlain: 'שורה פשוטה לדוגמה', rowButton: 'שורה שעושה משהו', rowRadio: 'שורה שנבחרה',
    rowLong: 'שורה עם תווית ארוכה הרבה יותר שנשברת לצד הסימן שלה בגודל הטקסט הגדול ביותר',
    pseudo: 'דוגמת מעבדה · טקסט מדומה בתקציב, המילים של המעבדה במקום השורה המוחזקת, באורך שהתקציב מתיר ולא יותר ממנו בכלל, אף פעם, בדוגמה הזו של המעבדה, וגם לא בשום מקום אחר שלה.',
  },
};

/** A title in the other script, so the bidi isolation of TrackMeta shows (RA-88). */
const CROSS: Readonly<Record<BatchScript, string>> = { latin: 'שיר לדוגמה', hebrew: 'A sample song' };

/** The budgets of UI-455 (the designer's ruling of 2026-12-02), in characters: the disclaimer's, then the consult line's. */
const MEDICAL_BUDGET: Readonly<Record<BatchScript, Readonly<Record<MedicalKey, number>>>> = {
  latin: { [MEDICAL_DISCLAIMER_KEY]: 105, [MEDICAL_CONSULT_KEY]: 80 },
  hebrew: { [MEDICAL_DISCLAIMER_KEY]: 120, [MEDICAL_CONSULT_KEY]: 90 },
};

const Row = ({ children }: { readonly children: React.ReactNode }) => <View style={styles.row}>{children}</View>;

function M01({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const covers: ReadonlyArray<readonly [string, CoverSource, number, boolean]> = [
    ['art · 64', { uri: LAB_ART.square.uri }, 64, false],
    ['2:1 art · letterboxed · 64', { uri: LAB_ART.wide.uri }, 64, false],
    ['art · 48 · decorative', { uri: LAB_ART.square.uri }, 48, true],
    ['retrying · 64', 'retrying', 64, false],
    ['none · 48', 'none', 48, false],
  ];
  return (
    <>
      {covers.map(([label, cover, side, decorative]) => (
        <React.Fragment key={label}>
          <StateLabel>{label}</StateLabel>
          <CoverArt cover={cover} side={side} decorative={decorative} accessibilityLabel={decorative ? undefined : w.cover} testID={`f10b2.m01.${label}`} />
        </React.Fragment>
      ))}
      <StateLabel>image link · 64 (onPress)</StateLabel>
      <CoverArt cover={{ uri: LAB_ART.square.uri }} side={64} accessibilityLabel={w.cover} accessibilityHint={w.openItem} onPress={NOOP} testID="f10b2.m01.link" />
    </>
  );
}

function M02({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>.s (the strip, Up Next)</StateLabel>
      <Row><AttributionSlot size="s" logos={SPOTIFY_LOGOS} label={w.spotify} testID="f10b2.m02.s" /></Row>
      <StateLabel>.m (P3, P4)</StateLabel>
      <Row><AttributionSlot size="m" logos={SPOTIFY_LOGOS} label={w.spotify} testID="f10b2.m02.m" /></Row>
    </>
  );
}

function M03({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>installed · app label</StateLabel>
      <LinkBack label={w.openApp} script={script} onPress={NOOP} accessibilityHint={w.appHint} testID="f10b2.m03.app" />
      <StateLabel>not installed · store label</StateLabel>
      <LinkBack label={w.getApp} script={script} onPress={NOOP} accessibilityHint={w.storeHint} testID="f10b2.m03.store" />
      <StateLabel>probe out (null: draws nothing)</StateLabel>
      <LinkBack label={null} script={script} onPress={NOOP} testID="f10b2.m03.probing" />
    </>
  );
}

const fallback = (script: BatchScript) => ({ title: B2_WORDS[script].unknownTitle, artist: B2_WORDS[script].unknownArtist });

function M04({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>full · short (two-line reserve)</StateLabel>
      <TrackMeta variant="full" title={w.title} artist={w.artist} fallback={fallback(script)} script={script} testID="f10b2.m04.short" />
      <StateLabel>full · long (in full, wraps)</StateLabel>
      <TrackMeta variant="full" title={w.titleLong} artist={w.artistLong} fallback={fallback(script)} script={script} testID="f10b2.m04.long" />
      <StateLabel>full · the title as a link</StateLabel>
      <TrackMeta variant="full" title={w.title} artist={w.artist} fallback={fallback(script)} script={script} onTitlePress={NOOP} titleHint={w.openItem} testID="f10b2.m04.link" />
    </>
  );
}

/** m04's last two states, their own item (D352-9): below the fold at 2.0 in m04. */
function M04b({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>full · unknown (the fallback)</StateLabel>
      <TrackMeta variant="full" title={null} artist={null} fallback={fallback(script)} script={script} testID="f10b2.m04b.unknown" />
      <StateLabel>full · a title in the other script (isolated)</StateLabel>
      <TrackMeta variant="full" title={CROSS[script]} artist={w.artist} fallback={fallback(script)} script={script} testID="f10b2.m04b.cross" />
    </>
  );
}

function M05({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const lines: ReadonlyArray<readonly [string, string | null, string | null]> = [
    ['artist · long title (ellipsis)', w.titleLong, w.artist], ['paused', w.title, w.paused], ['disconnected', w.title, w.disconnected],
    ['end of set', w.title, w.endOfSet], ['cover failed', w.title, w.coverFailed], ['unknown', null, null],
  ];
  return (
    <>
      {lines.map(([label, title, second]) => (
        <React.Fragment key={label}>
          <StateLabel>{`strip · ${label}`}</StateLabel>
          <TrackMeta variant="strip" title={title} artist={second} fallback={fallback(script)} script={script} />
        </React.Fragment>
      ))}
    </>
  );
}

function M06({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const link = <LinkBack label={w.openApp} script={script} onPress={NOOP} accessibilityHint={w.appHint} />;
  return (
    <>
      <StateLabel>row (the link moves below from font 1.5)</StateLabel>
      <TrackRow title={w.title} artist={w.artist} fallback={fallback(script)} script={script} accessibilityLabel={w.row} onPress={NOOP} linkBack={link} testID="f10b2.m06.row" />
      <StateLabel>long title</StateLabel>
      <TrackRow title={w.titleLong} artist={w.artistLong} fallback={fallback(script)} script={script} accessibilityLabel={w.row} onPress={NOOP} linkBack={link} testID="f10b2.m06.long" />
      <StateLabel>inert (disconnected): the link still works</StateLabel>
      <TrackRow title={w.title} artist={w.artist} fallback={fallback(script)} script={script} accessibilityLabel={w.row} onPress={NOOP} linkBack={link} inert testID="f10b2.m06.inert" />
    </>
  );
}

function M07({ script, tier }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const labels = { previous: w.previous, next: w.next, play: w.play, pause: w.pause };
  const rows: ReadonlyArray<readonly [string, boolean, { previous: boolean; next: boolean; toggle: boolean }]> = [
    ['playing', true, { previous: false, next: false, toggle: false }],
    ['paused', false, { previous: false, next: false, toggle: false }],
    ['playing · next restricted (its slot kept)', true, { previous: false, next: true, toggle: false }],
    ['paused · previous and the toggle restricted', false, { previous: true, next: false, toggle: true }],
  ];
  return (
    <>
      {rows.map(([label, isPlaying, restrictions]) => (
        <React.Fragment key={label}>
          <StateLabel>{label}</StateLabel>
          <Transport
            isPlaying={isPlaying} restrictions={restrictions} labels={labels} script={script} tier={tier}
            restrictedNote={restrictions.previous || restrictions.next || restrictions.toggle ? w.restricted : null}
            onPrevious={NOOP} onToggle={NOOP} onNext={NOOP}
          />
        </React.Fragment>
      ))}
    </>
  );
}

function M08({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const tracks: ReadonlyArray<readonly [string, number, number | null]> = [
    ['start', 0, 210000], ['middle', 95000, 210000], ['the end', 210000, 210000], ['past the end (clamped)', 240000, 210000],
    ['an hour-long track', 1830000, 3725000], ['unknown duration (elapsed alone)', 42000, null],
  ];
  return (
    <>
      {tracks.map(([label, positionMs, durationMs]) => (
        <React.Fragment key={label}>
          <StateLabel>{label}</StateLabel>
          <ProgressTrack positionMs={positionMs} durationMs={durationMs} accessibilityLabel={w.position} script={script} />
        </React.Fragment>
      ))}
    </>
  );
}

function M09({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>short</StateLabel>
      <SourceTag label={w.beta} script={script} testID="f10b2.m09.short" />
      <StateLabel>long (wraps)</StateLabel>
      <SourceTag label={w.betaLong} script={script} testID="f10b2.m09.long" />
    </>
  );
}

type StripState = readonly [string, CoverSource, string, boolean];

function strips(script: BatchScript, states: readonly StripState[]) {
  const w = B2_WORDS[script];
  return states.map(([label, cover, second, probing]) => (
    <React.Fragment key={label}>
      <StateLabel>{label}</StateLabel>
      <NowPlayingStrip
        cover={cover} title={w.title} secondLine={second} fallback={fallback(script)} script={script}
        accessibilityLabel={w.strip} accessibilityHint={w.stripHint} onOpen={OPENED}
        attribution={{ logos: SPOTIFY_LOGOS, label: w.spotify }}
        linkBack={{ label: probing ? null : w.openApp, onPress: NOOP, hint: w.appHint }}
      />
    </React.Fragment>
  ));
}

function M10({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const art = { uri: LAB_ART.square.uri };
  return <>{strips(script, [['playing', art, w.artist, false], ['paused', art, w.paused, false], ['disconnected', art, w.disconnected, false]])}</>;
}

function M11({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      {strips(script, [
        ['end of set', { uri: LAB_ART.square.uri }, w.endOfSet, false],
        ['cover retrying · the link-back probe out', 'retrying', w.artist, true],
        ['cover failed', 'none', w.coverFailed, false],
      ])}
    </>
  );
}

function O01({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>both keys held (UI-455 budgets, lines and lines2x)</StateLabel>
      <MedicalDisclaimer copy={() => null} script={script} labTag={w.held} testID="f10b2.o01.held" />
    </>
  );
}

function O02({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const copy = (key: MedicalKey) => atLength(w.pseudo, MEDICAL_BUDGET[script][key]);
  return (
    <>
      <StateLabel>pseudo text at each key's character budget (lab words)</StateLabel>
      <MedicalDisclaimer copy={copy} script={script} testID="f10b2.o02.filled" />
    </>
  );
}

function O03({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>whole · unit</StateLabel>
      <NumberText value={72} unit={w.unit} script={script} />
      <StateLabel>fraction (1 digit)</StateLabel>
      <NumberText value={3.5} unit={w.unit} fractionDigits={1} script={script} />
      <StateLabel>no unit</StateLabel>
      <NumberText value={1234} script={script} />
      <StateLabel>a unit that wraps under the value</StateLabel>
      <NumberText value={18} unit={w.unitLong} script={script} />
      <StateLabel>not finite: draws nothing</StateLabel>
      <NumberText value={Number.NaN} unit={w.unit} script={script} testID="f10b2.o03.nan" />
    </>
  );
}

function O04({ script, tier }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>title · body · secondary action</StateLabel>
      <EmptyState title={w.emptyTitle} body={w.emptyBody} script={script} tier={tier} action={{ label: w.emptyAction, onPress: NOOP }} />
      <StateLabel>ink action</StateLabel>
      <EmptyState title={w.emptyTitle} body={w.emptyBody} script={script} tier={tier} action={{ label: w.emptyInk, onPress: NOOP, variant: 'ink' }} />
      <StateLabel>a reserved place (an inert outline in the lab)</StateLabel>
      <EmptyState
        title={w.emptyTitle} body={w.emptyBody} script={script} tier={tier}
        reserved={<ReservedSlot kind="reservedPlace" id="f10b2.o04.place" tag={w.held} minHeight={BASE.spacing['10']} />}
      />
    </>
  );
}

/** o04's "body alone", its own item (D352-9): below the fold at 2.0 in o04. */
function O04b({ script, tier }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>the body alone</StateLabel>
      <EmptyState body={w.emptyBody} script={script} tier={tier} />
    </>
  );
}

function O05({ script, tier }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>off · explanation</StateLabel>
      <Toggle value={false} onChange={NOOP} label={w.toggle} description={w.toggleExplain} script={script} tier={tier} testID="f10b2.o05.off" />
      <StateLabel>on · explanation</StateLabel>
      <Toggle value onChange={NOOP} label={w.toggle} description={w.toggleExplain} script={script} tier={tier} testID="f10b2.o05.on" />
      <StateLabel>on · busy (looks the same)</StateLabel>
      <Toggle value onChange={NOOP} label={w.toggle} description={w.toggleExplain} script={script} tier={tier} busy testID="f10b2.o05.busy" />
      <StateLabel>off · a long label alone</StateLabel>
      <Toggle value={false} onChange={NOOP} label={w.toggleLong} script={script} tier={tier} testID="f10b2.o05.long" />
    </>
  );
}

function O06({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  const options = (['opt0', 'opt1', 'opt2', 'opt3', 'opt4', 'opt5', 'opt6'] as const).map((value) => ({ value, label: w[value] }));
  return (
    <>
      <StateLabel>none plus six · the second selected</StateLabel>
      <RadioGroup title={w.radio} options={options} value="opt2" onChange={NOOP} script={script} testID="f10b2.o06.group" />
    </>
  );
}

function O07({ script }: BatchBodyProps) {
  const w = B2_WORDS[script];
  return (
    <>
      <StateLabel>plain</StateLabel>
      <ListRow label={w.rowPlain} script={script} testID="f10b2.o07.plain" />
      <StateLabel>button · leading glyph</StateLabel>
      <ListRow label={w.rowButton} script={script} leading={<Icon name="session" />} onPress={NOOP} accessibilityRole="button" testID="f10b2.o07.button" />
      <StateLabel>radio · checked</StateLabel>
      <ListRow label={w.rowRadio} script={script} leading={<Icon name="check" />} onPress={NOOP} accessibilityRole="radio" accessibilityState={{ checked: true }} testID="f10b2.o07.radio" />
      <StateLabel>long label · wraps beside its mark</StateLabel>
      <ListRow label={w.rowLong} script={script} leading={<Icon name="archive" />} onPress={NOOP} accessibilityRole="button" testID="f10b2.o07.long" />
    </>
  );
}

export const F10B2_BODIES: Readonly<Record<F10B2Item, (p: BatchBodyProps) => React.ReactNode>> = {
  m01: M01, m02: M02, m03: M03, m04: M04, m04b: M04b, m05: M05, m06: M06, m07: M07, m08: M08, m09: M09, m10: M10, m11: M11,
  o01: O01, o02: O02, o03: O03, o04: O04, o04b: O04b, o05: O05, o06: O06, o07: O07,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: BASE.spacing['4'] },
});
