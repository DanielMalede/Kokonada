// NavBar (F10 group A; P1 §2 Nav, §3 large, §6): the bare nav of main's three tab roots.
//
//   · The tablist of three NavItems in the caller's order; RTL mirrors the order (P1 §3). The selected tab is the caller's,
//     and a press hands the tab's key to the caller. Tabs switch instantly (P1 §4).
//   · At least nav.height (64) plus the bottom inset, which it pads under the items, so the nav never moves (P1 §2). The
//     items sit in the content.maxWidth column, centred on large screens (P1 §3: all chrome aligns to 560).
//   · Bare in Abyss: the surface layer (nav.surface at nav.surfaceOpacity) is drawn only when that opacity is above 0, and
//     the top line (nav.topLine.width in line.hairline) only when its width is above 0, so the field runs beneath (X-3).
//     Whether it sits over a field or in the flow is ChromeHost's.
//   · Its labels and icons are the caller's (shell.nav.*, the DT-10 icon port).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import type { IconName } from '../Icon/Icon.tsx';
import { NavItem } from '../NavItem/NavItem.tsx';
import type { TextScript } from '../Text/Text.tsx';

export interface NavTab {
  readonly key: string;
  readonly icon: IconName;
  /** The tab's name, resolved by the caller. */
  readonly label: string;
}

export interface NavBarProps {
  readonly items: readonly [NavTab, NavTab, NavTab];
  /** The key of the selected tab. */
  readonly selected: string;
  readonly onSelect: (key: string) => void;
  /** The bottom system inset, measured by the composition root (0 when absent). */
  readonly bottomInset?: number;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly testID?: string;
}

export function NavBar({ items, selected, onSelect, bottomInset = 0, script, tier, testID = 'navBar' }: NavBarProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const line = direction.nav.topLine.width;
  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={[styles.bar, { minHeight: base.nav.height + bottomInset, paddingBottom: bottomInset }, line > 0 ? { borderTopWidth: line, borderTopColor: color.line.hairline.hex } : null]}
    >
      {direction.nav.surfaceOpacity > 0 && (
        <View testID={`${testID}.surface`} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color.nav.surface.hex, opacity: direction.nav.surfaceOpacity }]} />
      )}
      <View testID={`${testID}.row`} style={[styles.row, { maxWidth: base.content.maxWidth }]}>
        {items.map((tab) => (
          <NavItem key={tab.key} icon={tab.icon} label={tab.label} selected={tab.key === selected} onPress={() => onSelect(tab.key)} script={script} tier={tier} testID={`${testID}.${tab.key}`} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: 'stretch', justifyContent: 'flex-start' },
  row: { flexDirection: 'row', alignSelf: 'center', width: '100%' },
});
