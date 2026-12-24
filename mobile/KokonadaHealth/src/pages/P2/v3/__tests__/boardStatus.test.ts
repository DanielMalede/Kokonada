// The board's status pill and its greeting (prototype session :521-:522, AGE :342, DP :924), drawn from the state lane's
// pillOf and greetingKey (src/state/v3/boardHeader.ts): what the pill says about the body reading, and how a returning user is
// greeted before a tap. The reading is a plain line with its age, never on the pebble, and gone without consent (BRIEF
// ruling 3); a live number comes only from a live reading.
import { boardGreeting, pillText } from '../boardStatus';
import { t, type StrKey } from '../../../../i18n/v3/t';
import type { Pill } from '../../../../state/v3/boardHeader';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const line = (p: Pill, strap: string | null = null) => pillText(p, he, strap);
const reading = (age: 'live' | 'min' | 'hours', ageN: number, source: 'health_connect' | 'ble_strap' = 'health_connect'): Pill =>
  ({ kind: 'reading', reading: { bpm: null, age, ageN, source, confidence: 'medium', baseline: null } });

describe('the status pill says what the body reading is', () => {
  it('without consent: "רק מצב רוח", no dot', () => {
    expect(line({ kind: 'moodOnly' })).toEqual({ text: 'רק מצב רוח', dot: false });
  });
  it('a live reading: the dot and "חי · 62 לדקה"', () => {
    expect(line({ kind: 'live', bpm: 62 })).toEqual({ text: 'חי · 62 לדקה', dot: true });
  });
  it('the strap reconnecting, and access to Health Connect gone', () => {
    expect(line({ kind: 'strapSearching' }).text).toBe('מתחברים שוב לרצועה…');
    expect(line({ kind: 'hcNoAccess' }).text).toBe('Health Connect · אין גישה');
  });
  it('a reading from a source: its name and its age', () => {
    expect(line(reading('live', 0)).text).toBe('Health Connect · עכשיו');
    expect(line(reading('min', 2)).text).toBe('Health Connect · לפני 2 דק׳');
    expect(line(reading('hours', 3)).text).toBe('Health Connect · לפני 3 שעות');
    expect(line(reading('min', 4, 'ble_strap'), 'Polar H10').text).toBe('Polar H10 · לפני 4 דק׳');
  });
  it('a source with no recent reading', () => {
    expect(line({ kind: 'noReading' }).text).toBe('אין קריאה עדכנית של הדופק');
  });
});

describe('a returning user is greeted by the time of day, before a tap', () => {
  it.each([['morning', 'בוקר טוב.', 'מה ההרגשה הבוקר?'], ['noon', 'צהריים טובים.', 'מה ההרגשה היום?'], ['evening', 'ערב טוב.', 'מה ההרגשה הערב?'], ['night', 'היי.', 'מה ההרגשה עכשיו?']] as const)('%s', (part, title, ask) => {
    expect(boardGreeting(he, part)).toEqual({ title, ask });
  });
});
