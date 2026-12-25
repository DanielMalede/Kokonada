// W-09: a number next to its noun. One rule in one place. A sentence with a count has its many-form under its own key and, where
// the noun changes, `<key>.one` (exactly 1) and `<key>.two` (Hebrew only: the dual, "שעתיים", "יומיים"). t() reads the count from the
// whole-number value `n` and picks the form; a key with no forms reads the same for every number.
import { STRINGS, type StrKey } from './strings';

export type Count = 'one' | 'two' | 'many';

/** Hebrew: 1, the dual for 2, the rest. English: 1, the rest (a 2 reads as many). */
export const countOf = (n: number, lang: 'he' | 'en'): Count => (n === 1 ? 'one' : n === 2 && lang === 'he' ? 'two' : 'many');

/** The key to read for this count: its `.one` or `.two` form when it exists, else the key itself. */
export function pluralKey(key: StrKey, n: number, lang: 'he' | 'en'): StrKey {
  const c = countOf(n, lang);
  if (c === 'many') return key;
  const form = `${key}.${c}`;
  return form in STRINGS ? (form as StrKey) : key;
}
