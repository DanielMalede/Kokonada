'use strict';

// GDPR data export (Art. 15 access / Art. 20 portability) — T3.4. Serializes the subject's OWN
// records to JSON, DECRYPTED where they are the subject (health data), reusing the SAME
// user-owned collection list as account erasure (services/privacy/erasure.js). Credential
// secrets are redacted — a portability export must never hand back a password hash, a
// refresh-token hash, or an OAuth blob.
//
// NOTE: erasure.js (Wave 1's file) declares the same list inline; consolidating both onto this
// single registry is deferred to the post-Wave-1 rebase — until then keep them in lockstep.

const BiometricLog      = require('../../models/BiometricLog');
const HealthSample      = require('../../models/HealthSample');
const VitalSample       = require('../../models/VitalSample');
const MedicalProfile    = require('../../models/MedicalProfile');
const MorningState      = require('../../models/MorningState');
const { RewardEvent }   = require('../../models/RewardEvent');
const { PersonalWeights } = require('../../models/PersonalWeights');
const MusicProfile      = require('../../models/MusicProfile');
const PlaylistSession   = require('../../models/PlaylistSession');
const ServeEvent        = require('../../models/ServeEvent');
const Identity          = require('../../models/Identity');
const RefreshToken      = require('../../models/RefreshToken');
const UnclassifiedTrack = require('../../models/UnclassifiedTrack');
const ConsentRecord     = require('../../models/ConsentRecord');
const Moment            = require('../../models/Moment');
const MomentRow         = require('../../models/MomentRow');
const MomentTracks      = require('../../models/MomentTracks'); const SentenceReport = require('../../models/SentenceReport'); // BE-843
const LearningRow       = require('../../models/LearningRow');
const NextPlan          = require('../../models/NextPlan');
// Track 6 (RA-1): the account's phones, its email-change history and its one-time codes.
const Device            = require('../../models/Device');
const EmailChange       = require('../../models/EmailChange');
const AuthCode          = require('../../models/AuthCode');
const { emailHash: emailHashOf } = require('../auth/codes');
const User              = require('../../models/User');
const { logBiometricAccess } = require('../../utils/biometricAudit');
const { facetKeyOf: learningFacetKeyOf } = require('../../repositories/learningRepo');

// Same collections erasure cascades over. `redact` strips credential secrets from the export
// (the row is still represented — only the secret field is removed).
const COLLECTIONS = [
  { model: BiometricLog, redact: ['healthSampleKey'] },
  // The physiological value belongs in the subject's export; the HMAC identity does not.
  { model: HealthSample, redact: ['sampleKey', 'ingestToken', 'consentFence'] },
  { model: VitalSample, redact: ['healthSampleKey'] }, // per-metric vitals (W4-004, S5)
  { model: MedicalProfile },
  { model: MorningState },                             // nightly consolidation history (W4-012, S5)
  { model: RewardEvent },                              // learned context-bucket rewards (W4-011, S5)
  { model: PersonalWeights },                          // learned scoring overlay (W4-013 B7, S5)
  { model: MusicProfile },
  { model: PlaylistSession },
  { model: ServeEvent },
  { model: Identity,     redact: ['passwordHash'] },   // argon2id hash — never exported
  { model: RefreshToken, redact: ['tokenHash'] },      // session secret — never exported
  { model: UnclassifiedTrack },
  { model: ConsentRecord },                            // Art.9 consent history (audit H-9)
  // Track 3 (DEC-209, ADR-0019): the moments with their rows and tracks, the learning ledger, the next-set draft.
  { model: Moment },
  { model: MomentRow },
  { model: MomentTracks },
  // The facet is stored as a per-user pseudonym (SEC-379-5); the subject's own export names it again.
  { model: LearningRow, transform: (obj, userId) => ({ ...obj, facetKey: learningFacetKeyOf(userId, obj.facetKey) }) },
  { model: NextPlan },
  { model: Device,      redact: ['eraseJti'] },        // the account's phones (a token id is never exported)
  { model: EmailChange, redact: ['undoTokenHash'] },   // address-change history (H-39, H-41)
  { model: AuthCode,    redact: ['codeHash'], byEmailHash: true }, // one-time codes, also those of the address with no userId yet (never another account's, SEC-382-11)
  { model: SentenceReport },                           // BE-843: the sentences the person reported (H-13), by key and reason only
];

// Curated, non-secret slice of the User doc. Deliberately excludes OAuth token blobs
// (spotifyToken/youtubeMusicToken/wearableToken), device push-token secrets, the watchToken
// hash and garminUserIdHmac (an internal blind index) — credentials, not portable data.
function _publicProfile(u) {
  return {
    email:            u.email,
    displayName:      u.displayName,
    avatarUrl:        u.avatarUrl,
    ssoProvider:      u.ssoProvider, ssoId: u.ssoId, // BE-895: the sign-in identifier, one line (line citations)
    musicProvider:    u.musicProvider, spotifyLinkedAt: u.spotifyLinkedAt, // BE-890: when Spotify was linked (BE-865); one line, the declarations cite this file's line numbers
    wearableProvider: u.wearableProvider,
    garminUserId:     u.garminUserId, // subject's own Garmin account id (decrypted)
    entitlements:     u.entitlements,
    createdAt:        u.createdAt, emailVerified: u.emailVerified ?? null, emailVerifiedAt: u.emailVerifiedAt ?? null, signupPendingAt: u.signupPendingAt ?? null, activeDeviceId: u.activeDeviceId ?? null, spotifyScopes: u.spotifyScopes ?? null, spotifyRevocationErasedAt: u.spotifyRevocationErasedAt ?? null, watchToken: { createdAt: u.watchToken?.createdAt ?? null, lastSeenAt: u.watchToken?.lastSeenAt ?? null }, // BE-891, BE-895, one line (line citations); null = a legacy account
  };
}

async function exportUserData(userId) {
  // ADR-0005 audit trail (M2): the export decrypts the subject's special-category health data
  // (BiometricLog / MedicalProfile / PlaylistSession) via the model getters. Record the bulk
  // access — userId + purpose + timestamp, never a value.
  logBiometricAccess(String(userId), 'gdpr-export');

  const user = await User.findById(userId);
  const eh = user && user.email ? emailHashOf(user.email) : null;

  const collections = {};
  for (const { model, redact, transform, byEmailHash } of COLLECTIONS) {
    // NOT .lean(): the encrypted getters must run so the subject's own health data decrypts.
    const docs = await model.find(byEmailHash && eh ? { $or: [{ userId }, { emailHash: eh, userId: null }] } : { userId });
    collections[model.collection.name] = docs.map((d) => {
      const obj = d.toObject({ getters: true });
      if (redact) for (const key of redact) delete obj[key];
      return transform ? transform(obj, userId) : obj;
    });
  }

  return {
    exportedAt: new Date().toISOString(),
    subjectId:  String(userId),
    user:       user ? _publicProfile(user) : null,
    collections,
  };
}

module.exports = { exportUserData, COLLECTIONS, _publicProfile };
