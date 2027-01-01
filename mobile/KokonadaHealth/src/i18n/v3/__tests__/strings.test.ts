import { STRINGS } from '../strings';
import { t, englishNotFinal } from '../t';

const HEB = /[֐-׿]/;
const vars = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort();

describe('v3 string catalog — Hebrew and English from one file', () => {
  const entries = Object.entries(STRINGS) as Array<[string, { he: string; en: string; enStatus?: string }]>;

  it('every key has both languages, non-empty, with the same runtime values', () => {
    for (const [k, s] of entries) {
      expect([k, s.he.length > 0, s.en.length > 0]).toEqual([k, true, true]);
      expect([k, vars(s.he)]).toEqual([k, vars(s.en)]);
    }
  });

  it('English never carries Hebrew', () => {
    expect(entries.filter(([, s]) => HEB.test(s.en)).map(([k]) => k)).toEqual([]);
  });

  it('A-01 / DEC-216: the AI notice and the body sentence are verbatim', () => {
    expect(STRINGS['ai.notice'].he).toBe('שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות.');
    expect(STRINGS['ai.bodyNotice'].he).toBe('הצבע והמילה בחלוק הם הערכה אוטומטית של מצב הגוף לפי הדופק.');
  });

  it('erasure dialogs say they cannot be undone (DEC-218)', () => {
    for (const k of ['mdel.cannot', 'wd.cannotRestore', 'lrnreset.body'] as const) {
      expect(STRINGS[k].he).toContain('אי אפשר לשחזר');
    }
  });

  it('t() picks the language and fills runtime values; an unknown value stays visible', () => {
    expect(t('play.left', 'he', { m: 12 })).toBe('נשארו 12 דק׳');
    expect(t('play.left', 'en', { m: 12 })).toBe('12 min left');
    expect(t('play.left', 'en')).toBe('{m} min left');
  });

  it('every English value that is not final is listed, with its status', () => {
    const listed = englishNotFinal();
    const expected = entries.filter(([, s]) => s.enStatus).map(([k, s]) => ({ key: k, status: s.enStatus }));
    expect(listed).toEqual(expected);
    expect(listed.length).toBeGreaterThan(0);
  });
});
