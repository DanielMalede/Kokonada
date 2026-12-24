// The environment every Pebble & Glass component reads. A prop wins over the device value, so a test (and the component
// gallery, which shows night and day, Hebrew and English side by side) sets what the device would say.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, I18nManager, useColorScheme, useWindowDimensions } from 'react-native';
import { SystemInsetsContext } from '../../v2/insets/systemInsets';
import { neutralPalette, type Palette, type Theme } from '../color/mood';
import { motionPlan, type MotionPlan } from '../motion/motion';
import { PEBBLE } from '../tokens/pebble.generated';
import { shouldStack } from '../type/typeScale';

/**
 * An OS setting behind an interface: the value now, and every change. The same shape as `PowerSaveSource` in
 * `src/design/v2/motion/ports.ts`, held here and not imported because T-25 (`__tests__/residue.test.ts`) keeps every file of
 * this layer, and everything it imports, out of `design/v2/motion`; `PGProvider.test.tsx` proves the two are assignable both ways.
 */
export type PowerSaveSource = { read(): Promise<boolean>; subscribe(onChange: (value: boolean) => void): () => void };

export type Direction = 'rtl' | 'ltr';

export type Insets = { readonly top: number; readonly bottom: number; readonly start: number; readonly end: number };
const NO_INSETS: Insets = { top: 0, bottom: 0, start: 0, end: 0 };

export type PGEnv = {
  readonly theme: Theme;
  /** The theme's tokens: themes.night or themes.day. */
  readonly t: (typeof PEBBLE.themes)[Theme];
  readonly direction: Direction;
  readonly isRTL: boolean;
  readonly reducedMotion: boolean;
  readonly motion: MotionPlan;
  readonly fontScale: number;
  readonly widthDp: number;
  /** Below 375dp width, or above 150% text: pairs stack (T-14). */
  readonly stackPairs: boolean;
  /** A small phone (360 by 640 class): full-screen consent, the 64dp decoration. */
  readonly small: boolean;
  /** Glass may blur: false only when blur is turned off (T-20). Battery saver keeps it: there the background moves slower, and nothing else changes (prototype:398, :585). */
  readonly blur: boolean;
  /** The OS battery saver is on: the ink moves at the prototype's .45 of its speed and a tap does not bloom. */
  readonly lowPower: boolean;
  /** The window's system insets in dp (status bar, navigation bar, cutout), zero where no adapter measures them. */
  readonly insets: Insets;
  /** The pebble and ink colours: the mood's, or the neutral palette on a legal surface (T-08). */
  readonly palette: Palette;
  /** How far the mood colour is in, 0 (the neutral ink) to 1: plain glass outside the canvas follows a fade with it. */
  readonly mk: number;
};

export type PGProviderProps = {
  theme?: Theme;
  direction?: Direction;
  reducedMotion?: boolean;
  fontScale?: number;
  widthDp?: number;
  /** Force battery saver on (a test, the gallery). The OS value comes through `powerSave`. */
  lowPower?: boolean;
  /** The OS battery saver: one stable source, made once (no React Native API reads it; the native adapter is the app's to supply). */
  powerSave?: PowerSaveSource;
  insets?: Insets;
  blur?: boolean;
  palette?: Palette;
  children?: React.ReactNode;
};

const Ctx = createContext<PGEnv | null>(null);

/** The OS reduced-motion setting, live. False until the device answers. */
export function useReducedMotionSetting(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    try {
      void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (live) setOn(Boolean(v)); }).catch(() => undefined);
      const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setOn(Boolean(v)));
      return () => { live = false; sub?.remove?.(); };
    } catch {
      return () => { live = false; };
    }
  }, []);
  return on;
}

export function resolveEnv(input: {
  theme: Theme; direction: Direction; reducedMotion: boolean; fontScale: number; widthDp: number;
  lowPower: boolean; blur: boolean; palette?: Palette; insets?: Insets;
}): PGEnv {
  const { theme, direction, reducedMotion, fontScale, widthDp, lowPower, blur } = input;
  return {
    theme,
    t: PEBBLE.themes[theme],
    direction,
    isRTL: direction === 'rtl',
    reducedMotion,
    motion: motionPlan(reducedMotion),
    fontScale,
    widthDp,
    stackPairs: shouldStack(widthDp, fontScale),
    small: widthDp < PEBBLE.typography.rules.reflow.stackPairsBelowWidthDp,
    blur,
    lowPower,
    insets: input.insets ?? NO_INSETS,
    palette: input.palette ?? neutralPalette(theme),
  };
}

/** A battery-saver source a native adapter can feed: `set` is called with the OS value at launch and on every change. */
export function createPowerSaveSignal(initial = false): { source: PowerSaveSource; set(value: boolean): void } {
  let value = initial;
  const listeners = new Set<(v: boolean) => void>();
  return {
    source: {
      read: () => Promise.resolve(value),
      subscribe: (onChange) => { listeners.add(onChange); return () => { listeners.delete(onChange); }; },
    },
    set(next) { value = next; listeners.forEach((l) => l(next)); },
  };
}

/** The OS battery saver, live. False until the source answers, and when it refuses to (blur is the default look). */
function usePowerSave(source: PowerSaveSource | undefined): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!source) return undefined;
    let live = true;
    let changed = false;
    const stop = source.subscribe((v) => { changed = true; if (live) setOn(Boolean(v)); });
    source.read().then((v) => { if (live && !changed) setOn(Boolean(v)); }, () => undefined);
    return () => { live = false; stop(); };
  }, [source]);
  return source ? on : false;
}

export function PGProvider({ theme, direction, reducedMotion, fontScale, widthDp, lowPower = false, powerSave, insets, blur = true, palette, children }: PGProviderProps) {
  const scheme = useColorScheme();
  const window = useWindowDimensions();
  const systemReduced = useReducedMotionSetting();
  const osLowPower = usePowerSave(powerSave);
  const adapter = useContext(SystemInsetsContext);
  const env = useMemo(
    () => resolveEnv({
      theme: theme ?? (scheme === 'light' ? 'day' : 'night'),
      direction: direction ?? (I18nManager.isRTL ? 'rtl' : 'ltr'),
      reducedMotion: reducedMotion ?? systemReduced,
      fontScale: fontScale ?? window.fontScale,
      widthDp: widthDp ?? window.width,
      lowPower: lowPower || osLowPower,
      blur,
      palette,
      mk: 0,
      insets: insets ?? (adapter ? { top: adapter.top, bottom: adapter.bottom, start: adapter.start, end: adapter.end } : NO_INSETS),
    }),
    [theme, scheme, direction, reducedMotion, systemReduced, fontScale, widthDp, window.width, window.fontScale, lowPower, osLowPower, blur, palette, insets, adapter],
  );
  return <Ctx.Provider value={env}>{children}</Ctx.Provider>;
}

/** A nested provider that changes only the palette (a mood, or the neutral palette of a legal surface) and its mk. */
export function PaletteScope({ palette, mk = 0, children }: { palette: Palette; mk?: number; children?: React.ReactNode }) {
  const env = usePG();
  const next = useMemo(() => ({ ...env, palette, mk }), [env, palette, mk]);
  return <Ctx.Provider value={next}>{children}</Ctx.Provider>;
}

export function usePG(): PGEnv {
  const env = useContext(Ctx);
  if (!env) throw new Error('usePG needs a <PGProvider>');
  return env;
}
