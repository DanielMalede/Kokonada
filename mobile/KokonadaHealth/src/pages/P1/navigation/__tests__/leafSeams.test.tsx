/// <reference types="node" />
import * as path from 'path';
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { APP_ROOT } from '../../../../testing/guards/productionImports';
import { moduleSpecifiers, readSource } from '../../../../testing/guards/sourceFiles';
import type { ChromeRects, ChromeRectsSource, ScreenFocusSource } from '../contract';
import { ChromeRectsContext, useChromeRects } from '../useChromeRects';
import { ScreenFocusContext, useScreenFocus } from '../useScreenFocus';

// P1's leaf seams (B1 P1 charter §5; PR-SEAMS). Every page may import contract.ts, useScreenFocus.ts and
// useChromeRects.ts (§0.1), so they import nothing but react and the contract: no @react-navigation, no
// page, no adapter. P1's screen layouts provide both contexts (RootStack's screenLayouts, ChromeHost);
// a page only reads them.
//   useScreenFocus(): the screen is focused, re-rendering on a change ("a running field stops on blur").
//   useChromeRects(): null before layout, republished on change, de-duplicated (§5, MainTabs).
// Both throw with no provider above, as the copy port does (D2-A): a page outside a screen layout is a
// wiring bug, never a guess. The sources are stateful fakes with real subscribe semantics.

const NAV = path.join(APP_ROOT, 'src/pages/P1/navigation');

/** A source with a value, a listener set and a publish that notifies every listener, like ChromeHost's. */
function source<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    subscribe(onChange: () => void) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    publish(next: T) {
      value = next;
      for (const listener of [...listeners]) listener();
    },
    listeners: () => listeners.size,
  };
}

const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const RECTS: ChromeRects = { avatar: rect(296, 8, 48, 48), navAndStrip: rect(0, 700, 360, 140), notice: null, strip: rect(0, 700, 360, 72) };
const copyOf = (r: ChromeRects): ChromeRects => JSON.parse(JSON.stringify(r));

function renderHook<T>(read: () => T, wrap: (child: React.ReactElement) => React.ReactElement) {
  const seen: T[] = [];
  function Probe() {
    seen.push(read());
    return null;
  }
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(wrap(<Probe />));
  });
  return { seen, unmount: () => act(() => renderer.unmount()) };
}

describe('P1 leaf seams · imports (§0.1, §5: a static test pins them)', () => {
  it.each(['contract.ts', 'useScreenFocus.ts', 'useChromeRects.ts'])('%s imports only react and the contract', (file) => {
    const full = path.join(NAV, file);
    const allowed = file === 'contract.ts' ? ['react'] : ['react', './contract.ts'];
    for (const spec of moduleSpecifiers(readSource(full), full)) {
      const ok = allowed.includes(spec) || (file === 'contract.ts' && /^\.\.\/\.\.\/\.\.\/app\/ports\/[a-zA-Z]+\.ts$/.test(spec));
      expect({ file, spec, ok }).toEqual({ file, spec, ok: true });
    }
  });
});

describe('useScreenFocus', () => {
  it('reads the focus and re-renders on blur and on focus again', () => {
    const focus = source(true);
    const view = renderHook(useScreenFocus, (c) => <ScreenFocusContext.Provider value={focus as ScreenFocusSource}>{c}</ScreenFocusContext.Provider>);
    expect(view.seen).toEqual([true]);
    act(() => focus.publish(false));
    act(() => focus.publish(true));
    expect(view.seen).toEqual([true, false, true]);
  });

  it('does not re-render when the focus is published unchanged, and lets go of the source on unmount', () => {
    const focus = source(false);
    const view = renderHook(useScreenFocus, (c) => <ScreenFocusContext.Provider value={focus as ScreenFocusSource}>{c}</ScreenFocusContext.Provider>);
    act(() => focus.publish(false));
    expect(view.seen).toEqual([false]);
    expect(focus.listeners()).toBe(1);
    view.unmount();
    expect(focus.listeners()).toBe(0);
  });

  it('throws with no provider above', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(useScreenFocus, (c) => c)).toThrow(/useScreenFocus.*provider/i);
    jest.restoreAllMocks();
  });
});

describe('useChromeRects', () => {
  it('is null before layout, then the published rects', () => {
    const rects = source<ChromeRects | null>(null);
    const view = renderHook(useChromeRects, (c) => <ChromeRectsContext.Provider value={rects as ChromeRectsSource}>{c}</ChromeRectsContext.Provider>);
    expect(view.seen).toEqual([null]);
    act(() => rects.publish(RECTS));
    expect(view.seen).toEqual([null, RECTS]);
  });

  it('republishes on a change, and de-duplicates an equal republish into no render and the same object', () => {
    const rects = source<ChromeRects | null>(RECTS);
    const view = renderHook(useChromeRects, (c) => <ChromeRectsContext.Provider value={rects as ChromeRectsSource}>{c}</ChromeRectsContext.Provider>);
    act(() => rects.publish(copyOf(RECTS)));
    expect(view.seen).toHaveLength(1);
    const moved = { ...copyOf(RECTS), notice: rect(0, 56, 360, 40) };
    act(() => rects.publish(moved));
    expect(view.seen).toHaveLength(2);
    expect(view.seen[1]).toEqual(moved);
    act(() => rects.publish(copyOf(moved)));
    expect(view.seen).toHaveLength(2);
    act(() => rects.publish(null));
    expect(view.seen).toEqual([RECTS, moved, null]);
  });

  it('treats one changed coordinate, and a rect that appears or goes, as a change', () => {
    const rects = source<ChromeRects | null>(RECTS);
    const view = renderHook(useChromeRects, (c) => <ChromeRectsContext.Provider value={rects as ChromeRectsSource}>{c}</ChromeRectsContext.Provider>);
    act(() => rects.publish({ ...copyOf(RECTS), avatar: rect(296, 8, 48, 49) }));
    act(() => rects.publish({ ...copyOf(RECTS), avatar: rect(296, 8, 48, 49), strip: null }));
    expect(view.seen).toHaveLength(3);
    expect(view.seen[2]?.strip).toBeNull();
  });

  it('throws with no provider above', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(useChromeRects, (c) => c)).toThrow(/useChromeRects.*provider/i);
    jest.restoreAllMocks();
  });
});
