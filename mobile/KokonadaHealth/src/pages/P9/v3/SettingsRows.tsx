// The rows of the music and notification settings: a switch row (one control, 48dp, its state said in words by the
// sub line and by accessibilityState, never by colour alone) and a plain section head.
import React from 'react';
import { Pressable, View } from 'react-native';
import { Txt, useUi } from '../../../app/ui/primitives';
import { layout, radius, rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { rgbaString } from '../../../design/pg/color/colour';

const T = PEBBLE.components.toggle;

export function Head({ children }: { children: string }) {
  return <Txt v="label" tone={2}>{children}</Txt>;
}

export function ToggleRow({ title, sub, on, disabled, onPress, testID }: {
  title: string; sub?: string; on: boolean; disabled?: boolean; onPress: () => void; testID: string;
}) {
  const { c, theme } = useUi();
  const tk = PEBBLE.themes[theme].toggle;
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={title} accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={{ minHeight: spacing.row.minHeight, minWidth: layout.touchTargetMin, paddingVertical: spacing.row.padY, flexDirection: 'row', alignItems: 'center', gap: spacing.row.gap, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
      <View style={{ flex: 1, gap: space.s2 }}>
        <Txt v="body" bold>{title}</Txt>
        {sub ? <Txt v="caption" tone={2}>{sub}</Txt> : null}
      </View>
      {/* Track 1's toggle look (components.toggle and the theme's neutral toggle colours); the thumb sits at the logical end when on. */}
      <View testID={`${testID}.track`} style={{ width: T.widthDp, height: T.heightDp, borderRadius: radius.pill, borderWidth: stroke.ring, borderColor: rgbaString(on ? tk.trackOn : tk.trackOffRing), backgroundColor: rgbaString(on ? tk.trackOn : tk.trackOff), justifyContent: 'center', paddingHorizontal: T.insetDp - stroke.ring, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View testID={`${testID}.thumb`} style={{ width: T.thumbDp, height: T.thumbDp, borderRadius: radius.pill, backgroundColor: rgbaString(on ? tk.thumbOn : tk.thumbOff) }} />
      </View>
    </Pressable>
  );
}
