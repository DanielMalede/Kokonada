'use strict';

// The 6-digit email codes (D-12, P-25; dev-spec "חשבון עם מייל וסיסמה", round 12). One-time, bound to the email
// and the purpose (and, for step-up, to the action), stored only as a keyed hash, valid CODE_TTL_S. A new code
// retires the previous one; a reset or a password change cancels every open code. The code is locked, never the
// account. Every limit is counted from the AuthCode rows in MongoDB, shared by every instance.
//
// Nothing here logs; a code leaves this module only in issue()'s return value, for the mail.

const crypto = require('crypto');
const mongoose = require('mongoose');
const AuthCode = require('../../models/AuthCode');
const { keyedPseudonym } = require('../../utils/encryption');
const P = require('./params');

const HOUR_MS = P.HOUR * 1000;
const DAY_MS = P.DAY * 1000;
const PURPOSES = Object.freeze(['signup', 'reset', 'email_change', 'step_up']);

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254) return null;
  if (/[\0-\x1f\x7f\s]/.test(email)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

// D-12: HMAC-SHA256 of the normalised email under a server key (a purpose subkey of ENCRYPTION_KEY).
function emailHash(raw) {
  const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return keyedPseudonym('kokonada:auth:email:v1', email);
}

// Six ASCII digits, after mapping Arabic-Indic (U+0660…) and Extended Arabic-Indic (U+06F0…) digits; else null.
function normalizeCode(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  return new RegExp(`^\\d{${P.CODE_DIGITS}}$`).test(s) ? s : null;
}

function hashFor(rowId, code) {
  return keyedPseudonym('kokonada:auth:code:v1', `${String(rowId)}:${code}`);
}

function matches(row, code) {
  const a = Buffer.from(hashFor(row._id, code));
  const b = Buffer.from(String(row.codeHash));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function randomCode() {
  return String(crypto.randomInt(0, 10 ** P.CODE_DIGITS)).padStart(P.CODE_DIGITS, '0');
}

const windowMs = (purpose) => (purpose === 'step_up' ? DAY_MS : HOUR_MS);
// Wrong guesses per (email, purpose): step-up counts a rolling day; the others count both a rolling hour and,
// SEC-382-7, a rolling day. → true when the next guess must be refused.
function overWrongLimits(rows, now, extra = 0) {
  const sum = (list) => list.reduce((n, r) => n + (r.attempts || 0), 0) + extra;
  const day = rows.filter((r) => now.getTime() - new Date(r.createdAt).getTime() < DAY_MS);
  if (rows.length && rows[0].purpose === 'step_up') return sum(day) >= P.STEPUP_WRONG_PER_DAY;
  const hour = day.filter((r) => now.getTime() - new Date(r.createdAt).getTime() < HOUR_MS);
  return sum(hour) >= P.CODE_WRONG_PER_HOUR || sum(day) >= P.CODE_WRONG_PER_DAY;
}

function assertPurpose(purpose) {
  if (!PURPOSES.includes(purpose)) throw new TypeError('unknown code purpose');
}

async function recent(emailHashValue, purpose, now, spanMs = windowMs(purpose)) {
  return AuthCode.find({
    emailHash: emailHashValue, purpose, createdAt: { $gt: new Date(now.getTime() - spanMs) },
  }).sort({ createdAt: -1 }).lean();
}

const secondsUntil = (when, now) => Math.max(1, Math.ceil((when.getTime() - now.getTime()) / 1000));

// RA-8: a send takes its place in the (emailHash, purpose) chain with ONE insert that the unique index on
// (emailHash, purpose, gen) lets only one parallel caller win. The limits are read first and judged against the
// chain as it stood: a caller whose read was stale, or who lost the place, reads again and is judged on what the winner
// wrote, so N parallel sends make one code and the cooldown and the caps hold. After MAX_PLACE_TRIES lost places the
// answer is the cooldown.
const MAX_PLACE_TRIES = 6;
const isDuplicateKey = (e) => Boolean(e) && (e.code === 11000 || e.code === 11001);

// → { issued: true, code } or { issued: false, reason: 'COOLDOWN' | 'SENDS_LIMITED', retryAfterSec }.
// The previous open code stays valid whenever no new code is made.
async function issue({ emailHash: eh, purpose, action = null, userId = null, now = new Date() }) {
  assertPurpose(purpose);
  await AuthCode.init(); // the chain's unique index is built before the first send takes a place
  for (let attempt = 0; attempt < MAX_PLACE_TRIES; attempt += 1) {
    // The top of the chain FIRST, then the window: a place after `top` is only won while nothing took it, so every
    // row up to `top` was committed before the window was read, and the limits are judged on all of them.
    const top = await AuthCode.findOne({ emailHash: eh, purpose, gen: { $type: 'number' } }).sort({ gen: -1 }).select('gen').lean();
    const rows = await recent(eh, purpose, now);
    const refusal = refusalFor(rows, purpose, now);
    if (refusal) return refusal;
    const code = randomCode();
    const _id = new mongoose.Types.ObjectId();
    try {
      await AuthCode.create({
        _id, emailHash: eh, purpose, action: purpose === 'step_up' ? action : null, userId,
        codeHash: hashFor(_id, code), attempts: 0, createdAt: now,
        expiresAt: new Date(now.getTime() + P.CODE_TTL_S * 1000), gen: (top?.gen || 0) + 1,
      });
      return { issued: true, code };
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
    }
  }
  return { issued: false, reason: 'COOLDOWN', retryAfterSec: P.CODE_RESEND_COOLDOWN_S };
}

// The cooldown and the caps (P-25) against the rows of the window → a refusal, or null.
function refusalFor(rows, purpose, now) {
  const latest = rows[0];
  if (latest && !latest.consumedAt && !latest.cancelledAt) {
    const since = now.getTime() - new Date(latest.createdAt).getTime();
    if (since < P.CODE_RESEND_COOLDOWN_S * 1000) {
      return { issued: false, reason: 'COOLDOWN', retryAfterSec: secondsUntil(new Date(new Date(latest.createdAt).getTime() + P.CODE_RESEND_COOLDOWN_S * 1000), now) };
    }
  }
  const inHour = rows.filter((r) => now.getTime() - new Date(r.createdAt).getTime() < HOUR_MS);
  const perHour = purpose === 'step_up' ? P.STEPUP_SENDS_PER_HOUR : P.CODE_SENDS_PER_HOUR;
  if (inHour.length >= perHour) {
    const oldest = inHour[inHour.length - 1];
    return { issued: false, reason: 'SENDS_LIMITED', retryAfterSec: secondsUntil(new Date(new Date(oldest.createdAt).getTime() + HOUR_MS), now) };
  }
  if (purpose === 'step_up' && rows.length >= P.STEPUP_SENDS_PER_DAY) {
    const oldest = rows[rows.length - 1];
    return { issued: false, reason: 'SENDS_LIMITED', retryAfterSec: secondsUntil(new Date(new Date(oldest.createdAt).getTime() + DAY_MS), now) };
  }
  return null;
}

const fail = (code, extra = {}) => ({ ok: false, code, ...extra });

// → { ok: true, userId, purpose } or { ok: false, code: 'CODE_WRONG' (+ triesLeft) | 'CODE_LOCKED' |
// 'CODE_EXPIRED' | 'CODE_STALE' }. Only the latest code of the (email, purpose) can verify.
// `accept` (SEC-382-2): a second factor the caller checked (H-31's password). When false, a matching code is
// answered and counted exactly as a wrong one.
async function verify({ emailHash: eh, purpose, action = null, code: raw, accept = true, now = new Date() }) {
  assertPurpose(purpose);
  const code = normalizeCode(raw);
  const rows = await recent(eh, purpose, now, DAY_MS);
  const latest = rows[0];
  if (!latest) return fail('CODE_EXPIRED');
  if (overWrongLimits(rows, now)) return fail('CODE_LOCKED');
  if (latest.cancelledAt || latest.consumedAt) return fail('CODE_STALE');
  if (new Date(latest.expiresAt).getTime() <= now.getTime()) return fail('CODE_EXPIRED');
  if ((latest.attempts || 0) >= P.CODE_TRIES) return fail('CODE_LOCKED');

  const actionHolds = purpose !== 'step_up' || latest.action === action;
  if (code && actionHolds && accept === true && matches(latest, code)) {
    const claimed = await AuthCode.findOneAndUpdate(
      { _id: latest._id, consumedAt: null, cancelledAt: null, attempts: { $lt: P.CODE_TRIES } },
      { $set: { consumedAt: now } },
      { new: true },
    ).lean();
    if (!claimed) return fail('CODE_STALE');
    return { ok: true, userId: claimed.userId ? String(claimed.userId) : null, purpose };
  }
  // A code an earlier send made: retired by the newer one, and no try is counted for it.
  if (code && rows.slice(1).some((r) => matches(r, code))) return fail('CODE_STALE');

  const counted = await AuthCode.findOneAndUpdate(
    { _id: latest._id, consumedAt: null, cancelledAt: null, attempts: { $lt: P.CODE_TRIES } },
    { $inc: { attempts: 1 } },
    { new: true },
  ).lean();
  if (!counted) return fail('CODE_LOCKED');
  if (overWrongLimits(rows, now, 1) || counted.attempts >= P.CODE_TRIES) return fail('CODE_LOCKED');
  return fail('CODE_WRONG', { triesLeft: P.CODE_TRIES - counted.attempts });
}

// Cancels every open code of an email (and of an account, when userId is given): a reset or a password change.
async function cancelAll({ emailHash: eh = null, userId = null, now = new Date() }) {
  const or = [];
  if (eh) or.push({ emailHash: eh });
  if (userId) or.push({ userId });
  if (or.length === 0) return;
  await AuthCode.updateMany({ $or: or, consumedAt: null, cancelledAt: null }, { $set: { cancelledAt: now } });
}

module.exports = { PURPOSES, normalizeEmail, emailHash, normalizeCode, issue, verify, cancelAll };
