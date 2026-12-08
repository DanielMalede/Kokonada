// The avatar's monogram (B1 P1 spec §2 "Monogram", RA-23), with no Intl.Segmenter: NFC-normalise,
// drop the bidi controls and whitespace, take the first letter or digit with its following combining
// marks, upper-cased if it has case. None: the person glyph shows (null). From profile.displayName only.

const BIDI = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;

export function monogram(displayName: string | null | undefined): string | null {
  if (typeof displayName !== 'string') return null;
  const clean = displayName.normalize('NFC').replace(BIDI, '').replace(/\s+/gu, '');
  const match = /[\p{L}\p{Nd}]\p{M}*/u.exec(clean);
  if (!match) return null;
  return match[0].toUpperCase().normalize('NFC');
}
