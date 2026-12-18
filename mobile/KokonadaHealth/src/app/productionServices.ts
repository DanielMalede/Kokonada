// The production v3 services: the session's token opens the v3 socket (wire 3), HTTP goes through the app's REST
// client (PUT and headed calls through its send()), the player is Spotify App Remote, and consent is granted
// through the existing flow (src/health/consentApi.ts, owner (c)), whose answer carries the v3 grantId (H-23).
// The mount site passes that flow in as () => grantConsent(grantProvenance()) (MB-062): this file never imports it.
import { authSession } from '../auth/session';
import { apiClient } from '../net/apiClient';
import { createV3Socket } from '../net/socketFactory';
import { SpotifyRemote } from '../../modules/spotify-remote/src';
import { BACKEND_URL } from '../health/config';
import { createDeviceServices } from './deviceServices';
import { bindDeviceDeps } from './productionDevice';
import { composeServices } from './services';
import type { AppServices } from '../state/v3/appStore';

export type GrantFlow = () => Promise<{ ok: boolean; data?: unknown }>;

/** `close()` disconnects the socket these services opened; the mount calls it when the sign-in changes. */
export function productionServices(grantFlow?: GrantFlow): (AppServices & { close(): void }) | null {
  const token = authSession.getAccessToken();
  if (!token) return null;
  const socket = createV3Socket(token);
  socket.connect();
  const services = composeServices({
    socket,
    rest: apiClient,
    remote: SpotifyRemote,
    deviceId: () => '', // MB-413: the phone keeps no installation or device id yet
    device: createDeviceServices(bindDeviceDeps({ rest: apiClient, backendUrl: BACKEND_URL })),
    grant: grantFlow && (async () => {
      const r = await grantFlow();
      const id = r.ok ? (r.data as { grantId?: unknown } | undefined)?.grantId : null;
      return typeof id === 'string' && id ? id : null;
    }),
  });
  return { ...services, close: () => socket.disconnect() };
}
