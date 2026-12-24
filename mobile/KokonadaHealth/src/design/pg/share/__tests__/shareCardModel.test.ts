// What the picture of a shared moment may hold (dev-spec "שיתוף רגע"; plan-variety-share, the card): the points, and the
// word and the date when the person asks for them. Nothing else can come in, and the date is always the full one.
import fs from 'node:fs';
import path from 'node:path';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { MOOD_ANCHORS } from '../../../../state/v3/pebbleFace';
import { shareCardModel, shareDateText } from '../shareCardModel';

const TAPS = [{ x: 0.5, y: -0.6 }, { x: 0.2, y: -0.7 }];
/** A local time, so the test reads the same in every time zone. */
const at = (h: number, m: number) => new Date(2026, 11, 10, h, m).toISOString();

describe('the date on the card', () => {
  it('is the full date and time, never today or yesterday, in both languages', () => {
    expect(shareDateText(at(21, 40), 'he')).toBe('10 בדצמבר 2026 · 21:40');
    expect(shareDateText(at(21, 40), 'en')).toBe('10 December 2026 · 21:40');
    const now = new Date();
    const dayBefore = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0);
    for (const d of [now, dayBefore]) {
      for (const lang of ['he', 'en'] as const) {
        const text = shareDateText(d.toISOString(), lang)!;
        expect(text).toContain(String(d.getFullYear()));
        expect(text).not.toMatch(/היום|אתמול|today|yesterday/i);
      }
    }
  });

  it('shows a 24-hour time with two digits', () => {
    expect(shareDateText(at(9, 5), 'en')).toBe('10 December 2026 · 09:05');
    expect(shareDateText(at(0, 0), 'he')).toBe('10 בדצמבר 2026 · 00:00');
  });

  it('is no date for a time that cannot be read', () => {
    expect(shareDateText('not a time', 'he')).toBeNull();
    expect(shareDateText('', 'en')).toBeNull();
  });
});

describe('the card', () => {
  it('has only taps, word, dateText and lang, whatever else the caller holds', () => {
    const moment = {
      taps: [{ ...TAPS[0], at: '2026-12-10T19:40:00Z', bpm: 91 }], word: 'רוגע', dateText: '10 בדצמבר 2026 · 21:40', lang: 'he' as const,
      momentId: 'm1', heartRate: 91, tracks: ['a'], plan: { line: 'flat' },
    };
    expect(shareCardModel(moment)).toEqual({
      taps: [{ x: 0.5, y: -0.6 }], word: 'רוגע', dateText: '10 בדצמבר 2026 · 21:40', lang: 'he',
    });
  });

  it('no taps gives no card', () => {
    expect(shareCardModel({ taps: [], word: 'רוגע', dateText: null, lang: 'he' })).toBeNull();
    expect(shareCardModel({ taps: [{ x: NaN, y: 0 }], word: null, dateText: null, lang: 'he' })).toBeNull();
  });

  it('keeps the word and the date off unless they are given', () => {
    expect(shareCardModel({ taps: TAPS, word: null, dateText: null, lang: 'en' })).toEqual({ taps: TAPS, word: null, dateText: null, lang: 'en' });
    expect(shareCardModel({ taps: TAPS, word: '  ', dateText: '', lang: 'en' })).toMatchObject({ word: null, dateText: null });
  });

  it('takes a mood word and the date line alone: no own words, no health word, no name can be put on the picture', () => {
    const card = (word: string | null, dateText: string | null, lang: 'he' | 'en') => shareCardModel({ taps: TAPS, word, dateText, lang });
    for (const a of MOOD_ANCHORS) {
      for (const lang of ['he', 'en'] as const) expect(card(t(`mood.${a[2]}` as StrKey, lang), null, lang)?.word).toBe(t(`mood.${a[2]}` as StrKey, lang));
    }
    for (const word of ['הליכה ארוכה באמצע יום עמוס.', 'דופק גבוה', 'Dana', 'Calm']) expect(card(word, null, 'he')?.word).toBeNull();
    for (const text of ['היום · 21:40', 'Dana, 10 December 2026 · 21:40', '91', '10 December 2026 · 21:40 · 91']) expect(card(null, text, 'en')?.dateText).toBeNull();
  });

  it('a point never leaves the pebble plate', () => {
    expect(shareCardModel({ taps: [{ x: 4, y: -3 }], word: null, dateText: null, lang: 'he' })!.taps).toEqual([{ x: 1, y: -1 }]);
  });

  it('nothing in this folder logs', () => {
    const dir = path.resolve(__dirname, '..');
    const files = fs.readdirSync(dir).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(fs.readFileSync(path.join(dir, f), 'utf8')).not.toMatch(/console\.|Sentry|reportError/);
  });
});
