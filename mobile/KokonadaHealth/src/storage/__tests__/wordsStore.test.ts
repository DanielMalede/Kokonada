// The person's own words (prototype L637, L1113; DEC-215): on this phone only, 30 days, over the app's one encrypted store.
import { NO_WORDS, OnPhoneWords, WORDS_MAX, WordsStore, wordsKey } from '../wordsStore';
import { SecureStore } from '../secureStore';

const DAY = 24 * 3_600_000;
function world() {
  const disk = new Map<string, string>();
  let full = false;
  const store = new SecureStore({
    backend: {
      encrypted: true, set: (k: string, v: string) => { if (full) throw new Error('full'); disk.set(k, v); }, getString: (k: string) => disk.get(k),
      delete: (k: string) => { disk.delete(k); }, getAllKeys: () => [...disk.keys()], clearAll: () => disk.clear(),
    } as never,
    cipher: { encrypt: (s: string) => `e:${encodeURIComponent(s).split('').reverse().join('')}`, decrypt: (s: string) => decodeURIComponent(s.slice(2).split('').reverse().join('')) } as never,
  });
  const w = { now: 1_000 * DAY, disk, store, fill: (v: boolean) => { full = v; }, open: (who = 'u1') => WordsStore.open(store, who, () => w.now) };
  return w;
}
const W = (s: string) => new OnPhoneWords(s);

describe('OnPhoneWords carries text only to who reads it', () => {
  it('serialises as nothing, prints as a label, and is cut at the field\'s 500', () => {
    const w = W('secret evening');
    expect(JSON.stringify({ note: w, list: [w], deep: { w } })).toBe('{"list":[null],"deep":{}}');
    expect(`${w} ${String(w)}`).not.toContain('secret');
    expect(Object.values(w).join()).not.toContain('secret');
    expect(w.read()).toBe('secret evening');
    expect(W('x'.repeat(900)).read()).toHaveLength(WORDS_MAX);
    expect(W(`${'x'.repeat(499)}\u{1F642}`).read()).toBe('x'.repeat(499));
    expect([NO_WORDS.isEmpty(), W('  ').isEmpty(), w.isEmpty()]).toEqual([true, true, false]);
  });
});

describe('WordsStore', () => {
  it('keeps the words with their moment, encrypted at rest, and counts the days left', () => {
    const w = world();
    expect(w.open().attach('m1', W(' after a long day '))).toBe(true);
    expect([...w.disk.values()].join()).not.toContain('long day');
    const got = w.open().get('m1')!;
    expect([got.words.read(), got.daysLeft]).toEqual(['after a long day', 30]);
    w.now += 12 * DAY + 1;
    expect(w.open().get('m1')!.daysLeft).toBe(18);
    expect(w.open().get('m2')).toBeNull();
  });

  it('30 days later they are gone from the disk, at the next open', () => {
    const w = world();
    w.open().attach('m1', W('a'));
    w.now += 30 * DAY - 1;
    expect(w.open().get('m1')?.daysLeft).toBe(1);
    w.now += 1;
    expect(w.open().get('m1')).toBeNull();
    expect(w.disk.has(wordsKey('u1'))).toBe(false);
  });

  it('a store that stays open past the 30 days erases them at the read that finds them old, not only at the next open', () => {
    const w = world();
    const s = w.open();
    s.attach('m1', W('a'));
    w.now += 30 * DAY;
    expect(s.get('m1')).toBeNull();
    expect(w.disk.has(wordsKey('u1'))).toBe(false);
    s.attach('m2', W('b'));
    w.now += 30 * DAY;
    expect(s.forExport()).toEqual([]);
    expect(w.disk.has(wordsKey('u1'))).toBe(false);
  });

  it('a clock set back never gives more than 30 days from now', () => {
    const w = world();
    w.open().attach('m1', W('a'));
    w.now -= 400 * DAY;
    expect(w.open().get('m1')?.daysLeft).toBe(30);
    w.now += 30 * DAY;
    expect(w.open().get('m1')).toBeNull();
  });

  it('another account on this phone erases the words of the one before it; the same one keeps them', () => {
    const w = world();
    w.open('u1').attach('m1', W('a'));
    expect(w.open('u1').get('m1')).not.toBeNull();
    expect(w.open('u2').get('m1')).toBeNull();
    expect(w.open('u1').get('m1')).toBeNull();
    expect(w.disk.has(wordsKey('u1'))).toBe(false);
  });

  it('eraseAll leaves no word and no owner, also when nobody is named', () => {
    const w = world();
    w.open('u1').attach('m1', W('a'));
    WordsStore.eraseAll(w.store, null);
    expect([...w.disk.keys()]).toEqual([]);
  });

  it('a moment deleted takes its words; a note uploaded moves them to its moment id; the last one leaves no key', () => {
    const w = world();
    const s = w.open();
    s.attach('c1', W('a')); s.attach('m2', W('b'));
    s.move('c1', 'm1');
    expect([s.get('c1'), s.get('m1')?.words.read()]).toEqual([null, 'a']);
    s.remove('m1'); s.remove('m2');
    expect(w.disk.has(wordsKey('u1'))).toBe(false);
  });

  it('no space: attach says so and what was kept stays; an unreadable record reads as none', () => {
    const w = world();
    w.open().attach('m1', W('a'));
    w.fill(true);
    expect(w.open().attach('m2', W('b'))).toBe(false);
    w.fill(false);
    expect(w.open().get('m1')?.words.read()).toBe('a');
    w.store.setItem(wordsKey('u1'), '{"not":"a list"}');
    expect(w.open().get('m1')).toBeNull();
  });

  it('its key falls under the family the account deletion already erases (profileServices accountKeyPrefixes)', () => {
    expect(wordsKey('u1').startsWith('pebble.pending.u1.')).toBe(true);
  });
});
