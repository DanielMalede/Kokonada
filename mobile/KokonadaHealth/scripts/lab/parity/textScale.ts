// Large text without touching the phone's settings: while the walk is on, every React Native text is given the size Android
// would give it at that font scale (the platform's own tables, FontScaleConverterFactory: small text grows more than large).
// An approximation of the phone's own drawing; the pass on the real setting stays by hand (phone checklist, item 5).
import { StyleSheet, Text, TextInput, type TextStyle } from 'react-native';

type Table = readonly (readonly [sp: number, dp: number])[];
const row = (dp: readonly number[]): Table => [8, 10, 12, 14, 18, 20, 24, 30, 100].map((sp, i) => [sp, dp[i]] as const);
const TABLES: Record<string, Table> = { 1.3: row([10.4, 13, 15.6, 18.8, 21.6, 23.6, 26.4, 30, 100]), 2: row([16, 20, 24, 26, 30, 34, 36, 38, 100]) };

/** Android's size for `sp` at `scale`; a scale with no table grows evenly. */
export function scaledSp(sp: number, scale: number): number {
  const t = TABLES[String(scale)];
  if (!t) return sp * scale;
  if (sp <= t[0][0]) return (sp * t[0][1]) / t[0][0];
  for (let i = 1; i < t.length; i += 1) {
    const [a, x] = t[i - 1]; const [b, y] = t[i];
    if (sp <= b) return x + ((sp - a) / (b - a)) * (y - x);
  }
  return sp;
}

type TextProps = { style?: unknown; allowFontScaling?: boolean; maxFontSizeMultiplier?: number | null };
/** The props of a text as the phone would draw them at `scale`. */
export function scaleTextProps<P extends TextProps>(props: P, scale: number): P {
  const flat = StyleSheet.flatten(props.style as TextStyle) as TextStyle | undefined;
  if (scale === 1 || props.allowFontScaling === false || !flat?.fontSize) return props;
  const cap = props.maxFontSizeMultiplier;
  const size = (v: number) => Math.min(scaledSp(v, scale), cap && cap >= 1 ? v * cap : Infinity);
  return { ...props, style: { ...flat, fontSize: size(flat.fontSize), ...(flat.lineHeight ? { lineHeight: size(flat.lineHeight) } : {}) } };
}

let scale = 1;
export function setTextScale(next: number): void { scale = next; }

type Runtime = Record<string, unknown>;
/** Makes every element of RN's Text and TextInput pass through the scale until the returned function is called. */
export function installTextScale(runtimes: Runtime[] = [require('react/jsx-runtime'), require('react/jsx-dev-runtime'), require('react')]): () => void {
  const undo: Array<() => void> = [];
  for (const rt of runtimes) {
    for (const name of ['jsx', 'jsxs', 'jsxDEV', 'createElement']) {
      const real = rt[name] as ((type: unknown, props: TextProps | null, ...rest: unknown[]) => unknown) | undefined;
      if (typeof real !== 'function') continue;
      rt[name] = (type: unknown, props: TextProps | null, ...rest: unknown[]) =>
        real(type, props && scale !== 1 && (type === Text || type === TextInput) ? scaleTextProps(props, scale) : props, ...rest);
      undo.push(() => { rt[name] = real; });
    }
  }
  return () => { scale = 1; undo.forEach((u) => u()); };
}
