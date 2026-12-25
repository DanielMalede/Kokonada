'use strict';

// BE-566 / MB-415 (compliance finding F4, owner ruling 2026-12-22: ONE bump, with BE-566). The consent record names
// exactly the two categories the v3 app reads and shows, at version 2, on the phone and the server together. A grant
// held at version 1 was given under the old wording: it reads as "the wording was updated" (granted, staleVersion,
// no current grant id) and is not a current grant, and nothing is erased by the bump alone.
//
// Real semantics: the REAL consent-state read, the REAL grant predicate and the REAL recordConsent run; only the one
// database read/write of the ConsentRecord model is faked, as the other consent suites do.
process.env.NODE_ENV = 'test';

jest.mock('../app/models/ConsentRecord', () => ({ latestFor: jest.fn(), create: jest.fn(async (doc) => ({ _id: 'rec-1', ...doc })) }));

const fs = require('fs');
const path = require('path');
const ConsentRecord = require('../app/models/ConsentRecord');
const {
  CURRENT_CONSENT_VERSION, CONSENT_DATA_CATEGORIES, HEALTH_CONSENT_PURPOSE, getConsentStatus, getConsentStatusWithGrant, isCurrentGrant,
} = require('../app/services/privacy/consentState');
const { recordConsent, GARMIN_CONSENT_MIN_VERSION } = require('../app/services/privacy/consent');

const REPO = path.join(__dirname, '../..');
const MOBILE = path.join(REPO, 'mobile/KokonadaHealth');
const read = (p) => fs.readFileSync(path.join(MOBILE, p), 'utf8');

const grantedAt = (consentVersion) => ({ _id: 'g-1', status: 'granted', consentVersion });

describe('the consent version and categories, phone and server in lockstep', () => {
  it('the server version and the phone version are both 2', () => {
    const phone = Number(read('src/health/consentApi.ts').match(/export const CONSENT_SCREEN_VERSION = (\d+);/)[1]);
    expect(CURRENT_CONSENT_VERSION).toBe(2);
    expect(phone).toBe(CURRENT_CONSENT_VERSION);
  });

  it('the categories the server names are the two the manifest asks Health Connect for, and the phone sends exactly those', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    const fromManifest = [...manifest.matchAll(/android\.permission\.health\.READ_([A-Z_]+)"/g)].map((m) => m[1].toLowerCase());
    expect(fromManifest).toEqual(['heart_rate', 'resting_heart_rate']);
    expect([...CONSENT_DATA_CATEGORIES]).toEqual(fromManifest);
    const api = read('src/health/consentApi.ts');
    const list = api.slice(api.indexOf('export const HEALTH_CONNECT_DATA_CATEGORIES'), api.indexOf('] as const'));
    expect([...list.matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1])).toEqual(fromManifest);
    // Nothing the app does not read, and no second list.
    expect(api).not.toMatch(/GARMIN_ONLY_DATA_CATEGORIES|historical_access_182d|'hrv'|'sleep'/);
    expect(api).toContain('export const CONSENT_DATA_CATEGORIES = HEALTH_CONNECT_DATA_CATEGORIES;');
  });

  it('the Garmin special-category gate stays above the current version, so the bump does not open that lane', () => {
    expect(GARMIN_CONSENT_MIN_VERSION).toBeGreaterThan(CURRENT_CONSENT_VERSION);
  });
});

describe('a grant held at version 1 after the bump', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads as granted but stale: the wording was updated, and the grant is not current', async () => {
    ConsentRecord.latestFor.mockResolvedValue(grantedAt(1));
    const status = await getConsentStatus('u1', HEALTH_CONSENT_PURPOSE);
    expect(status).toEqual({ granted: true, currentVersion: 2, staleVersion: true, record: 'granted' });
    expect(isCurrentGrant(status)).toBe(false);
    expect(await getConsentStatusWithGrant('u1', HEALTH_CONSENT_PURPOSE)).toEqual({ granted: true, currentVersion: 2, staleVersion: true, record: 'granted', grantId: null });
  });

  it('a grant at version 2 is current and names its id', async () => {
    ConsentRecord.latestFor.mockResolvedValue(grantedAt(2));
    const status = await getConsentStatusWithGrant('u1', HEALTH_CONSENT_PURPOSE);
    expect(status).toEqual({ granted: true, currentVersion: 2, staleVersion: false, record: 'granted', grantId: 'g-1' });
  });

  it('the old app (clientVersion 1) is refused with the current version and nothing is recorded', async () => {
    const out = await recordConsent('u1', { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate', 'hrv', 'sleep'], clientVersion: 1 });
    expect(out).toEqual({ ok: false, reason: 'stale_client', currentVersion: 2 });
    expect(ConsentRecord.create).not.toHaveBeenCalled();
  });

  it('the new app (clientVersion 2) records version 2 and the two categories as sent', async () => {
    const out = await recordConsent('u1', { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate', 'resting_heart_rate'], clientVersion: 2 });
    expect(out.ok).toBe(true);
    expect(ConsentRecord.create).toHaveBeenCalledWith(expect.objectContaining({ consentVersion: 2, dataCategories: ['heart_rate', 'resting_heart_rate'], status: 'granted' }));
  });

  it('nothing is erased by the bump alone: the consent read loads no erasure, and only a withdrawal runs one', () => {
    const state = fs.readFileSync(path.join(__dirname, '../app/services/privacy/consentState.js'), 'utf8');
    // The read module requires nothing but the model, so it cannot erase anything.
    expect([...state.matchAll(/require\(([^)]*)\)/g)].map((m) => m[1])).toEqual(["'../../models/ConsentRecord'"]);
    expect(state).not.toMatch(/deleteMany|deleteOne|\.updateMany\(/);
    const consent = fs.readFileSync(path.join(__dirname, '../app/services/privacy/consent.js'), 'utf8');
    // Recording a grant never erases; the erasure runs from the two withdrawal paths only.
    expect([...consent.matchAll(/await eraseOnWithdrawal\(/g)]).toHaveLength(2);
    const recordBody = consent.slice(consent.indexOf('async function recordConsent'), consent.indexOf('// MB-062'));
    expect(recordBody).not.toMatch(/erase/i);
  });
});
