'use strict';

// The oldest app the server still works with (docs/contracts/http.md H-60, parameters.md P-34, P-35). GET /health answers
// the two numbers so a phone can show its "update needed" screen; nothing else on the server ever looks at them. They
// are read at call time (a redeploy with a new value needs no code change) and fail open: a value that is absent or
// malformed leaves its key out, so the phone blocks nobody, and the boot says so once without quoting the value.

// Google Play's own ceiling for a versionCode; a larger number cannot be a build of this app.
const MAX_BUILD = 2100000000;
const BUILD_RE = /^[1-9][0-9]{0,9}$/;
// The name is shown to a person ("1.1.0"): digits and dots only, one to four groups of at most four digits.
const NAME_RE = /^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$/;

const MALFORMED_WARNING = '[config] MIN_APP_BUILD or MIN_APP_VERSION_NAME is not a usable value; the update gate is off for it.';

const text = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * `fields`: the keys /health adds (none, `minBuild`, or both). `malformed`: something was set and could not be used.
 * An empty variable is an unset one (the .env.example lists both empty).
 */
function readMinVersion(env = process.env) {
  const rawBuild = text(env.MIN_APP_BUILD);
  const rawName = text(env.MIN_APP_VERSION_NAME);
  const fields = {};
  let malformed = false;

  if (rawBuild) {
    const build = BUILD_RE.test(rawBuild) ? Number(rawBuild) : NaN;
    if (Number.isSafeInteger(build) && build <= MAX_BUILD) fields.minBuild = build;
    else malformed = true;
  }
  if (rawName) {
    // A name no phone can compare with a build is of no use alone: it is dropped, and said so.
    if (NAME_RE.test(rawName) && fields.minBuild !== undefined) fields.minVersionName = rawName;
    else malformed = true;
  }
  return { fields, malformed };
}

/** Called once, at boot. One fixed line, no value. */
function warnIfMalformed(env = process.env, warn = console.warn) {
  if (readMinVersion(env).malformed) warn(MALFORMED_WARNING);
}

module.exports = Object.freeze({ MAX_BUILD, MALFORMED_WARNING, readMinVersion, warnIfMalformed });
