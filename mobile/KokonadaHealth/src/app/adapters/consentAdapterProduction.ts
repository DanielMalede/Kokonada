// The consent adapter bound to v1's real consent client (consentApi.ts over the shared apiClient: auth and the
// 401 refresh), for the composition root. The modal route and its dismissal are the root's navigation.
//
// What this build binds, and why (DEC-192 ruling 8; the owner's test-build ruling of 2026-12-08):
//   · fetchStatus: the real GET /api/consent/status. With the owner's existing v1 grant it reads current, so every
//     request settles `proceed` and P5 is never presented (G11P: only `ready` on his existing grant).
//   · no grant: CONSENT_CAPTURE_APPROVED stays false until M4. Nothing here can POST /api/consent.
//   · no compensating call and no owed store: `compensates` and consentOwedWithdrawal.ts are the held consent branch's.
//     With capture off no ambiguous grant can arise, so neither is ever needed in this build.
//   · categories: the Health Connect categories only (item 23, C-P5-2: no Garmin-only category, no daily_readiness).

import { CONSENT_SCREEN_VERSION, HEALTH_CONNECT_DATA_CATEGORIES, fetchConsentStatus } from '../../health/consentApi.ts';
import { createConsentAdapter, type ConsentAdapter, type ConsentApi, type ConsentSession } from './consentAdapter.ts';

/** CONSENT_CAPTURE_APPROVED (C-P5-4): false until M4. The held branch's consentText.ts owns it at the cutover. */
export const CONSENT_CAPTURE_APPROVED = false;

export function productionConsentApi(): ConsentApi {
  return { fetchStatus: fetchConsentStatus };
}

export function createProductionConsentAdapter(o: {
  readonly present: () => void;
  readonly dismiss: () => void;
  readonly session?: ConsentSession;
}): ConsentAdapter {
  return createConsentAdapter({
    api: productionConsentApi(),
    clientVersion: CONSENT_SCREEN_VERSION,
    categories: HEALTH_CONNECT_DATA_CATEGORIES,
    captureApproved: CONSENT_CAPTURE_APPROVED,
    present: o.present,
    dismiss: o.dismiss,
    session: o.session,
  });
}
