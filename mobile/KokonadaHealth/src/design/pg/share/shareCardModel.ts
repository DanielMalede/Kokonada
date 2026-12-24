// What the picture of a shared moment holds (dev-spec "שיתוף רגע"): the points the person marked and, only if they asked,
// the word those points gave and the full date. The type is the privacy rule: no moment id, heart data, track or plan fits
// in it, and shareCardModel copies nothing else out of what it is handed. The two texts are held to what they may be: a
// word of the mood grid, and a line shareDateText wrote. Anything else (the person's own words, a health word, a name) is
// left off the picture.
import { MOOD_ANCHORS } from '../color/mood';
import { t, type Lang, type StrKey } from '../../../i18n/v3/t';

/** A point on the plate, -1..1 on both axes: x is pleasant, y is energy. */
export type SharePoint = { readonly x: number; readonly y: number };

export type ShareCard = {
  readonly taps: readonly SharePoint[];
  /** The mood word of the taps (strings mood.*) in the card's language, or null (off, the state of every opening). */
  readonly word: string | null;
  /** shareDateText's line, or null (off, the state of every opening). */
  readonly dateText: string | null;
  readonly lang: Lang;
};

const onPlate = (v: number) => Math.max(-1, Math.min(1, v));
const moodWord = (word: string | null, lang: Lang) =>
  (word !== null && MOOD_ANCHORS.some((a) => t(`mood.${a.id}` as StrKey, lang) === word) ? word : null);
const monthName = (month: number, lang: Lang) => `${lang === 'he' ? 'ב' : ''}${t(`month.${month}` as StrKey, lang)}`;
const DATE_LINE = /^\d{1,2} (\S+) \d{4} · \d{2}:\d{2}$/;
const dateLine = (text: string | null, lang: Lang) => {
  const month = text === null ? undefined : DATE_LINE.exec(text)?.[1];
  return month !== undefined && Array.from({ length: 12 }, (_, i) => monthName(i + 1, lang)).includes(month) ? text : null;
};

/** The card of a moment, or null when it has no point to draw: a moment without points is never shared. */
export function shareCardModel(input: ShareCard): ShareCard | null {
  const taps = input.taps
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    .map((p) => ({ x: onPlate(p.x), y: onPlate(p.y) }));
  if (taps.length === 0) return null;
  return { taps, word: moodWord(input.word, input.lang), dateText: dateLine(input.dateText, input.lang), lang: input.lang };
}

const two = (n: number) => String(n).padStart(2, '0');

/**
 * The moment's day and time on this phone's clock: "10 בדצמבר 2026 · 21:40", "10 December 2026 · 21:40". Always the full
 * date, because the picture is read on another day than the one it was made; null for a time that cannot be read.
 */
export function shareDateText(iso: string, lang: Lang): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getDate()} ${monthName(d.getMonth() + 1, lang)} ${d.getFullYear()} · ${two(d.getHours())}:${two(d.getMinutes())}`;
}
