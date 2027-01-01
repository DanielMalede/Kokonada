'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// D-12 and P-25: the 6-digit email codes. One-time, bound to the email and the purpose, stored only as a keyed
// hash, 10 minutes, 5 tries per code, at most 5 codes and 10 wrong tries an hour per (email, purpose), 30 s
// between sends, a new code retires the previous one, and a reset or a password change cancels every open code.
// The code is locked, never the account. Counted in MongoDB (shared, never in memory). Real: MongoDB in memory.

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const AuthCode = require('../app/models/AuthCode');
const codes = require('../app/services/auth/codes');
const P = require('../app/services/auth/params');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_codes' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => { await AuthCode.deleteMany({}); });

const T0 = new Date('2026-12-17T10:00:00Z');
const at = (sec) => new Date(T0.getTime() + sec * 1000);
const EMAIL = 'Someone@Example.test';
const eh = () => codes.emailHash(EMAIL);
const otherCode = (c) => String((Number(c) + 1) % 1000000).padStart(6, '0');

describe('issue and store', () => {
  it('a code is 6 digits, stored only as a keyed hash in a field not named code', async () => {
    const out = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    expect(out.issued).toBe(true);
    expect(out.code).toMatch(new RegExp(`^\\d{${P.CODE_DIGITS}}$`));
    const raw = await AuthCode.collection.findOne({});
    expect(Object.keys(raw)).not.toContain('code');
    expect(JSON.stringify(raw)).not.toContain(out.code);
    expect(raw.expiresAt.getTime() - raw.createdAt.getTime()).toBe(P.CODE_TTL_S * 1000);
  });

  it('the email hash is the normalised email under a server key: case and spaces do not matter, the raw email is not it', () => {
    expect(codes.emailHash('  SOMEONE@example.TEST ')).toBe(eh());
    expect(eh()).not.toContain('someone');
    expect(codes.emailHash('other@example.test')).not.toBe(eh());
  });

  it('within 30 s of the last send no new code is made and the last one stays valid', async () => {
    const first = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    const again = await codes.issue({ emailHash: eh(), purpose: 'signup', now: at(P.CODE_RESEND_COOLDOWN_S - 1) });
    expect(again).toEqual({ issued: false, reason: 'COOLDOWN', retryAfterSec: 1 });
    expect((await codes.verify({ emailHash: eh(), purpose: 'signup', code: first.code, now: at(40) })).ok).toBe(true);
  });

  it('the sixth send in an hour is SENDS_LIMITED and the last code stays valid', async () => {
    let last;
    for (let i = 0; i < P.CODE_SENDS_PER_HOUR; i += 1) {
      last = await codes.issue({ emailHash: eh(), purpose: 'reset', now: at(i * 60) });
      expect(last.issued).toBe(true);
    }
    const limited = await codes.issue({ emailHash: eh(), purpose: 'reset', now: at(P.CODE_SENDS_PER_HOUR * 60) });
    expect(limited.issued).toBe(false);
    expect(limited.reason).toBe('SENDS_LIMITED');
    expect(limited.retryAfterSec).toBeGreaterThan(0);
    const ok = await codes.verify({ emailHash: eh(), purpose: 'reset', code: last.code, now: at(P.CODE_SENDS_PER_HOUR * 60 + 1) });
    expect(ok.ok).toBe(true);
  });

  it('the purposes count apart', async () => {
    for (let i = 0; i < P.CODE_SENDS_PER_HOUR; i += 1) await codes.issue({ emailHash: eh(), purpose: 'reset', now: at(i * 60) });
    expect((await codes.issue({ emailHash: eh(), purpose: 'signup', now: at(400) })).issued).toBe(true);
  });
});

describe('verify', () => {
  it('the right code verifies once; the same code again is stale', async () => {
    const { code } = await codes.issue({ emailHash: eh(), purpose: 'signup', userId: null, now: T0 });
    expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code, now: at(5) })).toEqual(expect.objectContaining({ ok: true }));
    expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code, now: at(6) })).toEqual({ ok: false, code: 'CODE_STALE' });
  });

  it('a code for another purpose or another email does not verify', async () => {
    const { code } = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    expect((await codes.verify({ emailHash: eh(), purpose: 'reset', code, now: at(5) })).ok).toBe(false);
    expect((await codes.verify({ emailHash: codes.emailHash('x@example.test'), purpose: 'signup', code, now: at(5) })).ok).toBe(false);
  });

  it('a wrong code counts down the tries, and the fifth wrong try locks the code, even against the right one', async () => {
    const { code } = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    const wrong = otherCode(code);
    for (let left = P.CODE_TRIES - 1; left >= 1; left -= 1) {
      expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code: wrong, now: at(5) })).toEqual({ ok: false, code: 'CODE_WRONG', triesLeft: left });
    }
    expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code: wrong, now: at(5) })).toEqual({ ok: false, code: 'CODE_LOCKED' });
    expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code, now: at(6) })).toEqual({ ok: false, code: 'CODE_LOCKED' });
  });

  it('a code past 10 minutes is expired', async () => {
    const { code } = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code, now: at(P.CODE_TTL_S) })).toEqual({ ok: false, code: 'CODE_EXPIRED' });
  });

  it('a newer code retires the previous one: the old code is stale and costs no try', async () => {
    const first = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    const second = await codes.issue({ emailHash: eh(), purpose: 'signup', now: at(60) });
    expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code: first.code, now: at(61) })).toEqual({ ok: false, code: 'CODE_STALE' });
    expect((await AuthCode.findOne({}).sort({ createdAt: -1 }).lean()).attempts).toBe(0);
    expect((await codes.verify({ emailHash: eh(), purpose: 'signup', code: second.code, now: at(62) })).ok).toBe(true);
  });

  it('ten wrong tries in an hour lock the (email, purpose), a fresh code included, and lock nothing else', async () => {
    const wrongN = async (c, n, sec) => {
      for (let i = 0; i < n; i += 1) {
        expect((await codes.verify({ emailHash: eh(), purpose: 'reset', code: otherCode(c.code), now: at(sec) })).code).toBe('CODE_WRONG');
      }
    };
    await wrongN(await codes.issue({ emailHash: eh(), purpose: 'reset', now: T0 }), P.CODE_TRIES - 1, 1);
    await wrongN(await codes.issue({ emailHash: eh(), purpose: 'reset', now: at(60) }), P.CODE_TRIES - 1, 61);
    const c = await codes.issue({ emailHash: eh(), purpose: 'reset', now: at(120) });
    const left = P.CODE_WRONG_PER_HOUR - 2 * (P.CODE_TRIES - 1); // 2 wrong tries left in the hour
    await wrongN(c, left - 1, 121);
    // The hour's tenth wrong try: this code has had only 2, but the (email, purpose) is locked.
    expect(await codes.verify({ emailHash: eh(), purpose: 'reset', code: otherCode(c.code), now: at(121) })).toEqual({ ok: false, code: 'CODE_LOCKED' });
    expect(await codes.verify({ emailHash: eh(), purpose: 'reset', code: c.code, now: at(122) })).toEqual({ ok: false, code: 'CODE_LOCKED' });
    const s = await codes.issue({ emailHash: eh(), purpose: 'signup', now: at(123) });
    expect((await codes.verify({ emailHash: eh(), purpose: 'signup', code: s.code, now: at(124) })).ok).toBe(true);
  });

  // SEC-382-7: the hourly cap alone let 10 guesses through every hour, 240 a day. Signup, reset and email_change
  // also have a daily cap, like step-up: past it, the (email, purpose) is locked for the rest of the rolling day.
  it.each(['signup', 'reset', 'email_change'])('SEC-382-7 · %s: wrong guesses spread over separate hours hit the daily cap, then CODE_LOCKED all day', async (purpose) => {
    const HOUR = 3600;
    expect(P.CODE_WRONG_PER_DAY).toBe(10);
    for (let h = 0; h < P.CODE_WRONG_PER_DAY - 1; h += 1) {
      const c = await codes.issue({ emailHash: eh(), purpose, now: at(h * HOUR) });
      expect(c.issued).toBe(true);
      expect((await codes.verify({ emailHash: eh(), purpose, code: otherCode(c.code), now: at(h * HOUR + 1) })).code).toBe('CODE_WRONG');
    }
    // The tenth wrong guess of the day, in its own hour (one wrong try that hour): the daily cap locks.
    const tenth = await codes.issue({ emailHash: eh(), purpose, now: at(9 * HOUR) });
    expect(await codes.verify({ emailHash: eh(), purpose, code: otherCode(tenth.code), now: at(9 * HOUR + 1) })).toEqual({ ok: false, code: 'CODE_LOCKED' });
    // The eleventh guess, hours later and with a fresh code, the right one: still locked.
    const fresh = await codes.issue({ emailHash: eh(), purpose, now: at(15 * HOUR) });
    expect(await codes.verify({ emailHash: eh(), purpose, code: fresh.code, now: at(15 * HOUR + 1) })).toEqual({ ok: false, code: 'CODE_LOCKED' });
    // A day after the first guesses have aged out, a fresh code verifies again.
    const nextDay = await codes.issue({ emailHash: eh(), purpose, now: at(34 * HOUR) });
    expect((await codes.verify({ emailHash: eh(), purpose, code: nextDay.code, now: at(34 * HOUR + 1) })).ok).toBe(true);
  });

  it('cancelAll cancels every open code of the email: a cancelled code is stale', async () => {
    const { code } = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    await codes.cancelAll({ emailHash: eh(), now: at(1) });
    expect(await codes.verify({ emailHash: eh(), purpose: 'signup', code, now: at(2) })).toEqual({ ok: false, code: 'CODE_STALE' });
  });

  it('no code ever sent answers expired, never an existence hint', async () => {
    expect(await codes.verify({ emailHash: eh(), purpose: 'reset', code: '123456', now: T0 })).toEqual({ ok: false, code: 'CODE_EXPIRED' });
  });

  it('Arabic-Indic digits are read as digits; anything that is not six digits is wrong without a lookup', async () => {
    const { code } = await codes.issue({ emailHash: eh(), purpose: 'signup', now: T0 });
    const arabic = code.replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));
    expect((await codes.verify({ emailHash: eh(), purpose: 'signup', code: arabic, now: at(1) })).ok).toBe(true);
    expect(codes.normalizeCode('12a456')).toBeNull();
    expect(codes.normalizeCode({ $gt: '' })).toBeNull();
  });
});

describe('step-up codes (spec r12)', () => {
  it('a step-up code is bound to its action', async () => {
    const { code } = await codes.issue({ emailHash: eh(), purpose: 'step_up', action: 'export', now: T0 });
    expect((await codes.verify({ emailHash: eh(), purpose: 'step_up', action: 'delete', code, now: at(1) })).ok).toBe(false);
    expect((await codes.verify({ emailHash: eh(), purpose: 'step_up', action: 'export', code, now: at(2) })).ok).toBe(true);
  });

  it('at most 10 step-up codes a day per account', async () => {
    for (let i = 0; i < P.STEPUP_SENDS_PER_DAY; i += 1) {
      expect((await codes.issue({ emailHash: eh(), purpose: 'step_up', action: 'export', now: at(i * 3700) })).issued).toBe(true);
    }
    expect((await codes.issue({ emailHash: eh(), purpose: 'step_up', action: 'export', now: at(P.STEPUP_SENDS_PER_DAY * 3700) })).reason).toBe('SENDS_LIMITED');
  });
});
