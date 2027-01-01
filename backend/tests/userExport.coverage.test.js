'use strict';

// BE-891: the export is not allowed to forget a field of the account. Every path of the `User` schema is in `_publicProfile` (the
// account block of the export), or named as carried by another part of the export, or on the explicit list of exclusions below with
// the reason for each line. A path added to the model and put on neither goes red here, so "which fields of a person do we hand
// back" is decided when the field is added, not found later by a review (BE-890 found spotifyLinkedAt, BE-891 four more).
//
// BE-895: the six paths left undecided were ruled: five are exported, spotifySessionPlaylistId is excluded with its reason. The list of
// undecided paths is empty and stays so: no exclusion may say it is undecided.
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

const mongoose = require('mongoose');
const User = require('../app/models/User');
const { _publicProfile } = require('../app/services/privacy/userDataExport');

// A path is carried here by another named part of the export.
const ELSEWHERE = {
  _id: 'the answer\'s `subjectId`',
};

const EXCLUDED = {
  spotifyToken: 'credential: an OAuth token blob, never portable data (the header of _publicProfile)',
  youtubeMusicToken: 'credential: an OAuth token blob',
  wearableToken: 'credential: an OAuth token blob',
  garminUserIdHmac: 'an internal keyed blind index of garminUserId, which is exported itself',
  'watchToken.hash': 'credential: the sha256 of the watch device token',
  pushTokens: 'device secrets; the server stores none since R-31 (auth.noPushTokens.test.js)',
  authEpoch: 'internal session state: the "sign out elsewhere" counter, like the token hashes (coordinator ruling, BE-891)',
  wearableConnectionVersion: 'an internal counter that fences in-flight health writes; the provider it counts is exported (wearableProvider)',
  spotifyErasurePendingAt: 'operational erasure bookkeeping: a purge still owed, finished by the daily job',
  spotifyRevocationSuspectedAt: 'operational: a revocation suspected, re-checked by the daily job',
  healthErasurePendingAt: 'operational erasure bookkeeping: a health-data purge still owed',
  deletedAt: 'the soft-delete marker: an account with it set is being erased, not exported',
  updatedAt: 'timestamp bookkeeping of the document; the account\'s own dates (createdAt and the fields above) are exported',
  __v: 'the document version key',
  spotifySessionPlaylistId: 'an internal pointer to the hidden "Kokonada Session" playlist in their Spotify; the app already says where it is, and the id alone tells the person nothing (coordinator ruling, BE-895)',
};

// The dotted keys an object answers with, so `entitlements: { tier }` is `entitlements.tier`.
const keysOf = (o, prefix = '') => Object.entries(o).flatMap(([k, v]) => (
  v && typeof v === 'object' && !Array.isArray(v) ? keysOf(v, `${prefix}${k}.`) : [`${prefix}${k}`]
));

describe('the account block of the export covers the User model', () => {
  const full = new User({ ssoProvider: 'google', ssoId: 'g-1', email: 'a@example.test', _id: new mongoose.Types.ObjectId(), createdAt: new Date('2026-12-20T18:30:00.000Z') }); // an unsaved document has no createdAt; the account's has
  const exported = new Set(keysOf(JSON.parse(JSON.stringify(_publicProfile(full))))); // as the phone receives it: nested objects plain, a date a string
  // A top-level path of a nested object (`entitlements`, `watchToken`) is covered by its own dotted paths.
  const schemaPaths = Object.keys(User.schema.paths);

  it('every path of the User schema is exported, carried elsewhere, or excluded with a reason', () => {
    const accounted = new Set([...exported, ...Object.keys(ELSEWHERE), ...Object.keys(EXCLUDED)]);
    expect(schemaPaths.filter((p) => !accounted.has(p))).toEqual([]);
  });

  it('a path is never both exported and excluded, and every exclusion names a path that still exists, with a reason', () => {
    for (const p of Object.keys(EXCLUDED)) {
      expect(exported.has(p)).toBe(false);
      expect(schemaPaths).toContain(p);
      expect(EXCLUDED[p].length).toBeGreaterThan(10);
    }
    for (const p of Object.keys(ELSEWHERE)) expect(schemaPaths).toContain(p);
  });

  it('the facts about the account that BE-890, BE-891 and BE-895 added are exported, and the watch token\'s hash is not', () => {
    for (const p of ['spotifyLinkedAt', 'emailVerified', 'emailVerifiedAt', 'signupPendingAt', 'activeDeviceId', 'ssoId', 'spotifyScopes', 'spotifyRevocationErasedAt', 'watchToken.createdAt', 'watchToken.lastSeenAt']) expect(exported.has(p)).toBe(true);
    expect(exported.has('watchToken.hash')).toBe(false);
  });

  it('no exclusion is left undecided: every line is a ruling with its reason (BE-895)', () => {
    expect(Object.entries(EXCLUDED).filter(([, why]) => /undecided|recommend/i.test(why)).map(([p]) => p)).toEqual([]);
  });

  it('what the export holds are real fields of the model (a renamed field leaves no stale key)', () => {
    const known = new Set([...schemaPaths, 'entitlements.tier', 'entitlements.source', 'entitlements.currentPeriodEnd', 'entitlements.updatedAt']);
    expect([...exported].filter((k) => !known.has(k))).toEqual([]);
  });

  it('a legacy account (no verified flag, no pending signup) exports them as null, never as a missing key', () => {
    const out = JSON.parse(JSON.stringify(_publicProfile(full)));
    expect(out.emailVerified).toBeNull();
    expect(out.signupPendingAt).toBeNull();
    expect(out.emailVerifiedAt).toBeNull();
    expect(out.activeDeviceId).toBeNull();
  });
});
