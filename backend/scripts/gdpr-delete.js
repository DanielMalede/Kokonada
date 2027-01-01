'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const mongoose = require('mongoose');
const fs   = require('fs');
const path = require('path');

// The app connects with MONGO_URI; accept the legacy MONGODB_URI as a fallback so
// a stale env name can never silently point erasure at the wrong/empty DB. (audit F11)
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

// Collection list MUST stay in lockstep with services/privacy/erasure.js (the
// controller cascade) — this script only adds dry-run/count reporting on top.
const BiometricLog    = require('../app/models/BiometricLog');
const HealthSample    = require('../app/models/HealthSample');
const VitalSample     = require('../app/models/VitalSample');
const MedicalProfile  = require('../app/models/MedicalProfile');
const MorningState    = require('../app/models/MorningState');
const { RewardEvent } = require('../app/models/RewardEvent');
const { PersonalWeights } = require('../app/models/PersonalWeights');
const MusicProfile    = require('../app/models/MusicProfile');
const PlaylistSession = require('../app/models/PlaylistSession');
const ServeEvent      = require('../app/models/ServeEvent');
const Identity        = require('../app/models/Identity');
const RefreshToken    = require('../app/models/RefreshToken');
const UnclassifiedTrack = require('../app/models/UnclassifiedTrack');
const ConsentRecord   = require('../app/models/ConsentRecord');
// Track 3 (DEC-209, ADR-0019): the moments, their rows and tracks, the learning ledger and the next-set draft.
const Moment         = require('../app/models/Moment');
const MomentRow      = require('../app/models/MomentRow');
const MomentTracks   = require('../app/models/MomentTracks'); const SentenceReport = require('../app/models/SentenceReport'); // BE-843
const LearningRow    = require('../app/models/LearningRow');
const NextPlan       = require('../app/models/NextPlan');
// Track 6 (SEC-382-3, RA-1): the account's phones, its email-change history and its one-time codes.
const Device          = require('../app/models/Device');
const EmailChange     = require('../app/models/EmailChange');
const AuthCode        = require('../app/models/AuthCode');
const User            = require('../app/models/User');
const { connectRedis, getRedis } = require('../app/config/redis');
const { purgeUserKeys } = require('../app/utils/userRedisPurge');
const { purgeUserJobs, countUserJobs } = require('../app/queues/userJobPurge');
const { closeQueues } = require('../app/queues/queue');
const { revokeHealthConsentForDeletion, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const { emailHash: emailHashOf } = require('../app/services/auth/codes');
const { markErasing } = require('../app/services/set/erasing');
const setEngine = require('../app/services/set/setEngine');

// An error's class name, or 'Error': never its message (a driver message can quote values).
const errorType = (e) => (typeof e?.name === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(e.name) ? e.name : 'Error');
const JOB_QUEUE = 'Job queue (bull:reward-ingest:, bull:state-vector-recompute:)';

function parseArgs() {
  const args = process.argv.slice(2);
  let userId  = null;
  let dryRun  = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--userId' && args[i + 1]) {
      userId = args[++i];
    } else if (args[i] === '--dry-run') {
      dryRun = true;
    }
  }
  return { userId, dryRun };
}

// The one-time codes of an account: by its id, and by the keyed hash of its address (a code that carries no userId).
function authCodeFilter(userId, email) {
  return email ? { $or: [{ userId }, { emailHash: emailHashOf(email) }] } : { userId };
}

function isValidObjectId(id) {
  return /^[0-9a-fA-F]{24}$/.test(id);
}

// Append-only erasure audit trail: who erased which user, when, and what counts.
// Records the *fact* of erasure (Art. 30 accountability) without storing any of
// the erased personal data itself. (audit F11)
function appendAudit(record) {
  const logPath = path.join(__dirname, '..', 'gdpr-erasure-audit.log');
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    operator: process.env.GDPR_OPERATOR || process.env.USER || process.env.USERNAME || 'unknown',
    ...record,
  }) + '\n';
  try {
    fs.appendFileSync(logPath, line, { flag: 'a' });
  } catch (e) {
    console.error(`WARNING: failed to write erasure audit log: ${e.message}`);
  }
}

async function main() {
  const { userId, dryRun } = parseArgs();

  if (!userId) {
    console.error('Error: --userId is required');
    process.exit(1);
  }

  if (!isValidObjectId(userId)) {
    console.error('Error: --userId must be a valid 24-character MongoDB ObjectId');
    process.exit(1);
  }

  if (!MONGO_URI) {
    console.error('Error: MONGO_URI is not set');
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI);

  try {
    if (dryRun) {
      console.log(`[DRY RUN] GDPR deletion for userId: ${userId}`);

      // J1 (BE-074): the learning jobs waiting in the job queue, removed first on a real run.
      if (!process.env.REDIS_URL) {
        console.log(`  ${JOB_QUEUE}: not reached (REDIS_URL is not set)`);
      } else {
        try {
          const jobs = await countUserJobs(userId);
          console.log(`  ${JOB_QUEUE}: ${jobs.jobs} learning or state-recompute job(s) would be deleted; ${jobs.inFlight} running`);
        } catch (e) {
          console.log(`  ${JOB_QUEUE}: the jobs could not be counted (${errorType(e)})`);
        }
      }

      const biometricCount    = await BiometricLog.countDocuments({ userId });
      const healthSampleCount = await HealthSample.countDocuments({ userId });
      const vitalCount        = await VitalSample.countDocuments({ userId });
      const medicalExists     = await MedicalProfile.findOne({ userId }).lean();
      const morningCount      = await MorningState.countDocuments({ userId });
      const rewardCount       = await RewardEvent.countDocuments({ userId });
      const overlayCount      = await PersonalWeights.countDocuments({ userId });
      const musicExists       = await MusicProfile.findOne({ userId }).lean();
      const playlistCount     = await PlaylistSession.countDocuments({ userId });
      const serveCount        = await ServeEvent.countDocuments({ userId });
      const identityCount     = await Identity.countDocuments({ userId });
      const refreshCount      = await RefreshToken.countDocuments({ userId });
      const unclassifiedCount = await UnclassifiedTrack.countDocuments({ userId });
      const consentCount      = await ConsentRecord.countDocuments({ userId });
      const countMoment       = await Moment.countDocuments({ userId });
      const countMomentRow    = await MomentRow.countDocuments({ userId });
      const countMomentTracks = await MomentTracks.countDocuments({ userId });
      const countSentenceReport = await SentenceReport.countDocuments({ userId });
      const countLearningRow  = await LearningRow.countDocuments({ userId });
      const countNextPlan     = await NextPlan.countDocuments({ userId });
      const latestConsent     = await ConsentRecord.latestFor(userId, HEALTH_CONSENT_PURPOSE);
      const userExists        = await User.findById(userId).lean();
      const deviceCount       = await Device.countDocuments({ userId });
      const emailChangeCount  = await EmailChange.countDocuments({ userId });
      const authCodeCount     = await AuthCode.countDocuments(authCodeFilter(userId, userExists?.email));

      console.log(`  BiometricLog: ${biometricCount} document(s) would be deleted`);
      console.log(`  HealthSample: ${healthSampleCount} document(s) would be deleted`);
      console.log(`  VitalSample: ${vitalCount} document(s) would be deleted`);
      console.log(`  MedicalProfile: ${medicalExists ? '1 document would be deleted' : 'not found (nothing to delete)'}`);
      console.log(`  MorningState: ${morningCount} document(s) would be deleted`);
      console.log(`  RewardEvent: ${rewardCount} document(s) would be deleted`);
      console.log(`  PersonalWeights: ${overlayCount} document(s) would be deleted`);
      console.log(`  MusicProfile: ${musicExists ? '1 document would be deleted' : 'not found (nothing to delete)'}`);
      console.log(`  PlaylistSession: ${playlistCount} document(s) would be deleted`);
      console.log(`  ServeEvent: ${serveCount} document(s) would be deleted`);
      console.log(`  Identity: ${identityCount} document(s) would be deleted`);
      console.log(`  RefreshToken: ${refreshCount} document(s) would be deleted`);
      console.log(`  UnclassifiedTrack: ${unclassifiedCount} document(s) would be deleted`);
      console.log(`  Moment: ${countMoment} document(s) would be deleted`);
      console.log(`  MomentRow: ${countMomentRow} document(s) would be deleted`);
      console.log(`  MomentTracks: ${countMomentTracks} document(s) would be deleted`);
      console.log(`  SentenceReport: ${countSentenceReport} document(s) would be deleted`);
      console.log(`  LearningRow: ${countLearningRow} document(s) would be deleted`);
      console.log(`  NextPlan: ${countNextPlan} document(s) would be deleted`);
      console.log(`  ConsentRecord: ${latestConsent?.status === 'granted' ? 'a withdrawal of health-data consent would be recorded first; ' : ''}${consentCount} document(s) would be deleted`);
      console.log(`  Device: ${deviceCount} document(s) would be deleted`);
      console.log(`  EmailChange: ${emailChangeCount} document(s) would be deleted`);
      console.log(`  AuthCode: ${authCodeCount} document(s) would be deleted (by userId and by the account's address)`);
      console.log(`  User: ${userExists ? '1 document would be deleted' : 'not found (nothing to delete)'}`);
      console.log('  Redis: user-scoped ledger/pool/baseline keys would be purged');
      console.log('[DRY RUN] No changes made.');
    } else {
      console.log(`GDPR deletion for userId: ${userId}`);

      // J1 (BE-074): FIRST, as in services/privacy/erasure.js, so a waiting learning job cannot run after
      // the deletes below and write learned preferences back. Best-effort: a failure is reported and
      // audited, and the deletion carries on. A running job is deleted by the queue once it has run.
      // J2 (T4): the purge also reaches the state-recompute jobs; each queue is reported and audited on its own.
      let learningJobs;
      let stateJobs;
      let erasingMark;
      if (!process.env.REDIS_URL) {
        erasingMark = 'not-reached';
        // The purge answers zero without REDIS_URL because the app then enqueues nothing; this script runs
        // elsewhere, so here it only means the job queue was never looked at.
        learningJobs = 'not-reached';
        stateJobs = 'not-reached';
        console.log(`  ${JOB_QUEUE}: not reached (REDIS_URL is not set)`);
      } else {
        try {
          await connectRedis();
          await markErasing(userId); // throws when the client did not connect (liveStore: configured but unavailable)
          erasingMark = 'written';
          console.log('  Track 3: the erasing mark is written; set writes are refused from here');
        } catch (e) {
          erasingMark = 'failed';
          console.log(`  Track 3: the erasing mark could not be written (${errorType(e)})`);
        }
        try {
          const jobs = await purgeUserJobs(userId);
          learningJobs = jobs.byQueue['reward-ingest'].removed;
          stateJobs = jobs.byQueue['state-vector-recompute'].removed;
          console.log(`  ${JOB_QUEUE}: deleted ${learningJobs} learning job(s) and ${stateJobs} state-recompute job(s); ${jobs.inFlight} running, deleted by the queue once run`);
        } catch (e) {
          learningJobs = 'failed';
          stateJobs = 'failed';
          console.log(`  ${JOB_QUEUE}: learning-jobs purge failed (${errorType(e)})`);
        }
      }

      // J2 (BE-087, DT-6 M1′): then, as in services/privacy/erasure.js, the mark BEFORE any delete: a
      // withdrawal row when the latest health-consent row is a grant, so a step that re-checks consent
      // mid-deletion stops processing the account's health data. Best-effort: reported and audited.
      let consentRevoked;
      try {
        consentRevoked = await revokeHealthConsentForDeletion(userId);
        console.log(`  ConsentRecord: ${consentRevoked === 'revoked' ? 'recorded a withdrawal of health-data consent first' : 'no grant on file, no withdrawal recorded'}`);
      } catch (e) {
        consentRevoked = 'failed';
        console.log(`  ConsentRecord: the withdrawal could not be recorded (${errorType(e)})`);
      }

      // RA-19 (#379): as in services/privacy/erasure.js, track 3's write doors close before the first delete: the
      // erasing tombstone (services/set/erasing.js, written above, before the job purge), then the playing
      // set ends (`account_deleted`, no learning) and the pending set and the idempotency records go. Best-effort:
      // reported and audited, and the deletion carries on.
      let liveSets;
      try {
        const { ended } = await setEngine.eraseUser({ userId: String(userId) });
        liveSets = ended;
        console.log(`  Track 3: ended ${ended} playing set(s); pending set and idempotency records dropped`);
      } catch (e) {
        liveSets = 'failed';
        console.log(`  Track 3: the live set end failed (${errorType(e)})`);
      }

      const biometricResult = await BiometricLog.deleteMany({ userId });
      console.log(`  BiometricLog: deleted ${biometricResult.deletedCount} document(s)`);

      const healthSampleResult = await HealthSample.deleteMany({ userId });
      console.log(`  HealthSample: deleted ${healthSampleResult.deletedCount} document(s)`);

      const vitalResult = await VitalSample.deleteMany({ userId });
      console.log(`  VitalSample: deleted ${vitalResult.deletedCount} document(s)`);

      const medicalResult = await MedicalProfile.deleteOne({ userId });
      if (medicalResult.deletedCount === 0) {
        console.log('  MedicalProfile: not found (nothing to delete)');
      } else {
        console.log('  MedicalProfile: deleted 1 document');
      }

      const morningResult = await MorningState.deleteMany({ userId });
      console.log(`  MorningState: deleted ${morningResult.deletedCount} document(s)`);

      // W4-011, ADR-0012 Track A. `TrackPosterior` (the sibling collection in the same model
      // file) is NOT deleted here: it is global, CC0-only and carries no userId, so there is no
      // personal association in it to erase — the same reasoning as the global feature caches.
      const rewardResult = await RewardEvent.deleteMany({ userId });
      console.log(`  RewardEvent: deleted ${rewardResult.deletedCount} document(s)`);

      // W4-013 (B7). The learned scoring overlay. Deleting it restores exactly the global
      // weights a brand-new listener is served, so erasure and cold start are the same state.
      const overlayResult = await PersonalWeights.deleteMany({ userId });
      console.log(`  PersonalWeights: deleted ${overlayResult.deletedCount} document(s)`);

      const musicResult = await MusicProfile.deleteOne({ userId });
      if (musicResult.deletedCount === 0) {
        console.log('  MusicProfile: not found (nothing to delete)');
      } else {
        console.log('  MusicProfile: deleted 1 document');
      }

      const playlistResult = await PlaylistSession.deleteMany({ userId });
      console.log(`  PlaylistSession: deleted ${playlistResult.deletedCount} document(s)`);

      const serveResult = await ServeEvent.deleteMany({ userId });
      console.log(`  ServeEvent: deleted ${serveResult.deletedCount} document(s)`);

      const identityResult = await Identity.deleteMany({ userId });
      console.log(`  Identity: deleted ${identityResult.deletedCount} document(s)`);

      const refreshResult = await RefreshToken.deleteMany({ userId });
      console.log(`  RefreshToken: deleted ${refreshResult.deletedCount} document(s)`);

      const unclassifiedResult = await UnclassifiedTrack.deleteMany({ userId });
      console.log(`  UnclassifiedTrack: deleted ${unclassifiedResult.deletedCount} document(s)`);

      const resultMoment = await Moment.deleteMany({ userId });
      console.log(`  Moment: deleted ${resultMoment.deletedCount} document(s)`);

      const resultMomentRow = await MomentRow.deleteMany({ userId });
      console.log(`  MomentRow: deleted ${resultMomentRow.deletedCount} document(s)`);

      const resultMomentTracks = await MomentTracks.deleteMany({ userId });
      console.log(`  MomentTracks: deleted ${resultMomentTracks.deletedCount} document(s)`);

      const resultSentenceReport = await SentenceReport.deleteMany({ userId });
      console.log(`  SentenceReport: deleted ${resultSentenceReport.deletedCount} document(s)`);

      const resultLearningRow = await LearningRow.deleteMany({ userId });
      console.log(`  LearningRow: deleted ${resultLearningRow.deletedCount} document(s)`);

      const resultNextPlan = await NextPlan.deleteMany({ userId });
      console.log(`  NextPlan: deleted ${resultNextPlan.deletedCount} document(s)`);
      // RA-1: the address is read BEFORE the User doc goes, so a code that carries no userId yet (a reset or
      // signup code) is found by the keyed hash of it, as erasure.js does.
      const accountEmail = (await User.findById(userId).select('email').lean())?.email;
      const emailChangeResult = await EmailChange.deleteMany({ userId });
      console.log(`  EmailChange: deleted ${emailChangeResult.deletedCount} document(s)`);
      const authCodeResult = await AuthCode.deleteMany({ userId });
      const authCodeByEmail = accountEmail ? await AuthCode.deleteMany({ emailHash: emailHashOf(accountEmail) }) : { deletedCount: 0 };
      const authCodeDeleted = authCodeResult.deletedCount + authCodeByEmail.deletedCount;
      console.log(`  AuthCode: deleted ${authCodeDeleted} document(s)`);

      const consentResult = await ConsentRecord.deleteMany({ userId });
      console.log(`  ConsentRecord: deleted ${consentResult.deletedCount} document(s)`);

      if (!getRedis()) await connectRedis(); // connected above unless that failed
      const redisKeys = await purgeUserKeys(userId);
      console.log(`  Redis: purged ${redisKeys} user-scoped key(s)`);

      const user = await User.findByIdAndDelete(userId);
      if (!user) {
        console.log('  User: not found (nothing to delete)');
      } else {
        console.log('  User: deleted');
      }

      // BE-917: last, after the User, as the app does (authController.deleteAccount): until then the phone's own erase token still works.
      const deviceResult = await Device.deleteMany({ userId });
      console.log(`  Device: deleted ${deviceResult.deletedCount} document(s)`);

      appendAudit({
        userId,
        deleted: {
          learningJobs,
          stateJobs,
          consentRevoked,
          erasingMark,
          liveSets,
          biometricLogs:    biometricResult.deletedCount,
          healthSamples:    healthSampleResult.deletedCount,
          vitalSamples:     vitalResult.deletedCount,
          medicalProfile:   medicalResult.deletedCount,
          morningStates:    morningResult.deletedCount,
          rewardEvents:     rewardResult.deletedCount,
          personalWeights:  overlayResult.deletedCount,
          musicProfile:     musicResult.deletedCount,
          playlistSessions: playlistResult.deletedCount,
          serveEvents:      serveResult.deletedCount,
          identities:       identityResult.deletedCount,
          refreshTokens:    refreshResult.deletedCount,
          unclassifiedTracks: unclassifiedResult.deletedCount,
          moments:          resultMoment.deletedCount,
          momentRows:       resultMomentRow.deletedCount,
          momentTracks:     resultMomentTracks.deletedCount,
          sentenceReports:  resultSentenceReport.deletedCount,
          learningRows:     resultLearningRow.deletedCount,
          nextPlans:        resultNextPlan.deletedCount,
          devices:          deviceResult.deletedCount,
          emailChanges:     emailChangeResult.deletedCount,
          authCodes:        authCodeDeleted,
          consentRecords:   consentResult.deletedCount,
          redisKeys,
          user:             user ? 1 : 0,
        },
      });

      console.log('GDPR deletion complete.');
    }
  } finally {
    await closeQueues();
    getRedis()?.disconnect(); // the user-key purge's client is what kept the script alive after "complete"
    await mongoose.disconnect();
  }
}

main().catch(err => {
  console.error('Fatal error:', err.message);
  mongoose.disconnect().finally(() => process.exit(1));
});
