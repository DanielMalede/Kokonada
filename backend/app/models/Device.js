'use strict';

const mongoose = require('mongoose');

// D-11 (track 6): one row per (account, installation). An installation is a UUID made on install and an
// installation key pair kept non-exportable in the Android Keystore; the server stores only the public key and
// deletes it with the row. The account's one active phone is User.activeDeviceId. A phone is "known" from
// `knownAt` (24 full hours as the active phone, P-27); the first phone of a new account is known at once.
// `eraseJti` is the device's current erase token (H-45); a newer one replaces it.
const deviceSchema = new mongoose.Schema({
  userId:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  installationId: { type: String, required: true },
  publicKey:      { type: String, required: true },
  model:          { type: String, default: '', maxlength: 64 },
  firstSeenAt:    { type: Date, required: true },
  activeSince:    { type: Date, default: null },
  knownAt:        { type: Date, default: null },
  revokedAt:      { type: Date, default: null },
  // SEC-382-10: 'signed_out' (its erase token stops) or 'replaced' (a new sign-in; it may still withdraw, OPEN-06).
  revokedWhy:     { type: String, enum: ['signed_out', 'replaced', null], default: null },
  // BE-824: a plain sign-out on this phone (H-53). Until the next sign-in here, its erase token only withdraws (OPEN-06).
  signedOutAt:    { type: Date, default: null },
  eraseJti:       { type: String, default: null },
  purgeAt:        { type: Date, default: null },
}, { timestamps: false });

// T5 (owner (b) at deploy): the per-account uniqueness and the purge of revoked rows 30 days after revocation.
deviceSchema.index({ userId: 1, installationId: 1 }, { unique: true });
deviceSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Device', deviceSchema);
