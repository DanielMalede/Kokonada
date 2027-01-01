// W-09: a number stands next to its noun in the right form, in Hebrew with its dual ("שעתיים", "יומיים") and in English.
// One rule in one place (plural.ts, used by t()); each sentence is written once per form, next to its many-form key.
import { STRINGS } from '../strings';
import { countOf, pluralKey } from '../plural';
import { t } from '../t';

describe('the rule', () => {
  it('Hebrew: 1 is one, 2 is the dual, the rest is many; English: 1 is one, the rest is many', () => {
    expect([0, 1, 2, 3, 11].map((n) => countOf(n, 'he'))).toEqual(['many', 'one', 'two', 'many', 'many']);
    expect([0, 1, 2, 3, 11].map((n) => countOf(n, 'en'))).toEqual(['many', 'one', 'many', 'many', 'many']);
  });

  it('a form is chosen only when its key exists; a key with no forms is the same for every number', () => {
    expect(pluralKey('age.hours', 1, 'he')).toBe('age.hours.one');
    expect(pluralKey('age.hours', 2, 'he')).toBe('age.hours.two');
    expect(pluralKey('age.hours', 2, 'en')).toBe('age.hours');
    expect(pluralKey('age.hours', 5, 'he')).toBe('age.hours');
    expect(pluralKey('doc.what.version', 1, 'he')).toBe('doc.what.version');
    expect(pluralKey('doc.what.version', 2, 'he')).toBe('doc.what.version');
  });

  it('t() applies it only for a whole-number {n}; any other value keeps the key as it is', () => {
    expect(t('age.hours', 'he', { n: 1 })).toBe('לפני שעה');
    expect(t('age.hours', 'he', { n: '1' })).toBe('לפני 1 שעות');
    expect(t('age.hours', 'he', { n: 1.5 })).toBe('לפני 1.5 שעות');
    expect(t('age.hours', 'he')).toBe('לפני {n} שעות');
  });
});

// [key, n, Hebrew, English, extra values]
const CASES: Array<[string, number, string, string, Record<string, string | number>?]> = [
  ['age.hours', 1, 'לפני שעה', '1 hour ago'],
  ['age.hours', 2, 'לפני שעתיים', '2 hours ago'],
  ['age.hours', 5, 'לפני 5 שעות', '5 hours ago'],
  ['bodyScr.age.hours', 1, 'לפני שעה', '1 hour ago'],
  ['bodyScr.age.hours', 2, 'לפני שעתיים', '2 hours ago'],
  ['bodyScr.age.hours', 7, 'לפני 7 שעות', '7 hours ago'],
  ['bodyScr.base.hcStale', 1, 'הנתונים מלפני שעה. ל-Kokonada אין כרגע גישה ל-Health Connect.', 'The data is from 1 hour ago. Kokonada has no access to Health Connect right now.'],
  ['bodyScr.base.hcStale', 2, 'הנתונים מלפני שעתיים. ל-Kokonada אין כרגע גישה ל-Health Connect.', 'The data is from 2 hours ago. Kokonada has no access to Health Connect right now.'],
  ['played.wait.sec', 1, 'שנייה', '1 second'],
  ['played.wait.sec', 2, 'שתי שניות', '2 seconds'],
  ['played.wait.sec', 40, '40 שניות', '40 seconds'],
  ['played.wait.min', 1, 'דקה', '1 minute'],
  ['played.wait.min', 2, 'שתי דקות', '2 minutes'],
  ['played.wait.min', 5, '5 דקות', '5 minutes'],
  ['moment.leftDays', 1, 'נמחק בעוד יום', 'Deleted in 1 day'],
  ['moment.leftDays', 2, 'נמחק בעוד יומיים', 'Deleted in 2 days'],
  ['moment.leftDays', 30, 'נמחק בעוד 30 ימים', 'Deleted in 30 days'],
  ['delpend.tries', 1, 'המחיקה עוד לא הגיעה לשרת. ניסינו פעם אחת מאז 25.12.2026. החשבון נשאר נעול במכשיר הזה, וננסה שוב לבד.', 'The deletion has not reached the server yet. We tried once since 25.12.2026. The account stays locked on this device, and we will keep trying on our own.', { since: '25.12.2026' }],
  ['delpend.tries', 2, 'המחיקה עוד לא הגיעה לשרת. ניסינו פעמיים מאז 25.12.2026. החשבון נשאר נעול במכשיר הזה, וננסה שוב לבד.', 'The deletion has not reached the server yet. We tried 2 times since 25.12.2026. The account stays locked on this device, and we will keep trying on our own.', { since: '25.12.2026' }],
  ['delpend.tries', 4, 'המחיקה עוד לא הגיעה לשרת. ניסינו 4 פעמים מאז 25.12.2026. החשבון נשאר נעול במכשיר הזה, וננסה שוב לבד.', 'The deletion has not reached the server yet. We tried 4 times since 25.12.2026. The account stays locked on this device, and we will keep trying on our own.', { since: '25.12.2026' }],
  ['vault.c.pendingTries', 2, 'ביטול ההסכמה עוד לא הגיע לשרת. ניסינו פעמיים מאז 25.12.2026. הקריאות במכשיר עצורות, וננסה שוב לבד.', 'The withdrawal has not reached the server yet. We have tried 2 times since 25.12.2026. Reading on the device is stopped, and we will keep trying on our own.', { since: '25.12.2026' }],
  ['learned.fromMoments', 1, 'מסט אחד', 'From 1 set'],
  ['learned.fromMoments', 2, 'משני סטים', 'From 2 sets'],
  ['learned.fromMoments', 6, 'מ-6 סטים', 'From 6 sets'],
  ['learned.fromAnswers', 1, 'מתשובה אחת', 'From 1 answer'],
  ['learned.fromAnswers', 2, 'משתי תשובות', 'From 2 answers'],
  ['learned.fromAnswers', 6, 'מ-6 תשובות', 'From 6 answers'],
  ['su.err.wrong', 1, 'הקוד לא נכון. נשאר ניסיון אחד.', 'The code is wrong. 1 try left.'],
  ['su.err.wrong', 2, 'הקוד לא נכון. נשארו שני ניסיונות.', 'The code is wrong. 2 tries left.'],
  ['su.err.wrong', 3, 'הקוד לא נכון. נשארו 3 ניסיונות.', 'The code is wrong. 3 tries left.'],
  ['e.code.leftN', 2, 'נשארו שני ניסיונות.', '2 tries left.'],
  ['e.code.leftN', 4, 'נשארו 4 ניסיונות.', '4 tries left.'],
  ['e.resend.wait', 1, 'אפשר לשלוח קוד חדש בעוד שנייה', 'You can send a new code in 1 second'],
  ['e.resend.wait', 2, 'אפשר לשלוח קוד חדש בעוד שתי שניות', 'You can send a new code in 2 seconds'],
  ['e.resend.wait', 30, 'אפשר לשלוח קוד חדש בעוד 30 שניות', 'You can send a new code in 30 seconds'],
  ['vault.phone.agoN', 2, 'לפני יומיים', '2 days ago'],
  ['vault.phone.agoN', 9, 'לפני 9 ימים', '9 days ago'],
  ['archive.sum.few.n', 2, 'שתי נקודות השבוע. התמונה תופיע מ-3 נקודות.', '2 points this week. The picture appears from 3 points.'],
  ['logout.unsentMomentsN', 2, 'שני רגעים שעוד לא עלו: יציאה עכשיו תמחק אותם מהטלפון, והם לא יעלו לחשבון.', '2 moments that have not been uploaded: signing out now will delete them from the phone, and they will not be uploaded to the account.'],
  ['delpend.momentsN', 2, 'שני רגעים שעוד לא עלו יימחקו גם הם.', '2 moments that have not been uploaded will be deleted too.'],
  ['exp.unsentN', 2, 'שני רגעים שעוד לא עלו לא ייכללו בקובץ.', '2 moments that have not been uploaded will not be included in the file.'],
];

describe('every sentence with a count', () => {
  it.each(CASES)('%s with %i', (...[key, n, he, en, extra]) => { // a fifth named argument is jest's own `done` for a row of four
    const vars = { ...(extra ?? {}), n };
    expect([t(key as never, 'he', vars), t(key as never, 'en', vars)]).toEqual([he, en]);
  });

  // Where the screen keeps its own sentence for exactly one, the many-form key never gets 1; where the list stays short of 3 it is shown from 3.
  const SEPARATE_ONE: Record<string, string> = {
    'vault.phone.agoN': 'vault.phone.ago1', 'archive.pendingMany': 'archive.pendingOne', 'logout.unsentMomentsN': 'logout.unsentMoments1',
    'delpend.momentsN': 'delpend.moments1', 'exp.unsentN': 'exp.unsent1', 'archive.sum.few.n': 'archive.sum.few.one', 'e.code.leftN': 'e.code.left1',
  };
  const FROM_THREE = ['archive.sum.body.pleasantMore', 'archive.sum.body.pleasantLess', 'archive.sum.body.unpleasantMore', 'archive.sum.body.unpleasantLess'];

  it('the exceptions are real: each has its own sentence for one, with no number in it', () => {
    for (const [, one] of Object.entries(SEPARATE_ONE)) {
      const s = STRINGS[one as keyof typeof STRINGS] as { he: string; en: string };
      expect([one, /\{n\}/.test(s.he + s.en)]).toEqual([one, false]);
    }
  });

  it('no count of one reads as a plural: "1 שעות", "1 hours", "1 times", "1 days", "1 sets" and the rest', () => {
    const bad = /(^|[^\d.])1 (שעות|שניות|דקות|ימים|פעמים|סטים|תשובות|ניסיונות|רגעים|hours|seconds|minutes|days|times|sets|answers|tries|moments)(?![֐-׿\w])/;
    const keys = Object.keys(STRINGS).filter((k) => /\{n\}/.test(STRINGS[k as keyof typeof STRINGS].he + STRINGS[k as keyof typeof STRINGS].en) && !/\.(one|two)$/.test(k) && !(k in SEPARATE_ONE) && !FROM_THREE.includes(k));
    const out: string[] = [];
    for (const k of keys) for (const lang of ['he', 'en'] as const) { if (bad.test(t(k as never, lang, { n: 1, since: 'x' }))) out.push(`${k}/${lang}`); }
    expect(out).toEqual([]);
  });
});
