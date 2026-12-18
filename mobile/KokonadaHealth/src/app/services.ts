// The production services behind the v3 store's ports. The v3 app is mounted only when PEBBLE_APP_ENABLED is on
// (src/app/flags.ts), which waits for the v3 server (tracks 3 and 4).
//
// BLOCKED (track 6, src/net/apiClient.ts): the REST client has no PUT and no per-request headers, so H-02 (PUT with
// If-Match) and every call that needs an Idempotency-Key (H-07, H-11, H-25) cannot be sent. restHttpPort refuses
// them with CLIENT_UNSUPPORTED rather than sending them without the header the contract requires.
import type { HttpPort, HttpResult } from './ports/http';
import type { AckSocket } from '../net/setClient';
import { SetClient, PlanApi } from '../net/setClient';
import { OfferClient } from '../net/offerClient';
import { MomentsApi } from '../net/momentsApi';
import { LearnedApi } from '../net/learnedApi';
import { ConsentClient } from '../state/v3/consentClient';
import { PulseClient } from '../state/v3/pulseClient';
import type { DeviceServices } from '../state/v3/deviceServices';
import type { AppServices } from '../state/v3/appStore';
import { spotifyPlayer, type RemoteLike } from './spotifyPlayer';

type Rest = {
  get<T>(path: string): Promise<{ ok: true; data: T } | { ok: false; status?: number; code?: string; error: string }>;
  post<T>(path: string, body?: unknown): Promise<{ ok: true; data: T } | { ok: false; status?: number; code?: string; error: string }>;
  delete<T>(path: string): Promise<{ ok: true; data: T } | { ok: false; status?: number; code?: string; error: string }>;
};

export function restHttpPort(rest: Rest): HttpPort {
  return {
    async request<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResult<T>> {
      if (method === 'PUT' || (headers && Object.keys(headers).length)) {
        return { ok: false, code: 'CLIENT_UNSUPPORTED', error: `${method} ${path} needs a header the REST client cannot send yet` };
      }
      const r = method === 'GET' ? await rest.get<T>(path) : method === 'POST' ? await rest.post<T>(path, body) : await rest.delete<T>(path);
      if (r.ok) return { ok: true, data: r.data };
      return { ok: false, status: r.status, code: r.code, error: r.error };
    },
  };
}


export type ServiceDeps = {
  /** The v3 socket (createV3Socket), connected by the caller. */
  socket: AckSocket;
  rest: Rest;
  remote: RemoteLike;
  /**
   * The device id H-25 carries. BLOCKED (track 6): the app keeps no device id the server knows yet; until it does
   * the withdrawal cannot be sent (it also needs an Idempotency-Key, see above).
   */
  deviceId: () => string;
  /** The existing grant flow (src/health/consentApi.ts grantConsent, owner (c)) → the new grantId, or null. */
  grant?: () => Promise<string | null>;
  /** The device layer (Spotify link, Health Connect, strap, notifications, on-phone settings); see deviceServices.ts. */
  device?: DeviceServices;
};

export function composeServices(d: ServiceDeps): AppServices {
  const http = restHttpPort(d.rest);
  return {
    set: new SetClient(d.socket),
    plan: new PlanApi(http),
    offers: new OfferClient(d.socket, http),
    moments: new MomentsApi(http),
    learned: new LearnedApi(http),
    consent: new ConsentClient(http, d.deviceId),
    player: spotifyPlayer(d.remote),
    grantConsent: d.grant,
    device: d.device,
    pulse: new PulseClient(http),
  };
}
