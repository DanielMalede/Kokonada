'use strict';

// BE-871: one account plays on one phone, so the set of another phone ends (S-08 other_phone) when the account moves to a new
// phone (devices.switchPhone) and when a phone signs the others out (H-42). It is an ordinary server end: the moment, the songs
// heard and the learning stay. An end that failed there is made good at the active phone's next set_start or set_playing.

const engine = require('./setEngine');
const live = require('./liveStore');
const idemClaim = require('./idemClaim');
const notifier = require('./notify');
const P = require('./params');
const { captureException } = require('../../config/sentry');

const WAIT_MS = 2000; // how long a sign-in waits for the end; the end itself goes on after it
const NONE = Object.freeze({ ended: false });

/**
 * Ends the account's playing set when a phone other than `did` plays it. `unknown`: also a set whose phone is not known (it
 * began before the live state named one). One of several callers, on whichever server, ends it and tells the phone; the others
 * wait for that. Throws when the end failed: the set then still plays and can be ended again.
 */
async function endOtherPhoneSet({ userId, did, unknown = false }) {
  const uid = String(userId);
  if (!did) return NONE;
  const setId = (await live.get(engine.keyOf.cur(uid)))?.live;
  const s = setId ? await live.get(engine.keyOf.live(uid, setId)) : null;
  if (!s || s.userId !== uid || s.did === did || (s.did === undefined && !unknown)) return NONE;
  const r = await idemClaim.once(`idem:${uid}:set_end_other:${setId}`, P.IDEM_TTL_S, async () => {
    const phones = notifier.collectingNotifier(uid);
    const out = await engine.serverEnd({ userId: uid, setId, reason: 'other_phone', notify: phones.notify });
    await phones.settle(); // before the caller closes the phone's socket
    return out;
  }, { keep: (out) => out.ended });
  return { ended: r.first ? r.out.ended : true };
}

const report = (err) => { captureException(err, { scope: 'set.otherPhone' }); return NONE; };

/** For a sign-in: never throws, and never holds it longer than WAIT_MS. */
async function endBeforeSignIn(args) {
  let timer;
  const cap = new Promise((resolve) => { timer = setTimeout(() => resolve(NONE), WAIT_MS); });
  try { return await Promise.race([endOtherPhoneSet(args).catch(report), cap]); } finally { clearTimeout(timer); }
}

/**
 * For a set event of `did` that was refused SET_ALREADY_PLAYING: true when a set of another phone was in the way and is over
 * now. Only for the account's active phone, so a phone that was replaced never ends the set of the one that replaced it.
 */
async function clearedFor({ userId, did }) {
  try {
    // Lazy: the devices service ends sets through this file.
    if (!did || !(await require('../auth/devices').isActive(userId, did))) return false;
    return (await endOtherPhoneSet({ userId, did })).ended;
  } catch (err) {
    return report(err).ended;
  }
}

module.exports = { endOtherPhoneSet, endBeforeSignIn, clearedFor, WAIT_MS };
