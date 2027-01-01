// The logic of every code screen (H-31, H-36, H-40, H-44), with no UI. Digits match the server's normalizeCode
// (backend/app/services/auth/codes.js); the cooldown is P-22.

import type { ApiResult } from '../../net/apiClient';

export const CODE_DIGITS = 6;
export const RESEND_COOLDOWN_S = 30;

// ASCII, Arabic-Indic (U+0660…0669) and Extended Arabic-Indic (U+06F0…06F9) digits; everything else is dropped,
// and a pasted message keeps its first CODE_DIGITS digits.
export function normalizeCodeInput(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const c = ch.charCodeAt(0);
    if (c >= 0x30 && c <= 0x39) out += ch;
    else if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660);
    else if (c >= 0x06f0 && c <= 0x06f9) out += String(c - 0x06f0);
    if (out.length === CODE_DIGITS) break;
  }
  return out;
}

export type CodeOutcome =
  | { kind: 'accepted' }
  | { kind: 'wrong'; triesLeft: number | null }
  | { kind: 'locked' | 'expired' | 'stale' }
  | { kind: 'retry' };

export function codeOutcome(result: ApiResult<unknown>): CodeOutcome {
  if (result.ok) return { kind: 'accepted' };
  switch (result.code) {
    case 'CODE_WRONG': return { kind: 'wrong', triesLeft: typeof result.triesLeft === 'number' ? result.triesLeft : null };
    case 'CODE_LOCKED': return { kind: 'locked' };
    case 'CODE_EXPIRED': return { kind: 'expired' };
    case 'CODE_STALE': return { kind: 'stale' };
    default: return { kind: 'retry' };
  }
}

// Seconds until "send again" may be pressed. A clock that stepped back never stretches the cooldown; the server's
// own wait wins when it is longer.
export function resendWaitSec(lastSentAt: number | null, now: number, serverWaitSec = 0): number {
  const local = lastSentAt === null ? 0 : Math.min(RESEND_COOLDOWN_S, Math.max(0, Math.ceil((lastSentAt + RESEND_COOLDOWN_S * 1000 - now) / 1000)));
  return Math.max(local, serverWaitSec > 0 ? serverWaitSec : 0);
}
