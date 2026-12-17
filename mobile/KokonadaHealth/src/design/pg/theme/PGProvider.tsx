// The environment every Pebble & Glass component reads. A prop wins over the device value, so a test (and the component
// gallery, which shows night and day, Hebrew and English side by side) sets what the device would say.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, I18nManager, PixelRatio, useColorScheme, useWindowDimensions } from 'react-native';
import { neutralPalette, type Palette, type Theme } from '../color/mood';
import { motionPlan, type MotionPlan } from '../motion/motion';
import { PEBBLE } from '../tokens/pebble.generated';
import { shouldStack } from '../type/typeScale';

export type Direction = 'rtl' | 'ltr';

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
  /** Glass may blur: false in low-power mode or when blur is turned off (T-20). */
  readonly blur: boolean;
  /** The pebble and ink colours: the mood's, or the neutral palette on a legal surface (T-08). */
  readonly palette: Palette;
};

export type PGProviderProps = {
  theme?: Theme;
  direction?: Direction;
  reducedMotion?: boolean;
  fontScale?: number;
  widthDp?: number;
  lowPower?: boolean;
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
  lowPower: boolean; blur: boolean; palette?: Palette;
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
    blur: blur && !lowPower,
    palette: input.palette ?? neutralPalette(theme),
  };
}

export function PGProvider({ theme, direction, reducedMotion, fontScale, widthDp, lowPower = false, blur = true, palette, children }: PGProviderProps) {
  const scheme = useColorScheme();
  const window = useWindowDimensions();
  const systemReduced = useReducedMotionSetting();
  const env = useMemo(
    () => resolveEnv({
      theme: theme ?? (scheme === 'light' ? 'day' : 'night'),
      direction: direction ?? (I18nManager.isRTL ? 'rtl' : 'ltr'),
      reducedMotion: reducedMotion ?? systemReduced,
      fontScale: fontScale ?? PixelRatio.getFontScale(),
      widthDp: widthDp ?? window.width,
      lowPower,
      blur,
      palette,
    }),
    [theme, scheme, direction, reducedMotion, systemReduced, fontScale, widthDp, window.width, lowPower, blur, palette],
  );
  return <Ctx.Provider value={env}>{children}</Ctx.Provider>;
}

/** A nested provider that changes only the palette (a mood, or the neutral palette of a legal surface). */
export function PaletteScope({ palette, children }: { palette: Palette; children?: React.ReactNode }) {
  const env = usePG();
  const next = useMemo(() => ({ ...env, palette }), [env, palette]);
  return <Ctx.Provider value={next}>{children}</Ctx.Provider>;
}

export function usePG(): PGEnv {
  const env = useContext(Ctx);
  if (!env) throw new Error('usePG needs a <PGProvider>');
  return env;
}
