// The production binding of the integrations adapter (integrationsAdapter.ts): each dep bound to the real v1 module.
// Kept apart so the adapter's own tests load no production graph. The composition root calls it once, after boot, and
// passes `port` to P6 and P9 and `extras` to P6 (route.ts, P6PortsProvider).
//
//   · the KV is the encrypted store the boot opened (prodBootstrap's bootSecureStore), read at each call, so a store that
//     binds late is seen and an unopened one fails closed;
//   · the radio is NOT bound (ble: null): there is no companion chooser yet (C-P6-3, native), and the Nearby devices ask
//     needs the disclosure's approved words first (CMP-078; the R keys are held until M4). The strap row says
//     "Not yet available"; v1's lane keeps streaming from a strap whose permission was granted before, as today.

import { Linking, Platform } from 'react-native';
import { getGrantedPermissions, getSdkStatus, initialize } from 'react-native-health-connect';
import { getCurrentUserId } from '../../auth/currentUser';
import { profileController } from '../../experience/profile/profileServices';
import { BACKEND_URL } from '../../health/config';
import { openHealthConnectInStore, openHealthConnectSettings, requestHealthPermissions } from '../../health/healthConnect';
import { onLiveHrDisconnected, onWearableLinked } from '../../health/healthLaneServices';
import { notifyHealthReadGateChanged } from '../../health/healthReadGate';
import { syncMedicalProfile } from '../../health/healthSync';
import { LIVE_HR_MAX_AGE_MS } from '../../health/liveHrLimits';
import { HEALTH_PERMISSIONS } from '../../health/permissions';
import { apiGet } from '../../net/apiClient';
import { bootSecureStore } from '../../prodBootstrap';
import { warmStore } from '../../state/store';
import { createIntegrationsAdapter, type IntegrationsBinding } from './integrationsAdapter.ts';

const monotonicNow = (): number => {
  const p = (globalThis as { performance?: { now?: () => number } }).performance;
  return typeof p?.now === 'function' ? p.now() : Date.now();
};

export function createProdIntegrationsAdapter(): IntegrationsBinding {
  return createIntegrationsAdapter({
    apiGet: (path) => apiGet(path),
    spotifyConnectToken: () => profileController.getSpotifyConnectToken(),
    disconnectSpotify: async () => ({ ok: (await profileController.disconnectSpotify()).ok }),
    openUrl: (url) => Linking.openURL(url),
    openOsSettings: () => { void Linking.openSettings().catch(() => undefined); },
    backendUrl: BACKEND_URL,
    os: Platform.OS,
    hc: {
      sdkStatus: () => getSdkStatus(),
      granted: async () => {
        if (!(await initialize())) return [];
        return (await getGrantedPermissions()) as ReadonlyArray<{ accessType?: string; recordType?: string }>;
      },
      request: async () => (await requestHealthPermissions()) as ReadonlyArray<{ accessType?: string; recordType?: string }>,
      openSettings: () => openHealthConnectSettings(),
      openStore: () => openHealthConnectInStore(),
    },
    requestedRecordTypes: HEALTH_PERMISSIONS.map((p) => (p as { recordType: string }).recordType),
    // The v1 connect flow's after-grant steps (connectController.runSync): the wearable link on this phone, which may
    // start the lane, then the history sync, forced. Neither ever breaks the page.
    afterHcGrant: () => {
      void onWearableLinked().catch(() => undefined);
      void syncMedicalProfile({ minIntervalMs: 0 }).catch(() => undefined);
    },
    kv: {
      getString: (k) => bootSecureStore()?.getItem(k) ?? null,
      set: (k, v) => {
        const s = bootSecureStore();
        if (!s) throw new Error('no store');
        s.setItem(k, v);
      },
      delete: (k) => { bootSecureStore()?.removeItem(k); },
    },
    uid: getCurrentUserId,
    notifyReadGate: notifyHealthReadGateChanged,
    ble: null,
    afterStrapChosen: () => { void onWearableLinked().catch(() => undefined); },
    afterStrapForgotten: () => onLiveHrDisconnected(),
    liveHrAt: () => warmStore.getState().liveHrAt,
    subscribeLiveHr: (onChange) => warmStore.subscribe(onChange),
    now: monotonicNow,
    maxAgeMs: LIVE_HR_MAX_AGE_MS,
  });
}

/** The kokonada://integrations deliveries, for P6 in the test build until P1's link delivery exists (B1 invariant 11). */
export function createLinkingSource(): { subscribe(onUrl: (url: string) => void): () => void } {
  const taken = new Set<string>();
  return {
    subscribe(onUrl) {
      let live = true;
      const sub = Linking.addEventListener('url', ({ url }) => { if (live) onUrl(url); });
      // Android answers getInitialURL with the launch intent for the whole process: each URL is handed over once.
      Linking.getInitialURL()
        .then((url) => {
          if (!live || typeof url !== 'string' || taken.has(url)) return;
          taken.add(url);
          onUrl(url);
        })
        .catch(() => undefined);
      return () => {
        live = false;
        sub.remove();
      };
    },
  };
}
