// Every P1 screen layout provides the focus and chrome-rects contexts (charter §5 "Every layout
// provides the focus and chrome-rects contexts"), wraps the page in its error boundary, and, in the
// main group's pushed and modal screens, adds the strip slot at the bottom unless the route sets
// showsNowPlaying (P1-L B).

import React, { useMemo, useRef, useSyncExternalStore, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ChromeRectsSource, PageRoute, ScreenFocusSource, StripPlacement } from './contract.ts';
import { ChromeRectsContext } from './useChromeRects.ts';
import { ScreenFocusContext } from './useScreenFocus.ts';
import { StripSlot } from './StripSlot.tsx';
import { PageErrorBoundary } from '../system/PageErrorBoundary.tsx';

/** A focus source whose value the layout sets from its navigator. */
export function createFocusSource(initial: boolean): ScreenFocusSource & { set(next: boolean): void } {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    set(next) {
      if (next === value) return;
      value = next;
      for (const fn of [...listeners]) fn();
    },
  };
}

/** A focus source that is the AND of two others (a tab: the active tab while main itself is focused). */
export function useDerivedFocus(a: ScreenFocusSource, active: boolean): ScreenFocusSource {
  const own = useRef(createFocusSource(a.get() && active)).current;
  const outer = useSyncExternalStore((fn) => a.subscribe(fn), () => a.get());
  own.set(outer && active);
  return own;
}

export interface ScreenLayoutProps {
  readonly focus: ScreenFocusSource;
  readonly rects: ChromeRectsSource;
  /** Where the strip sits on this screen, or null for none (boot screens, tabs: ChromeHost draws theirs). */
  readonly strip: StripPlacement | null;
  readonly onClose?: () => void;
  readonly children: React.ReactNode;
}

export function ScreenLayout({ focus, rects, strip, onClose, children }: ScreenLayoutProps) {
  return (
    <ScreenFocusContext.Provider value={focus}>
      <ChromeRectsContext.Provider value={rects}>
        <View style={styles.fill}>
          <View style={styles.fill}>
            <PageErrorBoundary onClose={onClose}>{children}</PageErrorBoundary>
          </View>
          {strip !== null && <StripSlot placement={strip} />}
        </View>
      </ChromeRectsContext.Provider>
    </ScreenFocusContext.Provider>
  );
}

/** Where a route's strip sits, by its group (§6 "Strip"). */
export function stripFor(route: Pick<PageRoute, 'group' | 'showsNowPlaying'>, signedIn: boolean): StripPlacement | null {
  if (!signedIn || route.showsNowPlaying) return null;
  if (route.group === 'pushed') return 'pushed';
  if (route.group === 'modal') return 'modal';
  return null;
}

/** A stable key for a component map. */
export function useStable<T>(make: () => T, deps: readonly unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(make, deps);
}

export type AnyScreen = ComponentType<object>;

const styles = StyleSheet.create({ fill: { flex: 1 } });
