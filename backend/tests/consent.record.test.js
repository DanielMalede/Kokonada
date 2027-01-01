'use strict';

// BE-863 (MB-799) · H-24: `record: 'none' | 'granted' | 'withdrawn'`, the status of the person's latest consent record,
// whatever its version. `granted: false` cannot tell "never gave consent" from "withdrew", so the phone could not say
// "you never gave consent" truthfully. The REAL consent-state read and the REAL grant predicate run; only the one database
// read of the ConsentRecord model is faked, as the other consent suites do. The field is a label of the record already on
// file: it adds no stored data, no date and no version, and it moves no gate.
process.env.NODE_ENV = 'test';

jest.mock('../app/models/ConsentRecord', () => ({ latestFor: jest.fn() }));

const ConsentRecord = require('../app/models/ConsentRecord');
const {
  CURRENT_CONSENT_VERSION, HEALTH_CONSENT_PURPOSE, statusOf, getConsentStatus, getConsentStatusWithGrant, isCurrentGrant, verdictOf,
} = require('../app/services/privacy/consentState');

const row = (status, consentVersion = CURRENT_CONSENT_VERSION) => ({ _id: 'g-1', status, consentVersion });
const read = async (latest) => { ConsentRecord.latestFor.mockResolvedValue(latest); return getConsentStatus('u1', HEALTH_CONSENT_PURPOSE); };

beforeEach(() => jest.clearAllMocks());

describe('record: the status of the latest row, and nothing else', () => {
  it('no row on file: none (the person never gave consent)', async () => {
    expect(await read(null)).toEqual({ granted: false, currentVersion: CURRENT_CONSENT_VERSION, staleVersion: false, record: 'none' });
  });

  it('a current grant: granted', async () => {
    expect(await read(row('granted'))).toEqual({ granted: true, currentVersion: CURRENT_CONSENT_VERSION, staleVersion: false, record: 'granted' });
  });

  it('a withdrawal: withdrawn, and granted stays false, so none and withdrawn are told apart where granted cannot', async () => {
    const withdrawn = await read(row('withdrawn'));
    const never = await read(null);
    expect(withdrawn.granted).toBe(false);
    expect(never.granted).toBe(false);
    expect(withdrawn.record).toBe('withdrawn');
    expect(never.record).toBe('none');
  });

  it('a withdrawal whose erasure is still owed is withdrawn too: the row is written first, the erasure runs after it, and the answer to the person is the row', async () => {
    // withdrawConsent writes the 'withdrawn' row and only then erases (consent.js); a failed erasure is H-25's `erasure: 'pending'`,
    // never a different consent status. At that moment the latest row is the withdrawal, and every gate already refuses.
    const status = await read(row('withdrawn'));
    expect(status.record).toBe('withdrawn');
    expect(isCurrentGrant(status)).toBe(false);
    expect(verdictOf(status)).toEqual({ admitted: false, reason: 'consent_not_current' });
  });

  it('a grant at an older version: still granted as a record, with staleVersion true and no current grant (the wording changed, nothing was withdrawn)', async () => {
    const status = await read(row('granted', CURRENT_CONSENT_VERSION - 1));
    expect(status).toEqual({ granted: true, currentVersion: CURRENT_CONSENT_VERSION, staleVersion: true, record: 'granted' });
    expect(isCurrentGrant(status)).toBe(false);
    ConsentRecord.latestFor.mockResolvedValue(row('granted', CURRENT_CONSENT_VERSION - 1));
    expect((await getConsentStatusWithGrant('u1', HEALTH_CONSENT_PURPOSE)).grantId).toBeNull();
  });

  it('a withdrawal of an older version is withdrawn: the record is the latest status whatever its version', async () => {
    expect((await read(row('withdrawn', CURRENT_CONSENT_VERSION - 1))).record).toBe('withdrawn');
  });

  it('a row of any other shape is none, never a made-up status', () => {
    for (const odd of [{ status: 'pending' }, { status: undefined }, { status: null }, { status: 'GRANTED' }, {}]) {
      expect(statusOf(odd).record).toBe('none');
    }
  });

  it('it carries no date, no version of the row and no id: the keys are exactly the four, on H-24 with grantId and no more', async () => {
    expect(Object.keys(await read(row('granted'))).sort()).toEqual(['currentVersion', 'granted', 'record', 'staleVersion']);
    ConsentRecord.latestFor.mockResolvedValue(row('granted'));
    expect(Object.keys(await getConsentStatusWithGrant('u1', HEALTH_CONSENT_PURPOSE)).sort())
      .toEqual(['currentVersion', 'grantId', 'granted', 'record', 'staleVersion']);
  });

  it('no gate moves: a verdict is the same for every row with or without the field', async () => {
    for (const latest of [null, row('granted'), row('withdrawn'), row('granted', CURRENT_CONSENT_VERSION - 1)]) {
      const { record, ...without } = statusOf(latest);
      expect(record).toBeDefined();
      expect(verdictOf(statusOf(latest))).toEqual(verdictOf(without));
      expect(isCurrentGrant(statusOf(latest))).toBe(isCurrentGrant(without));
    }
  });
});
