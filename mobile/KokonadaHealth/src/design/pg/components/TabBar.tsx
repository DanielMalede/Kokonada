// The floating tab bar: three items on a sheet-filled pill, each a 22dp icon over a 12sp label (always visible), the chosen
// item on a translucent pill in the stronger ink. The contract draws the caption step at weight 400 only, so the chosen label
// is not bolder: the prototype's weight 600 on a 12px label is an open question for the contract. 62dp high (84 at 200% text), 278 wide, 20dp above the bottom.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { GlassPanel } from '../glass/GlassPanel';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import type { TabGlyph } from './PGIcon';
import { PGIcon } from './PGIcon';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { PILL } from './metrics';

const TB = PEBBLE.layout.tabBar;
/** The prototype's 1px between the icon and its label (.tab button gap). */
const ICON_LABEL_GAP = 1;

export type TabItem = { id: string; label: string; icon: TabGlyph };
export type TabBarProps = { items: readonly TabItem[]; value: string; onChange: (id: string) => void; testID?: string };

export function TabBar({ items, value, onChange, testID = 'tabBar' }: TabBarProps) {
  const { t, fontScale, direction, insets } = usePG();
  if (items.length !== TB.items) throw new Error(`the tab bar has exactly ${TB.items} items`);
  const tall = fontScale >= PEBBLE.typography.rules.reflow.decorationDroppedAtFontScale;
  return (
    <GlassPanel usage="tabBar" radius={PILL} testID={testID} style={[styles.bar, { height: tall ? TB.heightAtFontScale200Dp : TB.heightDp, bottom: TB.bottomDp + insets.bottom, direction }]}>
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
                <PGIcon testID={`${testID}.${item.id}.icon`} name={item.icon} sizeDp={TB.iconDp} strokeDp={TB.iconStrokeDp} color={rgbaString(t.text[selected ? 1 : 2])} />
                <PGText testID={`${testID}.${item.id}.label`} step="caption" tone={selected ? 1 : 2}>{item.label}</PGText>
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
  pill: { minHeight: TB.heightDp - 2 * PEBBLE.spacing.segmented.padDp, borderRadius: PILL, alignItems: 'center', justifyContent: 'center', gap: ICON_LABEL_GAP },
});
