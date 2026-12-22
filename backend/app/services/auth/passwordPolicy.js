'use strict';

// H-30 password rule (dev-spec "חשבון עם מייל וסיסמה"): 10 to 128 characters, not on the local list of common
// passwords, and not containing the part of the email before the @. A check against HIBP would be a new external
// recipient (T3), so it is not here.

const { PASSWORD_MIN, PASSWORD_MAX } = require('./params');

// Common passwords of at least PASSWORD_MIN characters (shorter ones fail the length rule anyway), lower case.
const COMMON = new Set([
  '1234567890', '0123456789', '0987654321', '12345678910', '123456789a', 'a123456789', '1234567890a',
  'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./', '1q2w3e4r5t', '1qaz2wsx3edc', 'qazwsxedcrfv', 'q1w2e3r4t5',
  'password12', 'password123', 'password1234', 'password!!', 'passw0rd12', 'p@ssw0rd12', 'p@ssword123',
  'qwerty1234', 'qwerty12345', 'qwerty123456', 'iloveyou12', 'iloveyou123', 'abcdefghij', 'abcd123456',
  'abc1234567', 'welcome123', 'welcome1234', 'letmein123', 'football12', 'football123', 'baseball12',
  'sunshine12', 'princess12', 'dragon1234', 'monkey1234', 'master1234', 'superman12', 'trustno1!!',
  'changeme12', 'changeme123', 'administrator', 'admin12345', 'admin123456', 'internet12', 'computer12',
  'starwars12', 'whatever12', 'freedom123', 'michael123', 'jennifer12', 'shalom1234', 'shalom12345',
  'israel1234', 'israel12345', 'kokonada12', 'kokonada123', 'kokonada1234', 'aaaaaaaaaa', '1111111111',
  '0000000000', '1212121212', '1122334455', '9876543210', '1234512345', '5555555555', '7777777777',
]);

function isCommon(lower) {
  if (COMMON.has(lower)) return true;
  if (/^(.)\1+$/.test(lower)) return true; // one character repeated
  const digits = '01234567890123456789';
  if (/^\d+$/.test(lower) && (digits.includes(lower) || '98765432109876543210'.includes(lower))) return true;
  return false;
}

// → null when acceptable, else 'WEAK_PASSWORD'.
function checkPassword(password, email) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return 'WEAK_PASSWORD';
  const lower = password.toLowerCase();
  if (isCommon(lower)) return 'WEAK_PASSWORD';
  const local = typeof email === 'string' ? email.split('@')[0].trim().toLowerCase() : '';
  if (local.length >= 3 && lower.includes(local)) return 'WEAK_PASSWORD';
  return null;
}

module.exports = { checkPassword };
