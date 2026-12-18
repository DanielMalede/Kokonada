// The rows of the music and notification settings: a switch row (one control, 48dp, its state said in words by the
// sub line and by accessibilityState, never by colour alone) and a plain section head.
import React from 'react';
import { Pressable, View } from 'react-native';
import { Txt, useUi } from '../../../app/ui/primitives';
import { layout, radius, rgba, space, spacing, stroke } from '../../../app/theme/pebble';

export function Head({ children }: { children: string }) {
  return <Txt v="label" tone={2}>{children}</Txt>;
}

export function ToggleRow({ title, sub, on, disabled, onPress, testID }: {
  title: string; sub?: string; on: boolean; disabled?: boolean; onPress: () => void; testID: string;
}) {
  const { c } = useUi();
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={title} accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={{ minHeight: spacing.row.minHeight, minWidth: layout.touchTargetMin, paddingVertical: spacing.row.padY, flexDirection: 'row', alignItems: 'center', gap: spacing.row.gap, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
      <View style={{ flex: 1, gap: space.s2 }}>
        <Txt v="body" bold>{title}</Txt>
        {sub ? <Txt v="caption" tone={2}>{sub}</Txt> : null}
      </View>
      <View style={{ width: 44, height: 26, borderRadius: radius.pill, borderWidth: on ? stroke.ring : stroke.hairline, borderColor: rgba(on ? c.selectedRing : c.glassBorder), backgroundColor: on ? rgba(c.chipFill) : 'transparent', justifyContent: 'center', paddingHorizontal: 3, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: rgba(on ? c.text1 : c.text3) }} />
      </View>
    </Pressable>
  );
}
