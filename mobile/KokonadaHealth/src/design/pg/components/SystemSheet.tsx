// The drawing of one of Android's own sheets (SYS :1043): a caption that says it is a drawing, a question in the system's face and
// its two buttons. It is an illustration, so it wears Android's look and not ours; the frame and the rise are the sheet's.
import React from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import { usePG } from '../theme/PGProvider';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { SYSTEM_BUTTON, SYSTEM_SHEET } from './paint';
import { HIT_DP, PILL, SPACE } from './metrics';

/** The device's own face: it is the one place where the app's face would be wrong. */
const SYSTEM: TextStyle = { fontFamily: 'sans-serif', textAlign: 'center', textShadowRadius: 0 };
const SYSTEM_MEDIUM: TextStyle = { ...SYSTEM, fontFamily: 'sans-serif-medium', fontWeight: 'normal' };

export type SystemAction = { label: string; onPress: () => void; testID?: string; filled?: boolean; disabled?: boolean };

export function SystemSheetBody({ note, title, children, actions }: { note: string; title: string; /** Between the question and the buttons: a sentence, a device list. */ children?: React.ReactNode; actions: readonly SystemAction[] }) {
  const { theme } = usePG();
  return (
    <>
      <PGText step="caption" tone={3} style={SYSTEM}>{note}</PGText>
      <PGText step="title" accessibilityRole="header" style={[SYSTEM_MEDIUM, styles.title]}>{title}</PGText>
      {children}
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable48 key={a.label} testID={a.testID ?? 'system-action'} accessibilityLabel={a.label} onPress={a.onPress} disabled={a.disabled} style={styles.stretch}
            visualStyle={[styles.button, a.filled ? { backgroundColor: SYSTEM_BUTTON.fill } : null]}>
            <PGText step="body" color={a.filled ? SYSTEM_BUTTON.text : SYSTEM_SHEET[theme].quiet} style={SYSTEM_MEDIUM}>{a.label}</PGText>
          </Pressable48>
        ))}
      </View>
    </>
  );
}

/** Android's own sheet title: 20 on 27 (SYS :1043). */
const TITLE_SP = 20;
const TITLE_RATIO = 1.35;
const styles = StyleSheet.create({
  title: { fontSize: TITLE_SP, lineHeight: TITLE_SP * TITLE_RATIO },
  actions: { alignSelf: 'stretch', gap: SPACE.s8 },
  stretch: { alignSelf: 'stretch' },
  button: { minHeight: HIT_DP, borderRadius: PILL, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.s16 },
});
