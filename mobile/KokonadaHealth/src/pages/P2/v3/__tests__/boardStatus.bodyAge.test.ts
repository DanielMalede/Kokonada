// UI-1005 (LOOK-1 finding 6): the board's title follows the age of the body reading (prototype :522 when/ho): "הגוף שלך עכשיו."
// while it is live, "הגוף שלך, לפני כמה דקות." for minutes, "הגוף שלך, לפני 3 שעות." for hours; and a returning person with a
// body reading keeps the greeting, the body in the sentence under it ("לפי הדופק הגוף שקט. ומה ההרגשה הבוקר?").
import { t, type StrKey } from '../../../../i18n/v3/t';
import { bodyGreetAsk, bodyTitle } from '../boardStatus';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);

describe('the body title by its age', () => {
  it('live or unknown: now', () => {
    expect(bodyTitle(he, 'live', 0)).toBe('הגוף שלך עכשיו.');
    expect(bodyTitle(he, null, 0)).toBe('הגוף שלך עכשיו.');
  });
  it('minutes: a few minutes ago', () => {
    expect(bodyTitle(he, 'min', 2)).toBe('הגוף שלך, לפני כמה דקות.');
  });
  it('hours: their number', () => {
    expect(bodyTitle(he, 'hours', 3)).toBe('הגוף שלך, לפני 3 שעות.');
  });
});

describe('the greeting with a body reading', () => {
  it('the body word, then the part of the day\'s question', () => {
    expect(bodyGreetAsk(he, 'quiet', 'morning')).toBe('לפי הדופק הגוף שקט. ומה ההרגשה הבוקר?');
    expect(bodyGreetAsk(he, 'steady', 'noon')).toBe('לפי הדופק הגוף יציב. ומה ההרגשה היום?');
  });
});
