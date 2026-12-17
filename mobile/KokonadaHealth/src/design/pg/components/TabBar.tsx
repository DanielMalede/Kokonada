// The floating tab bar: three items on a glass pill, labels always visible, the chosen item on a translucent pill in
// weight 600. 62dp high (84 at 200% text), 278 wide, 20dp above the bottom.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { GlassPanel } from '../glass/GlassPanel';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { PILL, WEIGHT_STRONG } from './metrics';

const TB = PEBBLE.layout.tabBar;

export type TabItem = { id: string; label: string };
export type TabBarProps = { items: readonly TabItem[]; value: string; onChange: (id: string) => void; testID?: string };

export function TabBar({ items, value, onChange, testID = 'tabBar' }: TabBarProps) {
  const { t, fontScale, direction } = usePG();
  if (items.length !== TB.items) throw new Error(`the tab bar has exactly ${TB.items} items`);
  const tall = fontScale >= PEBBLE.typography.rules.reflow.decorationDroppedAtFontScale;
  return (
    <GlassPanel usage="tabBar" radius={PILL} testID={testID} style={[styles.bar, { height: tall ? TB.heightAtFontScale200Dp : TB.heightDp, direction }]}>
      <View style={styles.row}>
        {items.map((item) => {
          const selected = item.id === value;
          return (
            <View key={item.id} style={styles.item}>
              <Pressable48
                testID={`${testID}.${item.id}`}
                visualTestID={`${testID}.${item.id}.visual`}
                onPress={() => onChange(item.id)}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected }}
                style={styles.stretch}
                visualStyle={[styles.pill, selected ? { backgroundColor: rgbaString(t.selected.segmentFill) } : null]}
              >
                <PGText step="label" tone={selected ? 1 : 2} weight={selected ? WEIGHT_STRONG : undefined}>{item.label}</PGText>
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
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: PEBBLE.spacing.segmented.padDp },
  item: { flex: 1 },
  stretch: { alignSelf: 'stretch' },
  pill: { minHeight: TB.heightDp - 2 * PEBBLE.spacing.segmented.padDp, borderRadius: PILL, alignItems: 'center', justifyContent: 'center' },
});
