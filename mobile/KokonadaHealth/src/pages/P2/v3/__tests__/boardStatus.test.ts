// The board's status pill and its greeting (prototype session :521-:522, AGE :342, DP :924): what the pill says about the body
// reading, and how a returning user is greeted before a tap. The reading is a plain line with its age, never on the pebble, and
// gone without consent (BRIEF ruling 3); a live number comes only from a live reading the state hands over.
import { boardGreeting, statusLine, type BodyLink } from '../boardStatus';
import { t, type StrKey } from '../../../../i18n/v3/t';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const NOW = Date.parse('2026-12-23T14:20:00Z');
const line = (link: BodyLink) => statusLine(link, he, NOW);

describe('the status pill says what the body reading is', () => {
  it('without consent: "רק מצב רוח", no dot', () => {
    expect(line({ kind: 'moodOnly' })).toEqual({ text: 'רק מצב רוח', dot: false });
  });
  it('a live reading: the dot and "חי · 62 לדקה"', () => {
    expect(line({ kind: 'live', bpm: 62 })).toEqual({ text: 'חי · 62 לדקה', dot: true });
  });
  it('the strap reconnecting, and access to Health Connect gone', () => {
    expect(line({ kind: 'reconnecting' }).text).toBe('מתחברים שוב לרצועה…');
    expect(line({ kind: 'noAccess' }).text).toBe('Health Connect · אין גישה');
  });
  it('a reading from a source: its name and its age', () => {
    expect(line({ kind: 'source', source: 'Health Connect', sampleAt: NOW - 30_000 }).text).toBe('Health Connect · עכשיו');
    expect(line({ kind: 'source', source: 'Health Connect', sampleAt: NOW - 2 * 60_000 }).text).toBe('Health Connect · לפני 2 דק׳');
    expect(line({ kind: 'source', source: 'Health Connect', sampleAt: NOW - 3 * 3_600_000 }).text).toBe('Health Connect · לפני 3 שעות');
  });
  it('a reading older than a day, or none, reads as no recent reading', () => {
    expect(line({ kind: 'source', source: 'Health Connect', sampleAt: NOW - 30 * 3_600_000 }).text).toBe('אין קריאה עדכנית של הדופק');
    expect(line({ kind: 'source', source: 'Health Connect', sampleAt: null }).text).toBe('אין קריאה עדכנית של הדופק');
  });
});

describe('a returning user is greeted by the time of day, before a tap', () => {
  const at = (h: number) => new Date(2026, 11, 23, h, 0, 0).getTime();
  it.each([[8, 'בוקר טוב.', 'מה ההרגשה הבוקר?'], [14, 'צהריים טובים.', 'מה ההרגשה היום?'], [20, 'ערב טוב.', 'מה ההרגשה הערב?'], [2, 'היי.', 'מה ההרגשה עכשיו?']])('%i:00', (h, title, ask) => {
    expect(boardGreeting(he, at(h))).toEqual({ title, ask });
  });
});
