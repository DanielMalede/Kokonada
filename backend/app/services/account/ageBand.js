'use strict';

// Age band (seam SM-8; docs/contracts/README.md OPEN-23). Whether a user is 16–17 at a given date, which picks
// the minor learning retention (P-15) over the adult one (P-14).
//
// The seam answers false for everyone: User has no age field yet (adding one is T4, owner (c)), and every
// tester is an adult. Track 6 replaces this body; the teen retention path is built and tested by injecting
// a different isMinorAt, never by this stub.

// eslint-disable-next-line no-unused-vars
async function isMinorAt(userId, date) {
  return false;
}

module.exports = { isMinorAt };
