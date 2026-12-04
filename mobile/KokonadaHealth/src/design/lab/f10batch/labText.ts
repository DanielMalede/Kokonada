// The lab's text helpers for the B2 and B3 scenes: the lab's own pseudo text cut to an exact length, for a held slot's
// budget (UI-455) or a Dialog body of a given size (G8-3: 260, 330 and 340 characters). A length is UTF-16 code units,
// one per letter in Latin and in Hebrew.

/** The lab's pseudo text cut to exactly n characters, ending in a full stop. */
export function atLength(text: string, n: number): string {
  if (!(Number.isInteger(n) && n >= 1)) throw new Error(`a length of ${n} characters is not a whole number from 1`);
  if (text.length < n) throw new Error(`the lab's pseudo text is ${text.length} characters, under the ${n} asked`);
  return `${text.slice(0, n - 1).replace(/\s$/, '-')}.`;
}
