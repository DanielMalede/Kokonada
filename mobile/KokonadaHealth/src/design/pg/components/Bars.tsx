// What stands at the top of a screen: the back bar (backBar :445), an icon button, the two-part head of a sheet, and the
// notes and bars that carry a sentence (.note :176, .aib :108, .offl :88).
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { GlassPanel } from '../glass/GlassPanel';
import { Entrance } from '../motion/Enter';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { GLYPH_DP, PGGlyph, type GlyphName } from './PGGlyph';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { GAP_DP, HIT_DP, NOTE_PAD_X_DP, OFF_OPACITY, PILL, SPACE } from './metrics';

const BACK_GAP_DP = 6;

/** The arrow and where it leads (.t2, 14), 48 high at the start of the row; `trailing` stands at the end. */
export function BackBar({ label, onPress, trailing, testID = 'back' }: { label: string; onPress: () => void; trailing?: React.ReactNode; testID?: string }) {
  return (
    <View style={styles.bar}>
      <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={label} visualStyle={styles.back}>
        <PGGlyph name="back" tone={2} />
        <PGText step="label" tone={2}>{label}</PGText>
      </Pressable48>
      {trailing}
    </View>
  );
}

export type IconButtonProps = {
  icon: GlyphName; accessibilityLabel: string; onPress: () => void; disabled?: boolean; testID?: string;
  glyphDp?: number; tone?: 1 | 2 | 3;
  /** A glass circle of this diameter behind the glyph (the play button is 72, :playing). */
  glassDp?: number; style?: StyleProp<ViewStyle>; accessibilityState?: { selected?: boolean; busy?: boolean; expanded?: boolean };
};

export function IconButton({ icon, accessibilityLabel, onPress, disabled, testID = 'icon-button', glyphDp = GLYPH_DP, tone = 1, glassDp, style, accessibilityState }: IconButtonProps) {
  const size = glassDp ?? HIT_DP;
  return (
    <Pressable48 testID={testID} onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel} accessibilityState={accessibilityState} style={style}
      glassRadius={glassDp ? PILL : undefined} visualStyle={[styles.icon, { width: size, height: size }, disabled ? styles.off : null]}>
      <PGGlyph name={icon} sizeDp={glyphDp} tone={tone} />
    </Pressable48>
  );
}

/** A sheet's head: its title in the voice (24) and, at the end, the cross that closes it. */
export function SheetHead({ title, onClose, closeLabel, testID }: { title: string; onClose?: () => void; closeLabel?: string; testID?: string }) {
  return (
    <View style={styles.bar}>
      <PGText step="voice.s" accessibilityRole="header" testID={testID} style={styles.title}>{title}</PGText>
      {onClose && closeLabel ? <IconButton icon="close" accessibilityLabel={closeLabel} onPress={onClose} testID="sheet-close" /> : null}
    </View>
  );
}

/** A short sentence on glass, with room for one button (.note): it fades and rises in when it appears, or comes in with its screen. */
export function Note({ children, action, testID, live = true, alert = false }: { children: string; action?: React.ReactNode; testID?: string; live?: boolean; /** What it says is a failure: told at once, not when the reader is free (role="alert"). */ alert?: boolean }) {
  const { motion } = usePG();
  return (
    <Entrance joins durationMs={motion.enter.durationMs} easing={motion.enter.easing} riseDp={motion.enter.fromTranslateYDp}>
      <GlassPanel usage="tiles" radius={PEBBLE.radius.note} testID={testID} style={styles.note}>
        <View testID={testID ? `${testID}.words` : undefined} accessibilityLiveRegion={alert ? 'assertive' : live ? 'polite' : undefined} accessibilityRole={alert ? 'alert' : undefined} style={styles.fill}><PGText step="label" style={styles.noteText}>{children}</PGText></View>
        {action}
      </GlassPanel>
    </Entrance>
  );
}

/** The bar that says there is no connection (.offl): a struck cloud and a sentence. The screen places it. */
export function StatusBarNote({ children, icon = 'cloudOff', action, testID }: { children: string; icon?: GlyphName; action?: React.ReactNode; testID?: string }) {
  return (
    <GlassPanel usage="tiles" radius={PEBBLE.radius.offlineBanner} testID={testID} style={styles.status}>
      <PGGlyph name={icon} sizeDp={STATUS_GLYPH_DP} />
      <View accessibilityLiveRegion="polite" style={styles.fill}><PGText step="caption" style={styles.start}>{children}</PGText></View>
      {action}
    </GlassPanel>
  );
}

/**
 * A sentence the law asks for, on its own dark (by day light) plate so the ink never lowers its contrast (.aib :108): glass, so the ink
 * behind it is blurred and its light held down, with the plate's own flat fill and border in place of the glass's. Its blur is its
 * own 14, one pass more, over the plate alone. With blur off, or before the canvas knows it, the plate is the same fill over the
 * ink as it is.
 */
export function DisclosurePlate({ children, testID }: { children: string; testID?: string }) {
  const { t } = usePG();
  const n = t.disclosureNotice;
  return (
    <GlassPanel usage="tiles" blurDp={PLATE_BLUR_DP} radius={PEBBLE.radius.disclosureNotice} testID={testID ? `${testID}.plate` : undefined} style={[styles.plate, { backgroundColor: rgbaString(n.fill), borderColor: rgbaString(n.border) }]}>
      <PGText step="caption" testID={testID} color={rgbaString(n.text)} style={styles.plateText}>{children}</PGText>
    </GlassPanel>
  );
}

const PLATE_BLUR_DP = 14;
const STATUS_GLYPH_DP = 18;
/** .offl padding 9 (:88). */
const STATUS_PAD_Y_DP = 9;
const NOTICE_SP = PEBBLE.typography.extra.disclosureNotice;
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HIT_DP },
  back: { flexDirection: 'row', alignItems: 'center', gap: BACK_GAP_DP, minHeight: HIT_DP },
  icon: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center', borderRadius: PILL },
  off: { opacity: OFF_OPACITY },
  title: { flex: 1, textAlign: 'left' },
  fill: { flex: 1 },
  start: { textAlign: 'left' },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: GAP_DP, minHeight: HIT_DP, paddingVertical: SPACE.s8, paddingHorizontal: NOTE_PAD_X_DP },
  noteText: { lineHeight: 14 * 1.35, textAlign: 'left' },
  status: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s8, paddingVertical: STATUS_PAD_Y_DP, paddingHorizontal: NOTE_PAD_X_DP },
  /** No sheen, no top light and no shadow: .aib has none. */
  plate: { experimental_backgroundImage: [], boxShadow: [], paddingVertical: SPACE.s4, paddingHorizontal: NOTE_PAD_X_DP },
  plateText: { fontSize: NOTICE_SP, lineHeight: NOTICE_SP * 1.3, textAlign: 'left', textShadowRadius: 0 },
});
