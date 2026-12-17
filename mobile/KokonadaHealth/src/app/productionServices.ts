// The production v3 services: the session's token opens the v3 socket (wire 3), HTTP goes through the app's REST
// client (see services.ts for what it cannot send yet), the player is Spotify App Remote, and consent is granted
// through the existing flow (src/health/consentApi.ts, owner (c)), whose answer carries the v3 grantId (H-23).
import { authSession } from '../auth/session';
import { apiClient } from '../net/apiClient';
import { createV3Socket } from '../net/socketFactory';
import { grantConsent } from '../health/consentApi';
import { SpotifyRemote } from '../../modules/spotify-remote/src';
import { composeServices } from './services';
import type { AppServices } from '../state/v3/appStore';

export function productionServices(): AppServices | null {
  const token = authSession.getAccessToken();
  if (!token) return null;
  const socket = createV3Socket(token);
  socket.connect();
  return composeServices({
    socket,
    rest: apiClient,
    remote: SpotifyRemote,
    deviceId: () => '',
    grant: async () => {
      const r = await grantConsent();
      const id = r.ok ? (r.data as { grantId?: unknown }).grantId : null;
      return typeof id === 'string' && id ? id : null;
    },
  });
}
