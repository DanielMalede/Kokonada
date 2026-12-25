// t(): one lookup for every v3 string, Hebrew or English, with `{name}` runtime values.
import { STRINGS, type StrKey, type Str } from './strings';

export type Lang = 'he' | 'en';
export type { StrKey };

export function t(key: StrKey, lang: Lang, vars?: Record<string, string | number>): string {
  const s: Str = STRINGS[key];
  const raw = lang === 'en' ? s.en : s.he;
  if (!vars) return raw;
  return raw.replace(/\{([a-z]+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

/** The English values that are not final (pending / drafted / open), for the copy review and the report. */
export function englishNotFinal(): Array<{ key: string; status: string }> {
  return (Object.entries(STRINGS) as Array<[string, Str]>)
    .filter(([, s]) => s.enStatus)
    .map(([key, s]) => ({ key, status: s.enStatus as string }));
}
