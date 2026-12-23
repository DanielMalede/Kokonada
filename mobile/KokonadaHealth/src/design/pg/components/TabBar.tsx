// The floating tab bar: three items on a sheet-filled pill, each a 22dp icon over a 12sp label (always visible), the chosen
// item on a translucent pill in the stronger ink. The chosen label is 600 (:59; UI-702). 62dp high (84 at 200% text), 278 wide, 20dp above the bottom.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassPanel } from '../glass/GlassPanel';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGGlyph, type GlyphName } from './PGGlyph';
import { ChosenFill } from './ChosenFill';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { TAB_ON } from './paint';
import { PILL, navLift, WEIGHT_STRONG } from './metrics';

const TB = PEBBLE.layout.tabBar;
/** The prototype's 1px between the icon and its label (.tab button gap). */
const ICON_LABEL_GAP = 1;
/** .tab button (:58): padding 5 14, at least 64 wide; 50.4 high in the reference. */
const PILL_MIN_WIDTH_DP = 64;
const PILL_MIN_HEIGHT_DP = 50;
const PILL_PAD_X_DP = 14;
const PILL_PAD_Y_DP = 5;

export type TabItem = { id: string; label: string; icon: GlyphName; /** The id its press carries in a test, when it is not `<testID>.<id>`. */ testID?: string };
export type TabBarProps = { items: readonly TabItem[]; value: string; onChange: (id: string) => void; accessibilityLabel?: string; testID?: string; /** `ink` where the list above it fades out before it, so it is live glass; without it, it is solid. */ over?: 'ink' | 'content' };

export function TabBar({ items, value, onChange, accessibilityLabel, testID = 'tabBar', over }: TabBarProps) {
  const { theme, fontScale, direction, insets } = usePG();
  if (items.length !== TB.items) throw new Error(`the tab bar has exactly ${TB.items} items`);
  const tall = fontScale >= PEBBLE.typography.rules.reflow.decorationDroppedAtFontScale;
  return (
    <GlassPanel usage="tabBar" over={over} radius={PILL} testID={testID} style={[styles.bar, { height: tall ? TB.heightAtFontScale200Dp : TB.heightDp, bottom: TB.bottomDp + navLift(insets.bottom), direction }]}>
      <View style={styles.row} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
        {items.map((item) => {
          const selected = item.id === value;
          return (
            <View key={item.id} style={styles.item}>
              <Pressable48
                testID={item.testID ?? `${testID}.${item.id}`}
                visualTestID={`${testID}.${item.id}.visual`}
                onPress={() => onChange(item.id)}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected }}
                style={styles.stretch}
                visualStyle={styles.pill}
              >
                <ChosenFill testID={`${testID}.${item.id}.fill`} on={selected} color={TAB_ON[theme]} radius={PILL} />
                <PGGlyph testID={`${testID}.${item.id}.icon`} name={item.icon} sizeDp={TB.iconDp} tone={selected ? 1 : 2} />
                <PGText testID={`${testID}.${item.id}.label`} step="caption" weight={selected ? WEIGHT_STRONG : undefined} tone={selected ? 1 : 2}>{item.label}</PGText>
              </Pressable48>
            </View>
          );
        })}
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', bottom: TB.bottomDp, alignSelf: 'center', width: TB.widthDp },
  // justify-content: space-around (:57): the chosen pill is 64 by 50, not the third of the bar.
  row: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  item: { flex: 1, alignItems: 'center' },
  stretch: { alignSelf: 'center' },
  pill: { minWidth: PILL_MIN_WIDTH_DP, minHeight: PILL_MIN_HEIGHT_DP, paddingHorizontal: PILL_PAD_X_DP, paddingVertical: PILL_PAD_Y_DP, borderRadius: PILL, alignItems: 'center', justifyContent: 'center', gap: ICON_LABEL_GAP },
});
