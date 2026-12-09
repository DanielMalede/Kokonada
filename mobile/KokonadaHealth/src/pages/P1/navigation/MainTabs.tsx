// MainTabs (B1 P1 charter §5): Session, Body and Archive. Lazy (a tab mounts on its first visit) and kept
// mounted (a visited tab never unmounts, as v1's MB-032); back from a tab root exits (backBehavior none:
// the root stack's default) — except that back on Body or Archive goes to Session first (the home tab), so a
// back press never drops a person out of the app from a tab they only reached by tapping (test build E2E #93).
// Each tab's screen focus is "this tab is active and main itself is focused",
// so a running field stops on blur (§5 "Focus") and under a pushed screen.
//
// The tabs are drawn here rather than through @react-navigation/bottom-tabs: the chrome (ChromeHost) is
// the shell's own and must overlay a field tab, which the bottom-tabs bar cannot, and the tab state is
// three keys.

import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import type { PageRoute, ScreenFocusSource, TabName } from './contract.ts';
import { ChromeHost, TAB_ORDER, createChromeRectsSource } from './ChromeHost.tsx';
import { ScreenLayout, useDerivedFocus, type AnyScreen } from './screenLayout.tsx';

/** Back from any other tab returns here; back from here exits (the root stack's default). */
export const HOME_TAB: TabName = 'session';

export interface MainTabsProps {
  /** The tabs routes, by tab. A tab with none shows the plain ground. */
  readonly tabs: Partial<Record<TabName, { readonly route: PageRoute; readonly component: AnyScreen }>>;
  /** Main's own focus in the root stack. */
  readonly focus: ScreenFocusSource;
  readonly onAvatar: () => void;
  readonly linkNotice: boolean;
  readonly onLinkDismiss: () => void;
  readonly rects: ReturnType<typeof createChromeRectsSource>;
  readonly initialTab?: TabName;
  /** A tab asked for from outside (ShellRoot's tab navigate); each new nonce selects it. */
  readonly request?: { readonly tab: TabName; readonly nonce: number };
}

export function MainTabs({ tabs, focus, onAvatar, linkNotice, onLinkDismiss, rects, initialTab = 'session', request }: MainTabsProps) {
  const [active, setActive] = useState<TabName>(initialTab);
  const asked = request?.tab;
  const nonce = request?.nonce;
  useEffect(() => { if (asked !== undefined) setActive(asked); }, [asked, nonce]);
  // Hardware back. The handler is registered after the navigator's, so it is asked first; it takes the press only
  // while main itself is focused (a pushed screen or a modal over main lets the navigator pop it) and only off the
  // home tab. A sheet or a page's own handler registered later is asked before this one.
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!focus.get() || activeRef.current === HOME_TAB) return false;
      setActive(HOME_TAB);
      return true;
    });
    return () => sub.remove();
  }, [focus]);
  const visited = useRef(new Set<TabName>([initialTab]));
  visited.current.add(active);
  const field = tabs[active]?.route.field === true;

  return (
    <ChromeHost active={active} onSelect={setActive} onAvatar={onAvatar} field={field} linkNotice={linkNotice} onLinkDismiss={onLinkDismiss} rects={rects}>
      {TAB_ORDER.filter((tab) => visited.current.has(tab)).map((tab) => (
        <TabSlot key={tab} tab={tab} active={tab === active} entry={tabs[tab]} focus={focus} rects={rects} />
      ))}
    </ChromeHost>
  );
}

function TabSlot({ tab, active, entry, focus, rects }: {
  tab: TabName;
  active: boolean;
  entry: MainTabsProps['tabs'][TabName];
  focus: ScreenFocusSource;
  rects: MainTabsProps['rects'];
}) {
  const tokens = useTokens();
  const own = useDerivedFocus(focus, active);
  const Component = entry?.component;
  return (
    <View testID={`tab.${tab}`} style={[StyleSheet.absoluteFill, { backgroundColor: tokens.color.ground.hex }, !active && styles.hidden]} pointerEvents={active ? 'auto' : 'none'} accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
      <ScreenLayout focus={own} rects={rects} strip={null}>
        {Component ? <Component /> : null}
      </ScreenLayout>
    </View>
  );
}

const styles = StyleSheet.create({ hidden: { opacity: 0 } });
