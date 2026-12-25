// The v3 consent calls the store needs (http.md H-24, H-25; DEC-214). Granting stays with the existing consent
// flow (src/health/consentApi.ts, owner (c)): its request body is unchanged and only the grantId is new, so the
// store takes the grantId from that flow's answer and never builds a consent body itself.
import type { ConsentStatusV3Fields, WithdrawConsentResponse } from '../../net/wire';
import type { HttpPort, HttpResult } from '../../app/ports/http';
import { newId } from '../../app/ids';

/**
 * The purpose both routes require (backend/app/controllers/consentController.js answers 400 without it; http.md
 * H-24/H-25 list only the fields they add). The one purpose this app asks for: health_biometric_processing.
 */
export const HEALTH_CONSENT_PURPOSE = 'health_biometric_processing';

export class ConsentClient {
  constructor(
    private readonly http: HttpPort,
    private readonly deviceId: () => string | Promise<string>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  status(): Promise<HttpResult<ConsentStatusV3Fields>> {
    return this.http.request<ConsentStatusV3Fields>('GET', `/api/consent/status?purpose=${HEALTH_CONSENT_PURPOSE}`);
  }

  /** H-25: revokes that grant only; erasure 'pending' is never reported as done (spec r15). `clientAt`: when it was asked, for one sent later. */
  async withdraw(grantId: string, clientAt: string = this.now().toISOString()): Promise<HttpResult<WithdrawConsentResponse>> {
    const body = { purpose: HEALTH_CONSENT_PURPOSE, grantId, clientAt, deviceId: await this.deviceId() };
    return this.http.request<WithdrawConsentResponse>('POST', '/api/consent/withdraw', body, { 'Idempotency-Key': newId() });
  }
}
