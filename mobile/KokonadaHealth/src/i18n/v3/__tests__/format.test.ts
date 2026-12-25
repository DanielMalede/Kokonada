// W-10: a value that is Latin letters or digits inside a Hebrew sentence is isolated, so its punctuation and its order stay its own;
// a date in a sentence has no seconds and no comma.
import { dayText, isolated, todayText, whenText } from '../format';

const LRI = '\u2066';
const PDI = '\u2069';

describe('isolated', () => {
  it('wraps a name, a model, an address or a city in a left-to-right isolate; nothing stays nothing', () => {
    expect(isolated('Polar H10 (2)')).toBe(`${LRI}Polar H10 (2)${PDI}`);
    expect(isolated('Pixel 8 Pro.')).toBe(`${LRI}Pixel 8 Pro.${PDI}`);
    expect(isolated('  me@example.com ')).toBe(`${LRI}me@example.com${PDI}`);
    expect(isolated('')).toBe('');
    expect(isolated('   ')).toBe('');
    expect(isolated(null)).toBe('');
    expect(isolated(undefined)).toBe('');
  });
});

describe('dates in a sentence', () => {
  const iso = '2026-12-25T21:10:05.000Z';
  it('a day and a time, no seconds, no comma, isolated, in both languages', () => {
    for (const lang of ['he', 'en'] as const) {
      const s = whenText(iso, lang);
      expect(s).toMatch(/^\u2066\d{1,2}[./]\d{1,2}[./]\d{4} \d{2}:\d{2}\u2069$/);
      expect(s).not.toContain(',');
    }
  });
  it('Hebrew writes the dots of its dates, English the slashes', () => {
    expect(whenText(iso, 'he')).toContain('.');
    expect(whenText(iso, 'en')).toContain('/');
  });
  it('a day alone has no time', () => {
    for (const lang of ['he', 'en'] as const) expect(dayText(iso, lang)).toMatch(/^\u2066\d{1,2}[./]\d{1,2}[./]\d{4}\u2069$/);
  });
  it('a date that cannot be read is nothing, never "Invalid Date"', () => {
    expect(whenText('not a date', 'he')).toBe('');
    expect(dayText('', 'en')).toBe('');
  });
});

describe('W-13: the lock preview shows today, not a fixed day', () => {
  it('the weekday, the day of the month and the month, for the day it is asked about, in both languages', () => {
    const noon = new Date(2026, 11, 24, 12, 0, 0); // 24 December 2026, the phone's own clock
    expect(todayText('he', noon)).toMatch(/^יום [א-ת]+,? 24 ב?דצמבר$/);
    expect(todayText('en', noon)).toMatch(/^Thursday,? 24 December$/);
    expect(todayText('he', new Date(2027, 0, 5, 12))).toContain('5');
  });
});
