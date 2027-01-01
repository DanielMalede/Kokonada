import {
  fetchConsentStatus,
  grantConsent,
  withdrawConsent,
  CONSENT_PURPOSE,
  CONSENT_DATA_CATEGORIES,
  HEALTH_CONNECT_DATA_CATEGORIES,
  CONSENT_SCREEN_VERSION,
} from '../consentApi';
import * as consentApiModule from '../consentApi';
import { HEALTH_PERMISSIONS } from '../permissions';
import fs from 'node:fs';
import path from 'node:path';

jest.mock('../../net/apiClient', () => ({ apiGet: jest.fn(), apiPost: jest.fn() }));
import { apiGet, apiPost } from '../../net/apiClient';

const okStatus = { ok: true as const, data: { granted: false, currentVersion: 2, staleVersion: false } };

describe('consentApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (apiGet as jest.Mock).mockResolvedValue(okStatus);
    (apiPost as jest.Mock).mockResolvedValue(okStatus);
  });

  // BE-566 / MB-415 (compliance F4): the consent record names exactly what the app asks the phone for. The v3 app reads
  // heart rate and resting heart rate (DEC-212, R-15), so those are the only two categories sent. Sleep, HRV, the
  // 182-day history and the four Garmin-only types are not read by this client, and a record that names them says more
  // than the manifest and the consent sheet do.
  it('discloses heart rate and resting heart rate only, and exports no Garmin-only list', () => {
    expect(CONSENT_PURPOSE).toBe('health_biometric_processing');
    expect(HEALTH_CONNECT_DATA_CATEGORIES).toEqual(['heart_rate', 'resting_heart_rate']);
    expect(CONSENT_DATA_CATEGORIES).toEqual(['heart_rate', 'resting_heart_rate']);
    expect((consentApiModule as Record<string, unknown>).GARMIN_ONLY_DATA_CATEGORIES).toBeUndefined();
    for (const gone of ['hrv', 'sleep', 'historical_access_182d', 'spo2', 'respiratory_rate', 'body_battery', 'daily_readiness', 'background_access']) {
      expect(CONSENT_DATA_CATEGORIES).not.toContain(gone);
    }
  });

  // The pin: the POST body's categories are the manifest's health permissions, and the OS request set's record types.
  it('the categories in the POST body equal the manifest\'s health permissions and the OS request set', async () => {
    const manifest = fs.readFileSync(path.join(__dirname, '../../../android/app/src/main/AndroidManifest.xml'), 'utf8');
    const fromManifest = [...manifest.matchAll(/<uses-permission android:name="android\.permission\.health\.READ_([A-Z_]+)"\s*\/>/g)]
      .map((m) => m[1].toLowerCase());
    // The two Health Connect read permissions the manifest declares; the check is not vacuous.
    expect(fromManifest).toEqual(['heart_rate', 'resting_heart_rate']);
    const snake = (recordType: string) => recordType.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
    const fromOsRequest = (HEALTH_PERMISSIONS as Array<{ recordType: string }>).map((p) => snake(p.recordType));
    expect(fromOsRequest).toEqual(fromManifest);
    await grantConsent();
    const body = (apiPost as jest.Mock).mock.calls[0][1];
    expect([...body.dataCategories].sort()).toEqual([...fromManifest].sort());
  });

  it('fetchConsentStatus GETs /api/consent/status with the purpose query', async () => {
    await fetchConsentStatus();
    const path = (apiGet as jest.Mock).mock.calls[0][0];
    expect(path).toContain('/api/consent/status?');
    expect(path).toContain('purpose=health_biometric_processing');
  });

  it('grantConsent POSTs /api/consent with the purpose, the exact data categories being shown, and the client contract version', async () => {
    await grantConsent();
    const [path, body] = (apiPost as jest.Mock).mock.calls[0];
    expect(path).toBe('/api/consent');
    expect(body).toEqual({
      purpose: 'health_biometric_processing',
      dataCategories: [...CONSENT_DATA_CATEGORIES],
      clientVersion: CONSENT_SCREEN_VERSION,
    });
  });

  // resilience-audit finding: without a client contract version, a server-only version bump lets
  // an un-updated app's grant silently record as "current" though it showed the OLD terms. The
  // backend rejects a mismatch (409); the store's existing !ok → submit_error path already fails
  // closed on that response, so no store change was needed — only sending the version was missing.
  it('CONSENT_SCREEN_VERSION is 2: the one bump of 2026-12-22 (the categories and the wording changed together), in lockstep with the server', () => {
    expect(Number.isInteger(CONSENT_SCREEN_VERSION)).toBe(true);
    expect(CONSENT_SCREEN_VERSION).toBe(2);
  });

  it('withdrawConsent POSTs /api/consent/withdraw with only the purpose', async () => {
    await withdrawConsent();
    const [path, body] = (apiPost as jest.Mock).mock.calls[0];
    expect(path).toBe('/api/consent/withdraw');
    expect(body).toEqual({ purpose: 'health_biometric_processing' });
  });

  it('passes the typed ApiResult straight through (never throws)', async () => {
    (apiGet as jest.Mock).mockResolvedValue({ ok: false, status: 401, error: 'unauthorized' });
    await expect(fetchConsentStatus()).resolves.toEqual({ ok: false, status: 401, error: 'unauthorized' });
  });

  // resilience-audit finding: apiClient's res.json() as T cast has no runtime shape check, so a
  // malformed 200 (e.g. missing staleVersion) would otherwise read as `granted && !undefined ===
  // true` — a false "current grant" that could open the OS sheet. Fail closed instead.
  describe('malformed-response guard (fail closed, never trust an unshaped 200)', () => {
    it('fetchConsentStatus: an ok:true body missing staleVersion is rejected, not trusted as granted', async () => {
      (apiGet as jest.Mock).mockResolvedValue({ ok: true, data: { granted: true, currentVersion: 1 } });
      const res = await fetchConsentStatus();
      expect(res.ok).toBe(false);
    });

    it('fetchConsentStatus: granted as a non-boolean is rejected', async () => {
      (apiGet as jest.Mock).mockResolvedValue({ ok: true, data: { granted: 'yes', currentVersion: 2, staleVersion: false } });
      const res = await fetchConsentStatus();
      expect(res.ok).toBe(false);
    });

    it('grantConsent: a malformed 201 echo is rejected, never treated as granted_ack', async () => {
      (apiPost as jest.Mock).mockResolvedValue({ ok: true, data: { granted: true } });
      const res = await grantConsent();
      expect(res.ok).toBe(false);
    });

    it('a well-shaped response still passes through unchanged', async () => {
      const good = { ok: true as const, data: { granted: true, currentVersion: 2, staleVersion: false } };
      (apiGet as jest.Mock).mockResolvedValue(good);
      await expect(fetchConsentStatus()).resolves.toEqual(good);
    });
  });
});
