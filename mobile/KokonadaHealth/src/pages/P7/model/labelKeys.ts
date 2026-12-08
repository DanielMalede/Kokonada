// P7's headline vocabulary (charter §3 "Headline", fork P7-B option B; regulatory P7-O2): a closed Map from the
// server's coarse `affect.domain` and `affect.band` to an R word key. Keyed from `affect` only: the legacy status
// never reaches it. The `emotional` domain is not on the list (ADR-0013: nothing infers valence), and an off-list
// pair has no word, so the page draws `state.fallback`. A Map, so an inherited name (`__proto__`, `toString`)
// never resolves.

/** The taxonomy's domains a word may name (backend stateTaxonomy.DOMAINS, less `emotional`). */
const DOMAINS = ['rest', 'stress', 'focus', 'movement', 'rhythm'] as const;
/** affectEngine.BAND_LABELS; the server's `n/a` is no claim and has no word. */
const BANDS = ['min', 'low', 'mid', 'high', 'peak'] as const;

export type StateWordKey = `state.word.${(typeof DOMAINS)[number]}.${(typeof BANDS)[number]}`;

const LABELS: ReadonlyMap<string, StateWordKey> = new Map(
  DOMAINS.flatMap((d) => BANDS.map((b) => [`${d}\u0000${b}`, `state.word.${d}.${b}` as StateWordKey] as const)),
);

/** Every word key, for the copy spec (R, held). */
export const STATE_WORD_KEYS: readonly StateWordKey[] = [...LABELS.values()];

/** The word key for a domain and band, or null when the pair is off the closed list. */
export function labelKeyFor(domain: string, band: string): StateWordKey | null {
  return LABELS.get(`${domain}\u0000${band}`) ?? null;
}
