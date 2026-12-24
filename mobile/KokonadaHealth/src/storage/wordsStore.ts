// The person's own words about a moment (prototype L637, L1113; DEC-215, AC-field, SH-context-04): kept only on this
// phone, in the encrypted store the app already has (src/storage/secureStore.ts), for 30 days, attached to the moment
// they belong to. They never leave the phone:
//   • the text travels in OnPhoneWords, an object that is not a string, serialises as nothing and prints as a label, so
//     a request body, a log line or a template that takes it by mistake carries no text;
//   • only the board's field, the moment sheet and the export file written on this phone call read().
// Nothing here logs. src/__tests__/ownWordsOnPhone.test.ts pins who may import this file.

const TEXT = new WeakMap<OnPhoneWords, string>();
/** prototype L637: the field's maxlength. */
export const WORDS_MAX = 500;
/** prototype L637: "30 יום". */
export const WORDS_DAYS = 30;
const DAY = 24 * 3_600_000;

export class OnPhoneWords {
  /** Nominal: no plain object or string passes for it, and it passes for neither. */
  private readonly onThisPhoneOnly = true;
  constructor(text: string) {
    // Never half a character pair at the cut.
    TEXT.set(this, text.slice(0, WORDS_MAX).replace(/[\uD800-\uDBFF]$/, ''));
  }
  read(): string { return this.onThisPhoneOnly ? TEXT.get(this) ?? '' : ''; }
  isEmpty(): boolean { return this.read().trim() === ''; }
  toJSON(): undefined { return undefined; }
  toString(): string { return '[on this phone]'; }
}
export const NO_WORDS = new OnPhoneWords('');

export type WordsView = { words: OnPhoneWords; daysLeft: number };
type Local = { getItem(key: string): string | null; setItem(key: string, value: string): boolean; removeItem(key: string): void };
type Row = { id: string; at: number; w: string };

/** Whose words this phone holds: one account at a time, so another account's sign-in erases the ones before it. */
const OWNER_KEY = 'pebble.words.owner';
/** Under the family of the account's offline notes (accountKeys PENDING_KEY_PREFIX), so the deletion teardown that
 *  removes `pebble.pending.<uid>.` removes the words too (profileServices accountKeyPrefixes). */
export const wordsKey = (accountId: string): string => `pebble.pending.${accountId}.words.v1`;

export class WordsStore {
  private constructor(private readonly local: Local, private readonly account: string, private readonly now: () => number) {}

  /** Opens the account's words: another account's are erased first, and what is past its 30 days goes. */
  static open(local: Local, account: string, now: () => number): WordsStore {
    const owner = local.getItem(OWNER_KEY);
    if (owner !== null && owner !== account) local.removeItem(wordsKey(owner));
    if (owner !== account) local.setItem(OWNER_KEY, account);
    const s = new WordsStore(local, account, now);
    s.prune();
    return s;
  }

  /** Erases every word this phone holds, whoever's: a sign-out, a remote end, an account switch, a deletion. */
  static eraseAll(local: Local, account: string | null): void {
    const owner = local.getItem(OWNER_KEY);
    if (owner !== null) local.removeItem(wordsKey(owner));
    if (account !== null) local.removeItem(wordsKey(account));
    local.removeItem(OWNER_KEY);
  }

  private rows(): Row[] {
    const raw = this.local.getItem(wordsKey(this.account));
    if (raw === null) return [];
    try {
      const v: unknown = JSON.parse(raw);
      return Array.isArray(v)
        ? v.filter((r): r is Row => !!r && typeof r.id === 'string' && typeof r.at === 'number' && Number.isFinite(r.at) && typeof r.w === 'string')
        : [];
    } catch { return []; }
  }
  private write(rows: Row[]): boolean {
    if (!rows.length) { this.local.removeItem(wordsKey(this.account)); return true; }
    return this.local.setItem(wordsKey(this.account), JSON.stringify(rows));
  }
  /** Rows still inside their 30 days; one stamped in the future (the clock went back) counts from now. */
  private alive(): Row[] {
    const t = this.now();
    return this.rows().map((r) => (r.at > t ? { ...r, at: t } : r)).filter((r) => t - r.at < WORDS_DAYS * DAY);
  }
  prune(): void {
    const before = this.rows();
    const after = this.alive();
    if (after.length !== before.length || after.some((r, i) => r.at !== before[i].at)) this.write(after);
  }
  /** False when the phone did not take them (no space): the caller keeps the field as it is. */
  attach(id: string, words: OnPhoneWords): boolean {
    if (words.isEmpty()) return true;
    return this.write(this.alive().filter((r) => r.id !== id).concat({ id, at: this.now(), w: words.read().trim() }));
  }
  get(id: string): WordsView | null {
    this.prune(); // an app that stays open past the 30 days erases them too
    const r = this.alive().find((x) => x.id === id);
    if (!r) return null;
    return { words: new OnPhoneWords(r.w), daysLeft: Math.max(1, Math.ceil((r.at + WORDS_DAYS * DAY - this.now()) / DAY)) };
  }
  /** A note saved offline got its moment id from the server: its words follow it. */
  move(from: string, to: string): void {
    const rows = this.alive();
    if (rows.some((r) => r.id === from)) this.write(rows.map((r) => (r.id === from ? { ...r, id: to } : r)));
  }
  remove(id: string): void {
    const rows = this.alive();
    if (rows.some((r) => r.id === id)) this.write(rows.filter((r) => r.id !== id));
  }
  /** For the export file written on this phone (prototype L677), and nothing else. */
  forExport(): OnPhoneExport { this.prune(); return this.alive().map((r) => ({ momentId: r.id, at: new Date(r.at).toISOString(), words: new OnPhoneWords(r.w) })); }
}
export type OnPhoneExport = Array<{ momentId: string; at: string; words: OnPhoneWords }>;
