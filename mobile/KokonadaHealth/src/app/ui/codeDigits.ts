// The e-mail code's input (prototype :831): Arabic-Indic (٠-٩) and Persian (۰-۹) digits are read as the plain ones, anything else
// that is not a digit is dropped, and six at most are kept.
const ARABIC_ZERO = 0x660;
const PERSIAN_ZERO = 0x6f0;
export const CODE_LENGTH = 6;

export function codeDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - ARABIC_ZERO))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - PERSIAN_ZERO))
    .replace(/\D/g, '')
    .slice(0, CODE_LENGTH);
}
