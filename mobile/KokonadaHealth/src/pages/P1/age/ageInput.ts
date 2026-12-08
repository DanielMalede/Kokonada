// P1's age field input (B1 P1 charter §3 "Age fields"; spec A.2, RA-44): any Unicode decimal digit
// (\p{Nd}) is normalised to its ASCII digit, everything else is dropped, and the result is trimmed by
// construction. Pure; the values live in page memory only and are never logged.

/** Every \p{Nd} digit to ASCII; any other character dropped. */
export function normaliseDigits(input: string): string {
  let out = '';
  for (const ch of input) {
    if (!/\p{Nd}/u.test(ch)) continue;
    const code = ch.codePointAt(0) ?? 0;
    // Unicode lays every decimal-digit block out as 0..9 in order, so the digit is the offset from the
    // block's zero, found by stepping back while the character before is still a digit.
    let zero = code;
    while (zero > 0 && /\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && code - (zero - 1) <= 9) zero -= 1;
    out += String(code - zero);
  }
  return out;
}

/** A month 1–12, or null. */
export function parseMonth(text: string): number | null {
  const digits = normaliseDigits(text);
  if (digits.length === 0 || digits.length > 2) return null;
  const month = Number(digits);
  return month >= 1 && month <= 12 ? month : null;
}

/** A 4-digit year within the bounds, or null. */
export function parseYear(text: string, bounds: { readonly min: number; readonly max: number }): number | null {
  const digits = normaliseDigits(text);
  if (digits.length !== 4) return null;
  const year = Number(digits);
  return year >= bounds.min && year <= bounds.max ? year : null;
}
