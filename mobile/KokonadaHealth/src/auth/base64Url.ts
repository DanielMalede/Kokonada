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
  return out; // the claims read here (exp, sub) are ASCII
}

/** A JWT's claims, unchecked: its issuer and the server check it, this only reads. Null for anything else. */
export function jwtClaims(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  const text = parts.length === 3 ? base64UrlText(parts[1]) : null;
  if (text === null) return null;
  try {
    const claims: unknown = JSON.parse(text);
    return claims !== null && typeof claims === 'object' ? claims as Record<string, unknown> : null;
  } catch {
    return null;
  }
}
