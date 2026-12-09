// The production wiring: the real GET only, no grant and no compensating call while capture is not approved
// (DEC-192 ruling 8), and the Health Connect categories only (item 23).

import { CONSENT_SCREEN_VERSION, fetchConsentStatus } from '../../../health/consentApi';
import { CONSENT_CAPTURE_APPROVED, createProductionConsentAdapter, productionConsentApi } from '../consentAdapterProduction';

describe('consentAdapterProduction', () => {
  it('binds the real status read and nothing that writes', () => {
    const api = productionConsentApi();
    expect(api.fetchStatus).toBe(fetchConsentStatus);
    expect(api.grant).toBeUndefined();
    expect(api.compensate).toBeUndefined();
    expect(CONSENT_CAPTURE_APPROVED).toBe(false);
  });

  it('declares the client version and only Health Connect categories', async () => {
    const a = createProductionConsentAdapter({ present: () => {}, dismiss: () => {} });
    expect(a.modal.clientVersion).toBe(CONSENT_SCREEN_VERSION);
    expect(a.modal.captureApproved).toBe(false);
    expect(a.port.categories()).toEqual(['heart_rate', 'hrv', 'sleep', 'resting_heart_rate', 'historical_access_182d']);
    await expect(a.modal.grant({ requestId: 'r', intent: 'connectHealth', locale: 'en' })).resolves.toBe('conflict');
  });
});
