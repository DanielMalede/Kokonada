// The v3 primitives: React Native StyleSheet + the Pebble & Glass tokens (src/app/theme/pebble.ts), no UI kit
// (ADR-0017 pending). They carry the token contract's rules so a screen cannot break them by accident:
// R-02 one primary, never mood-tinted; R-04 erasure dialog; R-05 48dp on the view bounds; R-06 no vibration.
// They are thin wrappers over track 1's components (src/design/pg/components): one library, one look, one set of motions
// (UI-700). Every other shared piece of a screen is exported from here too, so a page has one place to import from.
import React, { createContext, useContext, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { layout, tabBarClearance, themes, type ThemeName } from '../theme/pebble';
import type { Lang } from '../../net/wire';
import { PGProvider, usePG, type PowerSaveSource } from '../../design/pg/theme/PGProvider';
import * as Power from '../../native/power';
import { GlassScrollView } from '../../design/pg/glass/GlassScrollView';
import { PEBBLE } from '../../design/pg/tokens/pebble.generated';
import { PrimaryButton as PGPrimaryButton, QuietButton as PGQuietButton, SecondaryButton } from '../../design/pg/components/Buttons';
import { Chip } from '../../design/pg/components/Selection';
import { DisclosurePlate, SheetHead } from '../../design/pg/components/Bars';
import { ErasureDialog as DesignErasureDialog } from '../../design/pg/components/ErasureDialog';
import { STRINGS } from '../../i18n/v3/strings';
import { useKeyboardLift } from '../../design/pg/components/keyboard';
import { navLift } from '../../design/pg/components/metrics';
import type { GlyphName } from '../../design/pg/components/PGGlyph';
import { LayerExitProvider, LayerSetOff, RisingSheet, Scrim, useLeaving, type Standing } from '../../design/pg/components/layers';
import { SystemSheetBody, type SystemAction } from '../../design/pg/components/SystemSheet';
import { BannerContext, useOverTabBar } from './surfaceScreen';
import { EnterView } from '../../design/pg/motion/Enter';
import { useQuietFoot } from '../../design/pg/surface/quietText';
import { useBackToClose } from '../../design/pg/surface/modalLayer';
import { PGText } from '../../design/pg/components/PGText';
import { sizeSp, type Step } from '../../design/pg/type/typeScale';

export { Row, RowGroup, SectionHead, ToggleRow, RadioMark, Hairline } from '../../design/pg/components/Rows';
export { BackBar, IconButton, SheetHead, Note, StatusBarNote } from '../../design/pg/components/Bars';
export { Avatar, MiniPebble } from '../../design/pg/components/Orb';
export { BusyBar, CoachMark, LateFade, Shimmer, Skeleton } from '../../design/pg/components/Moments';
export { Segmented, StepBar } from '../../design/pg/components/Selection';
export { Consequences, ConsequenceHead } from '../../design/pg/components/Consequences';
export { EqualPair } from '../../design/pg/components/ErasureDialog';
export { SwitchTrack } from '../../design/pg/components/Toggle';
export { PGGlyph as Glyph, DirectionGlyph, ExpandGlyph } from '../../design/pg/components/PGGlyph';
export { GlassPanel } from '../../design/pg/glass/GlassPanel';

/** The notice's line height (typography.rules.lineHeightsOpen: notice 1.3). */
const NOTICE_LINE = 1.3;

type Ui = { theme: ThemeName; lang: Lang };
const UiContext = createContext<Ui>({ theme: 'night', lang: 'he' });

/** Android's battery saver (UI-705): subscribe tells the state at once and then each change; until then, not saving. */
const powerSave: PowerSaveSource = { read: async () => false, subscribe: Power.subscribe };

/** The v3 UI context and, under it, track 1's Pebble & Glass environment (PGProvider) with the same theme and the direction
 *  of the app's own language (Hebrew right to left, English left to right): the one direction source of the v3 screens. */
export function UiProvider({ theme, lang, children }: Ui & { children: React.ReactNode }) {
  return (
    <UiContext.Provider value={{ theme, lang }}>
      <PGProvider powerSave={powerSave} theme={theme} direction={lang === 'he' ? 'rtl' : 'ltr'}><LayerExitProvider>{children}</LayerExitProvider></PGProvider>
    </UiContext.Provider>
  );
}

export function useUi() {
  const ui = useContext(UiContext);
  return { ...ui, c: themes[ui.theme], rtl: ui.lang === 'he' };
}

type TxtVariant = 'caption' | 'label' | 'body' | 'title' | 'voiceS' | 'voiceM' | 'voiceL' | 'notice';
const STEP: Record<TxtVariant, Step> = {
  caption: 'caption', label: 'label', body: 'body', title: 'title', voiceS: 'voice.s', voiceM: 'voice.m', voiceL: 'voice.l', notice: 'caption',
};
/** typography.extra.disclosureNotice: the notice line is 13sp on the caption face. */
const NOTICE_STYLE: TextStyle = { fontSize: PEBBLE.typography.extra.disclosureNotice, lineHeight: PEBBLE.typography.extra.disclosureNotice * NOTICE_LINE };
/** Text starts at the logical start of the root's direction (textAlign 'left' is drawn at the right edge of a right-to-left
 *  layout), never a hard-coded 'right' for Hebrew, which Android swaps back to the left under a right-to-left layout. */
const START: TextStyle = { textAlign: 'left' };
const MEDIUM = 500;

/** The v3 text: a thin adapter over track 1's PGText (its type steps, its theme text colours, its night text shadow and its
 *  direction), aligned to the logical start. `bold` is the 600 face and `medium` the 500 one: files of their own, never a weight
 *  put on the regular face, which Android can only thicken by itself. The voice has one weight. */
export function Txt({ v = 'body', tone = 1, bold, medium, caps, line, style, children, testID, live, role, alert, silent }: {
  v?: TxtVariant; /** Capitals, 600 and spaced: PLAY ON SPOTIFY is `v="caption" caps`. */ caps?: boolean; tone?: 1 | 2 | 3; bold?: boolean; medium?: boolean; style?: StyleProp<TextStyle>; children: React.ReactNode; testID?: string; /** `true` is polite; `'assertive'` interrupts (a failure). */ live?: boolean | 'assertive';
  /** What it is to a screen reader. The voice is for titles, so it is a heading unless it is `live` (a line that speaks by itself) or says `text`. */ role?: 'header' | 'text';
  /** A failure's words read as an alert. */ alert?: boolean; /** Already named by its control: TalkBack skips it. */ silent?: boolean;
  /** The line height in font sizes where the prototype leaves the step's own: 1.25 a long serif title, 1.5 and 1.55 a paragraph. */ line?: number;
}) {
  const voice = v.startsWith('voice');
  const heading = role ? role === 'header' : voice && !live;
  const weight = voice ? undefined : bold ? PEBBLE.typography.extra.weight600 : medium ? MEDIUM : undefined;
  return (
    <PGText step={STEP[v]} tone={tone} weight={weight} caps={caps} testID={testID} accessibilityLiveRegion={live === 'assertive' ? 'assertive' : live ? 'polite' : undefined}
      accessibilityRole={alert ? 'alert' : heading ? 'header' : undefined} importantForAccessibility={silent ? 'no' : undefined}
      style={[START, v === 'notice' ? NOTICE_STYLE : null, line ? { lineHeight: Math.round(sizeSp(STEP[v], 1) * line * 10) / 10 } : null, style]}>
      {children}
    </PGText>
  );
}

/** The one primary button of a screen (rule R-02): ivory fill, never mood-tinted; busy = text with an ellipsis. */
export function PrimaryButton({ label, onPress, disabled, busy, accessibilityLabel, size }: {
  label: string; onPress: () => void; disabled?: boolean; busy?: boolean; accessibilityLabel?: string; /** `pill`: the 40dp one at the end of a row. */ size?: 'cta' | 'pill';
}) {
  return <PGPrimaryButton size={size} testID="primary" label={label} onPress={onPress} disabled={disabled} busy={busy} accessibilityLabel={accessibilityLabel} />;
}

/** A text button (.qb): 48dp high, 14 at text.2. */
export function QuietButton({ label, onPress, disabled, testID, accessibilityLabel, underline }: {
  label: string; onPress: () => void; disabled?: boolean; testID?: string; accessibilityLabel?: string; /** .link: the words with a line under them. */ underline?: boolean;
}) {
  return <PGQuietButton underline={underline} testID={testID ?? 'quiet'} label={label} onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel} />;
}

/**
 * A glass button. `size` says which of the prototype's four it is: `pill` (.pill.gs, 40 high, 14/500), `cta` (.cta.gs, 50 high,
 * 16/500, the action of a sheet, a dialog or a screen), `small` (the same inside a card, 48 high, 14/500) or `chip` (.chip, 48 high, a choice). Without it: a button told whether it
 * is `selected` is a chip (rule R-03: the ring and the translucent fill), one that shares a row by `flex` is a cta, any other a pill.
 */
export function GlassButton({ label, onPress, disabled, selected, testID, accessibilityLabel, style, size, icon, tone, multi, radio, caps, second, compact }: {
  /** A cta with the pill's 14 px words (the sign-in screen's e-mail pair). */ compact?: boolean;
  label: string; onPress: () => void; disabled?: boolean; selected?: boolean; testID?: string; accessibilityLabel?: string; style?: ViewStyle;
  size?: 'pill' | 'cta' | 'small' | 'chip'; icon?: GlyphName; tone?: 1 | 2; /** Capitals at 12/600: OPEN SPOTIFY. */ caps?: boolean; /** A quieter part after a cta's label. */ second?: string; /** A chip of a group where several can be chosen: a check on the chosen ones. */ multi?: boolean; /** One of the answers to a question, not chosen yet. */ radio?: boolean;
}) {
  const kind = size ?? (selected !== undefined ? 'chip' : style?.flex !== undefined ? 'cta' : 'pill');
  const id = testID ?? 'glass';
  if (kind === 'chip') return <Chip testID={id} label={label} onPress={onPress} disabled={disabled} selected={!!selected} multi={multi} accessibilityLabel={accessibilityLabel} style={style} />;
  return <SecondaryButton testID={id} label={label} onPress={onPress} disabled={disabled} size={kind} icon={icon} tone={tone} caps={caps} second={second} compact={compact} radio={radio} accessibilityLabel={accessibilityLabel} style={style} />;
}

/** A regulated disclosure (components.disclosureNotice): its own line, never clipped nor hidden. */
export function Notice({ text, testID }: { text: string; testID?: string }) {
  return <DisclosurePlate testID={testID ?? 'notice'}>{text}</DisclosurePlate>;
}

/** The app's test ids of the dialog's parts: its two buttons share one, since nothing may tell them apart (R-04). */
const ERASURE_IDS = { scrim: 'scrim', title: 'dialog-title', cannotRestore: 'cannot-restore', note: 'erasure-note', cancel: 'erasure-action', confirm: 'erasure-action' };
const DELETE_WORD: Record<Lang, string> = { he: 'למחוק', en: 'Delete' };

/**
 * An erasure dialog (rule R-04): the design's dialog (components/ErasureDialog) with the app's words: exactly two identical glass
 * buttons and the line "אי אפשר לשחזר" in bold. While busy the action says so in its place: "מוחקים…" for a deletion, its own words
 * with an ellipsis for any other (a sign-out deletes nothing it could say so of); after a failure it offers another try.
 */
export function ErasureDialog({ title, lines, cannotRestore, confirm, cancel, onConfirm, onCancel, busy, onBusy, busyLabel, busyText, failed, failedTitle, failedClose, retryLabel, note, remarks, confirmDisabled, children }: {
  title: string; lines: string[]; cannotRestore: string; confirm: string; cancel: string;
  onConfirm: () => void; onCancel: () => void; /** The action's words while it runs, where they are its own. */ busyLabel?: string;
  /** A sentence for a long wait: with it, the dialog itself becomes the wait (busyLabel its title), as deleting the account does (:658). */
  busyText?: string;
  failed?: string;
  /** With `failed`: the failure is a dialog of its own under this title, with close and another try (the account, :658). */ failedTitle?: string; /** What its way out is called; "סגירה" unless said (the moment: "ביטול", :653). */ failedClose?: string;
  /** Offline: a glass note under the list, and lines under it (`strong` 14 in the full ink, else 12). */ note?: string; remarks?: readonly { text: string; strong?: boolean }[];
  /** It cannot be done now: the action is dimmed and takes no press. */ confirmDisabled?: boolean;
  /** The action's words after a failure. Null keeps `confirm`: a wrong password, which the same try would not mend. */ retryLabel?: string | null;
  /** Extra content between the "cannot be restored" line and the buttons (a password field), never a third button. */
  children?: React.ReactNode;
  /** One that can be busy says what Android's back does then: `() => a.showToast('saving.wait')` (:986). */
} & ({ busy?: undefined; onBusy?: undefined } | { busy: boolean; onBusy: () => void })) {
  const { lang } = useUi();
  const running = busyLabel ?? (confirm === DELETE_WORD[lang] ? STRINGS['mdel.busy'][lang] : `${confirm}…`);
  return (
    <DesignErasureDialog
      layer={false} ids={ERASURE_IDS}
      title={title} lines={lines.map((text) => ({ kind: 'stays', text }))} cannotRestore={cannotRestore}
      cancelLabel={cancel} confirmLabel={confirm} busyLabel={running} waitText={busyText}
      retryLabel={retryLabel === null ? confirm : retryLabel ?? STRINGS['common.tryAgain'][lang]}
      status={busy ? 'busy' : failed ? 'failed' : 'idle'} failedText={failed}
      failedTitle={failedTitle} closeLabel={failedClose ?? STRINGS['common.close'][lang]} note={note} remarks={remarks} confirmDisabled={confirmDisabled}
      onCancel={onCancel} onConfirm={onConfirm} onBusy={onBusy}
    >
      {children}
    </DesignErasureDialog>
  );
}

/**
 * A bottom sheet drawn in the root, not a Modal (components.sheet): track 1's sheet (layers.tsx), its glass, its rise, its handle
 * that pulls it down and its scrim. The body scrolls inside at most 88% of the screen; `actions` (the sheet's saving or closing
 * buttons) stay on their bar outside the scroll, so they are reachable at any text size. A sheet is its own primary-button scope.
 * The store closes it by taking it out of the tree: its last picture then falls (LayerExitHost). `busy`: nothing closes it.
 */
export function Sheet({ onClose, children, testID, actions, title, closeLabel, busy = false, tall, maxFraction, fadeBody, head: ownHead, handle = true }: {
  /** Absent: nothing here closes it, so neither the scrim nor a pull does, and Android's back goes on to the root (L985, L988). */
  onClose?: () => void; children: React.ReactNode; testID?: string; actions?: React.ReactNode;
  /** The head: the title in the voice and, with `closeLabel`, the cross at its end. It does not scroll. */
  title?: string; closeLabel?: string; busy?: boolean; /** 86% high whatever is in it (the prototype's long lists). */ tall?: boolean; /** How much of the screen it may take, where that is not 88%. */ maxFraction?: number; /** The body fades at its end over the buttons (.scroll.morebelow :207). */ fadeBody?: boolean;
  /** A head of the screen's own (a shield, a title, a lead): fixed like the title's, only the body scrolls. Wins over `title`. */
  head?: React.ReactNode;
  /** With no way out (no `onClose`), the handle is not drawn either: a sheet that cannot be swiped away does not offer to be (the terms change, :946). */
  handle?: boolean;
}) {
  const where = useRef<Standing>({ y: 0, scroll: 0 });
  const close = () => { if (!busy) onClose?.(); };
  const head = ownHead ?? (title ? <SheetHead title={title} onClose={closeLabel ? close : undefined} closeLabel={closeLabel} /> : null);
  useLeaving(() => (where.current.unseen?.() ? null : { ...where.current, frame: { children, head, actions, tall, maxFraction, handle, fadeBody } }));
  useBackToClose(!!onClose, close, busy);
  return (
    <View style={StyleSheet.absoluteFill} testID={testID} accessibilityViewIsModal>
      <LayerSetOff>
        <Scrim testID="scrim" onPress={close} />
        <RisingSheet testID={testID ? `${testID}-frame` : undefined} tall={tall} maxFraction={maxFraction} fadeBody={fadeBody} handle={handle} onPull={close} closes={!!onClose} from={where} head={head} actions={actions} actionsTestID="sheet-actions">{children}</RisingSheet>
      </LayerSetOff>
    </View>
  );
}

/** The drawing of one of Android's own sheets (SYS): the sheet's rise and fall over a plain ground in the system's face. A tap on
 *  the scrim does nothing without `onClose`; the prototype's Health Connect one is answered only by its buttons. */
export function SystemSheet({ note, title, actions, children, onClose, testID }: { note: string; title: string; actions: readonly SystemAction[]; children?: React.ReactNode; onClose?: () => void; testID?: string }) {
  const where = useRef<Standing>({ y: 0, scroll: 0 });
  const body = <SystemSheetBody note={note} title={title} actions={actions}>{children}</SystemSheetBody>;
  useLeaving(() => ({ ...where.current, frame: { children: body, system: true } }));
  useBackToClose(true, () => onClose?.(), !onClose);
  return (
    <View style={StyleSheet.absoluteFill} testID={testID} accessibilityViewIsModal>
      <LayerSetOff>
        <Scrim testID="scrim" onPress={onClose} />
        <RisingSheet system onPull={() => onClose?.()} from={where}>{body}</RisingSheet>
      </LayerSetOff>
    </View>
  );
}

/** The dialog's widest card, from the generated tokens. */
export const DIALOG_MAX_WIDTH = PEBBLE.layout.contentMaxWidth.dialogsMaxDp;

/** A screen's frame: the screen padding (layout.screenPadding) over a clear background, so the Pebble & Glass surface
 *  behind it (the ground, the ink field and the pebble, drawn by PebbleRoot's ScreenSurface) shows through. A new screen enters
 *  (.enter: it fades in and rises 10 dp). What scrolls fades out under the status bar and above the tab bar (:103-107), and
 *  tells the glass tiles in it where they are. `footer` (a screen's one primary button) is pinned outside the scroll, above the
 *  tab bar, so it shows the moment it appears. `covered`: a dialog of the screen is open over it, so TalkBack does not read what
 *  is behind the dialog. `miniShown`: the mini player floats over the tab bar, so the list ends over it (:104-105);
 *  `miniExtra`: how much taller than its 58 the text made it. */
export function ScreenFrame({ children, testID, scroll = true, footer, covered = false, miniShown = false, miniExtra = 0 }: { children: React.ReactNode; testID?: string; scroll?: boolean; footer?: React.ReactNode; covered?: boolean; miniShown?: boolean; miniExtra?: number }) {
  const { insets } = usePG();
  const keyboard = useKeyboardLift();
  const footLaidOut = useQuietFoot(!!footer);
  const screenTop = useContext(BannerContext) ? UNDER_BANNER_DP : layout.screenTop;
  const lift = navLift(insets.bottom) + (miniShown ? miniExtra : 0);
  const clear = (miniShown ? MINI_CLEARANCE_DP : tabBarClearance) + lift;
  // Where the list itself stops: what is under the masks' clear ends is not drawn at all.
  const top = scroll ? MASK.topClearDp : 0;
  const overTabs = useOverTabBar();
  const masked = (overTabs || miniShown) && !footer;
  const edge = miniShown ? MASK.mini : MASK.tabs;
  const bottom = scroll && masked ? edge.clearDp + lift : 0;
  // Without the frame's scroll the content fills the screen above the footer, so a screen can bound its own ScrollView (N2).
  const inner = <View style={{ flex: scroll ? undefined : 1, paddingTop: screenTop - top, paddingHorizontal: layout.screenX, paddingBottom: footer ? layout.gap : clear - bottom, gap: layout.gap }}>{children}</View>;
  return (
    <EnterView testID={testID} covered={covered} style={{ paddingBottom: keyboard }}>
      {scroll ? <GlassScrollView testID="screen-scroll" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} fadeTop={MASK.topFadeDp} fadeBottom={masked ? edge.fadeDp : 0} style={{ marginTop: top, marginBottom: bottom }}>{inner}</GlassScrollView> : inner}
      {footer ? <View testID="screen-footer" onLayout={footLaidOut} style={{ paddingHorizontal: layout.screenX, paddingTop: layout.gap, paddingBottom: clear }}>{footer}</View> : null}
    </EnterView>
  );
}
/** .isoff .scr (:44): the screen starts under the connection's bar. */
const UNDER_BANNER_DP = 112;
/** The masks of .scr.scroll (:103-107): clear to 34 and whole from 84 under the top edge; whole to 170 and clear from 84 above the bottom one,
 *  or whole to 220 and clear from 156 with the mini player there. */
const MASK = { topClearDp: 34, topFadeDp: 50, tabs: { clearDp: 84, fadeDp: 86 }, mini: { clearDp: 156, fadeDp: 64 } };
/** The last card ends this far above the bottom: over the mini player's top edge, with a gap. */
const MINI_CLEARANCE_DP = PEBBLE.layout.miniPlayer.bottomDp + PEBBLE.layout.miniPlayer.heightDp + layout.gap;
