'use strict';

// D-01 tz (MB-552, MB-602): the IANA zone name a phone reports for a moment. Only a name this runtime knows is a zone;
// an offset, a place, a coordinate or any other text is not, so nothing finer than the zone is ever kept.

const NAME = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/;
const MAX_LEN = 64;

/** The zone name as given, or null when it is not a known IANA zone. Never throws. */
function zoneOf(value) {
  if (typeof value !== 'string' || value.length > MAX_LEN || !NAME.test(value)) return null;
  try {
    Intl.DateTimeFormat('en', { timeZone: value });
    return value;
  } catch {
    return null;
  }
}

module.exports = { zoneOf };
