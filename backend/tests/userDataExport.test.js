'use strict';

// T3.4 GDPR data export (Art. 15/20): serialize the subject's OWN records to JSON, decrypted
// where they are the subject, reusing the account-erasure collection list — while redacting
// credential secrets (password hash, refresh-token hash, OAuth blobs) and never touching
// another user's rows.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

jest.mock('../app/utils/biometricAudit', () => ({ logBiometricAccess: jest.fn(), auditedDecrypt: jest.fn() }));
const { logBiometricAccess } = require('../app/utils/biometricAudit');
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
// Track 3 (DEC-209, ADR-0019): the moments with their rows and tracks, the learning ledger, the next-set draft.
const Moment          = require('../app/models/Moment');
const MomentRow       = require('../app/models/MomentRow');
const MomentTracks    = require('../app/models/MomentTracks');
const LearningRow     = require('../app/models/LearningRow');
const NextPlan        = require('../app/models/NextPlan');
const SentenceReport  = require('../app/models/SentenceReport'); // BE-843 (H-13)
const Device          = require('../app/models/Device');
const EmailChange     = require('../app/models/EmailChange');
const AuthCode        = require('../app/models/AuthCode');
const User            = require('../app/models/User');
const { emailHash }   = require('../app/services/auth/codes');
const { exportUserData } = require('../app/services/privacy/userDataExport');

const OID = '507f1f77bcf86cd799439011';

function stubFind(model, docs = []) {
  jest.spyOn(model, 'find').mockResolvedValue(docs);
}

beforeEach(() => {
  jest.restoreAllMocks();
  // Real model instances so the encrypted getters actually run (real decryption semantics).
  stubFind(BiometricLog, [new BiometricLog({
    userId: OID,
    heartRate: 72,
    source: 'apple_health',
    recordedAt: new Date(),
    healthSampleKey: 'c'.repeat(64),
  })]);
  stubFind(HealthSample, [new HealthSample({
    userId: OID,
    sampleKey: 'b'.repeat(64),
    ingestState: 'staged',
    ingestToken: 'c'.repeat(32),
    consentFence: 'internal-consent-row-id',
    source: 'apple_health',
    metric: 'heart_rate',
    value: 71,
    unit: 'count/min',
    startAt: new Date(),
    endAt: new Date(),
    expiresAt: new Date(Date.now() + 86400000),
  })]);
  stubFind(VitalSample, [new VitalSample({
    userId: OID,
    metric: 'hrv',
    value: 63,
    source: 'apple_health',
    recordedAt: new Date(),
    healthSampleKey: 'd'.repeat(64),
  })]);
  stubFind(MedicalProfile, []);
  stubFind(MorningState, []);
  stubFind(RewardEvent, []);   // W4-011, ADR-0012 Track A
  // W4-013 (B7). A REAL document, unlike the empty stubs around it: the overlay is the one new
  // collection whose export content is worth asserting, since §M.15's deltas are the whole row.
  stubFind(PersonalWeights, [new PersonalWeights({
    userId: OID, deltas: { taste: 0.08, feature: -0.06, genre: 0, rotation: 0 }, updates: 4, updatedAt: new Date(),
  })]);
  stubFind(MusicProfile, []);
  stubFind(PlaylistSession, [new PlaylistSession({
    userId: OID, emotionTaps: [{ x: 0, y: 0 }], contextPrompt: 'private note', musicProvider: 'spotify',
  })]);
  stubFind(ServeEvent, []);
  stubFind(Identity, [new Identity({ userId: OID, provider: 'password', providerUserId: 'e@x.c', passwordHash: 'argon2-secret' })]);
  stubFind(RefreshToken, [new RefreshToken({ userId: OID, tokenHash: 'sha256-secret', familyId: 'fam-1', expiresAt: new Date() })]);
  stubFind(UnclassifiedTrack, []);
  stubFind(ConsentRecord, [new ConsentRecord({ userId: OID, purpose: 'health_biometric_processing', consentVersion: 1, status: 'granted', grantedAt: new Date() })]);
  // Real documents for the two track 3 models with encrypted fields, so their getters run (SEC-379-6).
  stubFind(Moment, [new Moment({ userId: OID, kind: 'note', clientId: 'c-1', status: 'ended', taps: [{ x: 0.25, y: -0.5 }] })]);
  stubFind(MomentRow, [new MomentRow({ userId: OID, momentId: OID, src: 'hr', kind: 'body_state', bodyState: 'brisk', atTrack: 1 })]);
  stubFind(MomentTracks, []);
  stubFind(LearningRow, []); // its facet naming is proven on a real Mongo in learning.ledger.test.js
  stubFind(NextPlan, [new NextPlan({ userId: OID, planVersion: 2, persistent: { setLenMin: 60, dir: 'down', variety: 'varied', styles: ['jazz'] } })]);
  // BE-843: a REAL report, so the collection's content in the file is asserted, not only its presence.
  stubFind(SentenceReport, [new SentenceReport({ userId: OID, momentId: OID, sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' })]);
  // Track 6 (RA-1): the account's phones, email changes and one-time codes.
  stubFind(Device, [new Device({ userId: OID, installationId: 'inst-1', publicKey: 'pk', model: 'Pixel 8', firstSeenAt: new Date(), eraseJti: 'jti-secret' })]);
  stubFind(EmailChange, [new EmailChange({ userId: OID, oldEmail: 'me@x.c', newEmail: 'new@x.c', createdAt: new Date(), undoUntil: new Date(), undoTokenHash: 'undo-secret' })]);
  stubFind(AuthCode, [new AuthCode({ emailHash: 'h', purpose: 'reset', codeHash: 'code-secret', createdAt: new Date(), expiresAt: new Date() })]);
  jest.spyOn(User, 'findById').mockResolvedValue(new User({
    ssoProvider: 'google', ssoId: 's', email: 'me@x.c', garminUserId: 'garmin-1',
    pushTokens: [{ token: 'fcm-secret', platform: 'android' }], spotifyToken: { blob: 'oauth-secret' },
  }));
});

afterEach(() => jest.restoreAllMocks());

describe('exportUserData', () => {
  it('BE-843: the subject\'s sentence reports are in the file, by key and reason, and the query is the subject\'s alone', async () => {
    const out = JSON.parse(JSON.stringify(await exportUserData(OID)));
    expect(SentenceReport.find).toHaveBeenCalledWith({ userId: OID });
    expect(SentenceReport.find).toHaveBeenCalledTimes(1);
    expect(out.collections.sentencereports).toHaveLength(1);
    expect(out.collections.sentencereports[0]).toMatchObject({ userId: String(OID), sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' });
  });

  it('scopes every collection query to the subject userId (never another user)', async () => {
    await exportUserData(OID);
    for (const model of [BiometricLog, HealthSample, VitalSample, MedicalProfile, MorningState, RewardEvent, PersonalWeights, MusicProfile, PlaylistSession, ServeEvent, Identity, RefreshToken, UnclassifiedTrack, ConsentRecord, Device, EmailChange,
      Moment, MomentRow, MomentTracks, LearningRow, NextPlan, SentenceReport]) {
      expect(model.find).toHaveBeenCalledWith({ userId: OID });
    }
    // The one-time codes: the account's, and those of its address that carry no userId yet.
    expect(AuthCode.find).toHaveBeenCalledWith({ $or: [{ userId: OID }, { emailHash: emailHash('me@x.c'), userId: null }] });
    expect(User.findById).toHaveBeenCalledWith(OID);
  });

  it('decrypts the subject\'s own special-category data', async () => {
    const out = await exportUserData(OID);
    expect(out.collections.biometriclogs[0].heartRate).toBe(72);       // decrypted
    expect(out.collections.healthsamples[0].value).toBe(71);           // decrypted authoritative sample
    expect(out.collections.vitalsamples[0].value).toBe(63);            // decrypted (W4-004, S5)
    expect(out.collections.playlistsessions[0].contextPrompt).toBe('private note'); // decrypted
    expect(JSON.parse(out.collections.moments[0].taps)).toEqual([{ x: 0.25, y: -0.5 }]); // decrypted (track 3)
    expect(out.collections.momentrows[0].bodyState).toBe('brisk');                     // decrypted (SEC-379-6)
  });

  it('redacts credential secrets (password hash, refresh-token hash)', async () => {
    const out = await exportUserData(OID);
    expect(out.collections.identities[0]).not.toHaveProperty('passwordHash');
    expect(out.collections.identities[0].provider).toBe('password'); // non-secret metadata kept
    expect(out.collections.refreshtokens[0]).not.toHaveProperty('tokenHash');
    expect(out.collections.devices[0].installationId).toBe('inst-1');  // RA-1: kept
    expect(out.collections.devices[0]).not.toHaveProperty('eraseJti');
    expect(out.collections.emailchanges[0]).not.toHaveProperty('undoTokenHash');
    expect(out.collections.authcodes[0]).not.toHaveProperty('codeHash');
    expect(out.collections.healthsamples[0]).not.toHaveProperty('sampleKey');
    expect(out.collections.healthsamples[0]).not.toHaveProperty('ingestToken');
    expect(out.collections.healthsamples[0]).not.toHaveProperty('consentFence');
    expect(out.collections.biometriclogs[0]).not.toHaveProperty('healthSampleKey');
    expect(out.collections.vitalsamples[0]).not.toHaveProperty('healthSampleKey');
  });

  it('exports a curated user profile without OAuth blobs / device secrets / internal index', async () => {
    const out = await exportUserData(OID);
    expect(out.user.email).toBe('me@x.c');
    expect(out.user.garminUserId).toBe('garmin-1'); // subject's own account id, decrypted
    expect(out.user).not.toHaveProperty('spotifyToken');
    expect(out.user).not.toHaveProperty('wearableToken');
    expect(out.user).not.toHaveProperty('pushTokens');
    expect(out.user).not.toHaveProperty('garminUserIdHmac');
  });

  it('reuses the full account-erasure collection list (completeness)', async () => {
    const out = await exportUserData(OID);
    expect(Object.keys(out.collections).sort()).toEqual([
      'biometriclogs', 'consentrecords', 'healthsamples', 'identities', 'medicalprofiles', 'morningstates', 'musicprofiles',
      'vitalsamples', 'rewardevents', 'personalweights',
      'playlistsessions', 'refreshtokens', 'serveevents', 'unclassifiedtracks',
      'moments', 'momentrows', 'momenttracks', 'learningrows', 'nextplans',
      'devices', 'emailchanges', 'authcodes',
      'sentencereports', // BE-843 (H-13)
    ].sort());
  });

  it('serialises the learned scoring overlay itself, not just an empty bucket (W4-013 B7)', async () => {
    // The completeness list above proves the collection is PRESENT. This proves the row that
    // comes out is the subject's actual overlay — an Art.15 export that returns an empty array
    // for a collection the user has data in satisfies the list and not the right.
    const out = await exportUserData(OID);
    expect(out.collections.personalweights).toHaveLength(1);
    expect(out.collections.personalweights[0].deltas.taste).toBeCloseTo(0.08, 10);
    expect(out.collections.personalweights[0].updates).toBe(4);
  });

  it('the export carries nextPlan.persistent.variety', async () => {
    // "כמה גיוון" is a closed music preference the subject set; Art. 15 returns it with the rest of the draft.
    const out = await exportUserData(OID);
    expect(out.collections.nextplans).toHaveLength(1);
    expect(out.collections.nextplans[0].persistent).toMatchObject({ setLenMin: 60, dir: 'down', variety: 'varied', styles: ['jazz'] });
  });

  it('records an audited biometric access for the bulk export decrypt (ADR-0005, M2)', async () => {
    await exportUserData(OID);
    expect(logBiometricAccess).toHaveBeenCalledWith(String(OID), 'gdpr-export');
  });
});
