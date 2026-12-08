// ChromeHost (B1 P1 charter §5 MainTabs; spec §2): the main group's chrome. The TopBar (root variant, the
// Avatar at the end, which opens P9.you), and the bottom stack [notice slot, strip slot, NavBar]: in flow
// over an ordinary tab, transparent and over the content on a `field` tab (X-3). It measures each piece
// and publishes the rects through a ChromeRectsSource (useChromeRects reads it): null before the first
// layout, republished on change (the reader de-duplicates).

import React, { useEffect, useMemo, useReducer, useRef } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Avatar } from '../../../design/v2/components/Avatar/Avatar.tsx';
import { NavBar, type NavTab } from '../../../design/v2/components/NavBar/NavBar.tsx';
import { TopBar } from '../../../design/v2/components/TopBar/TopBar.tsx';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../../../design/v2/insets/systemInsets.ts';
import type { ChromeRects, ChromeRectsSource, Rect, TabName } from './contract.ts';
import { useShell } from './shellContext.ts';
import { StripSlot } from './StripSlot.tsx';
import { SystemStateHost } from '../system/SystemStateHost.tsx';
import { monogram } from '../system/monogram.ts';

/** A ChromeRectsSource ChromeHost writes into; a boot screen gets one that stays null. */
export function createChromeRectsSource(): ChromeRectsSource & { set(next: ChromeRects | null): void } {
  let value: ChromeRects | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    set(next) {
      value = next;
      for (const fn of [...listeners]) fn();
    },
  };
}

export const TAB_ORDER: readonly TabName[] = ['session', 'body', 'archive'];

export interface ChromeHostProps {
  readonly active: TabName;
  readonly onSelect: (tab: TabName) => void;
  readonly onAvatar: () => void;
  /** The active tab draws a field: the chrome is transparent and overlays it. */
  readonly field: boolean;
  readonly linkNotice: boolean;
  readonly onLinkDismiss: () => void;
  readonly rects: ChromeRectsSource & { set(next: ChromeRects | null): void };
  readonly children: React.ReactNode;
}

type Piece = 'avatar' | 'top' | 'bottom' | 'notice' | 'strip';

export function ChromeHost({ active, onSelect, onAvatar, field, linkNotice, onLinkDismiss, rects, children }: ChromeHostProps) {
  const { ports, tier, script } = useShell();
  const copy = useCopy();
  const insets = useSystemInsets();
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const layout = useRef<Partial<Record<Piece, Rect>>>({});
  const root = useRef<{ width: number; height: number }>({ width: 0, height: 0 });

  useEffect(() => ports.auth.subscribe(rerender), [ports.auth]);

  const publish = () => {
    const l = layout.current;
    if (!l.top || !l.bottom) return;
    const width = root.current.width;
    const navAndStrip: Rect = { x: 0, y: l.bottom.y + (l.notice?.height ?? 0), width, height: l.bottom.height - (l.notice?.height ?? 0) };
    const notice = l.notice && l.notice.height > 0 ? { x: 0, y: l.bottom.y, width, height: l.notice.height } : null;
    const strip = l.strip && l.strip.height > 0 ? { x: 0, y: l.bottom.y + (l.notice?.height ?? 0), width, height: l.strip.height } : null;
    rects.set({ avatar: { x: 0, y: l.top.y, width, height: l.top.height }, navAndStrip, notice, strip });
  };
  const measure = (piece: Piece) => (e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    layout.current = { ...layout.current, [piece]: { x, y, width, height } };
    publish();
  };

  const items = useMemo(() => TAB_ORDER.map((key) => ({
    key,
    icon: key,
    label: copy.text(`shell.nav.${key}` as never),
  })) as unknown as readonly [NavTab, NavTab, NavTab], [copy]);

  const profile = ports.auth.profile();
  const letter = profile === null ? null : monogram(profile.displayName);
  const overlay = field ? styles.overlayTop : null;
  const overlayBottom = field ? styles.overlayBottom : null;

  return (
    <View style={styles.fill} onLayout={(e) => { root.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height }; publish(); }}>
      <View testID="chrome.top" style={overlay} onLayout={measure('top')}>
        <TopBar
          variant="root"
          topInset={insets.top}
          end={<Avatar letter={letter} label={copy.text('shell.nav.you' as never)} onPress={onAvatar} script={script} tier={tier} testID="chrome.avatar" />}
        />
      </View>
      <View style={styles.fill} testID="chrome.content">{children}</View>
      <View testID="chrome.bottom" style={overlayBottom} onLayout={measure('bottom')}>
        <SystemStateHost onTabRoot linkNotice={linkNotice} onLinkDismiss={onLinkDismiss} onHeight={(height) => { layout.current = { ...layout.current, notice: { x: 0, y: 0, width: 0, height } }; publish(); }} />
        <StripSlot placement="tabs" onHeight={(height) => { layout.current = { ...layout.current, strip: { x: 0, y: 0, width: 0, height } }; publish(); }} />
        <NavBar items={items} selected={active} onSelect={(key) => onSelect(key as TabName)} bottomInset={insets.bottom} script={script} tier={tier} testID="chrome.nav" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlayTop: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
  overlayBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 1 },
});
