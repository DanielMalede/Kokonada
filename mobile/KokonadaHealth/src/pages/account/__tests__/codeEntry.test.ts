// The code screens' logic (sign-up verify, reset, step-up, email change; H-31, H-36, H-40, H-44), with no UI:
// what the typed or pasted text becomes, when the code is complete, what an answer means for the screen, and when
// "send again" may be pressed (P-22: 30 s between sends). The digits match the server's normalizeCode
// (backend/app/services/auth/codes.js): ASCII, Arabic-Indic and Extended Arabic-Indic (Persian) digits.

import { CODE_DIGITS, RESEND_COOLDOWN_S, codeOutcome, normalizeCodeInput, resendWaitSec } from '../codeEntry';

describe('normalizeCodeInput', () => {
  it.each([
    ['123456', '123456'],
    [' 123 456 ', '123456'],
    ['123-456', '123456'],
    ['١٢٣٤٥٦', '123456'],
    ['۱۲۳۴۵۶', '123456'],
    ['12a3', '123'],
    ['1234567890', '123456'],
    ['', ''],
  ])('%j becomes %j', (raw, expected) => {
    expect(normalizeCodeInput(raw)).toBe(expected);
  });

  it('a pasted message keeps only the first code-length digits', () => {
    expect(normalizeCodeInput('Your code: 482 913. It expires in 10 min')).toBe('482913');
  });

  it('the code length is six', () => expect(CODE_DIGITS).toBe(6));
});

describe('codeOutcome', () => {
  it('a 2xx is accepted', () => expect(codeOutcome({ ok: true, data: {} })).toEqual({ kind: 'accepted' }));
  it('CODE_WRONG keeps the tries left', () => {
    expect(codeOutcome({ ok: false, status: 400, code: 'CODE_WRONG', triesLeft: 2, error: 'x' })).toEqual({ kind: 'wrong', triesLeft: 2 });
  });
  it('CODE_WRONG with no count still reads as wrong, tries unknown', () => {
    expect(codeOutcome({ ok: false, status: 400, code: 'CODE_WRONG', error: 'x' })).toEqual({ kind: 'wrong', triesLeft: null });
  });
  it.each([
    ['CODE_LOCKED', 'locked'],
    ['CODE_EXPIRED', 'expired'],
    ['CODE_STALE', 'stale'],
  ] as const)('%s → %s: ask for a new code', (code, kind) => {
    expect(codeOutcome({ ok: false, status: 400, code, error: 'x' })).toEqual({ kind });
  });
  it('a network failure or an unknown answer is retryable and spends nothing', () => {
    expect(codeOutcome({ ok: false, error: 'network error' })).toEqual({ kind: 'retry' });
    expect(codeOutcome({ ok: false, status: 500, error: 'x' })).toEqual({ kind: 'retry' });
    expect(codeOutcome({ ok: false, status: 400, code: 'SOMETHING', error: 'x' })).toEqual({ kind: 'retry' });
  });
});

describe('resendWaitSec', () => {
  it('waits the cooldown from the last send, never below zero', () => {
    expect(RESEND_COOLDOWN_S).toBe(30);
    expect(resendWaitSec(1_000_000, 1_000_000)).toBe(30);
    expect(resendWaitSec(1_000_000, 1_012_400)).toBe(18);
    expect(resendWaitSec(1_000_000, 1_030_000)).toBe(0);
    expect(resendWaitSec(1_000_000, 2_000_000)).toBe(0);
  });
  it('the server\'s own wait (SENDS_LIMITED retryAfterSec) wins when it is longer', () => {
    expect(resendWaitSec(1_000_000, 1_000_000, 600)).toBe(600);
  });
  it('a clock that stepped back never waits longer than the cooldown', () => {
    expect(resendWaitSec(1_000_000, 900_000)).toBe(30);
  });
  it('no send yet: no wait', () => expect(resendWaitSec(null, 1_000_000)).toBe(0));
});
