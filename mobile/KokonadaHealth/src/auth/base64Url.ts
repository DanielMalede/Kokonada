// base64url → text, without Buffer or atob (neither is promised on Hermes).
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function base64UrlText(part: string): string | null {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const ch of part.replace(/[=]+$/, '')) {
    const i = ALPHABET.indexOf(ch === '+' ? '-' : ch === '/' ? '_' : ch);
    if (i < 0) return null;
    value = (value % 256) * 64 + i; // only the low bits still unread matter
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode(Math.floor(value / 2 ** bits) % 256);
    }
  }
  return out; // the claims read here (exp) are ASCII
}
