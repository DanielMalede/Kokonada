'use strict';

// Owner ruling 2026-12-22: a log line on the withdrawal, erasure and deletion paths names the user by a keyed
// pseudonym, never the raw id. `u-` plus the first 22 base64url characters (132 bits) of an HMAC-SHA256 under a
// subkey HKDF derives from ENCRYPTION_KEY for this one purpose (utils/encryption.keyedPseudonym; no new env var,
// the key itself is never printed). The same user always reads the same on every line that uses it, so an
// operator can follow one account across the withdrawal, its sweep and its socket purge; only the server, holding
// the key, can link it back. 22 characters cannot hold a 24-hex run. Without a usable key the line still prints,
// naming nobody (`u-unavailable`): an accountability record must not be lost to a key fault. No id at all reads `u-none`.

const { keyedPseudonym } = require('../../utils/encryption');

const USER_LOG_ID_INFO = 'kokonada:log-id:user:v1';

function userLogId(userId) {
  // A missing id names nobody (SEC-380 S3): never a hash of the words "null" or "undefined".
  if (userId == null || !String(userId).trim()) return 'u-none';
  try {
    return `u-${keyedPseudonym(USER_LOG_ID_INFO, String(userId)).slice(0, 22)}`;
  } catch {
    return 'u-unavailable';
  }
}

// An error's class name, or 'Error': never its message (a driver or adapter message can quote an id or a value).
const closedErrorType = (e) => (typeof e?.name === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(e.name) ? e.name : 'Error');

module.exports = { userLogId, closedErrorType };
