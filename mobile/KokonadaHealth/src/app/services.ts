// The production services behind the v3 store's ports. The v3 app is mounted only when PEBBLE_APP_ENABLED is on
// (src/app/flags.ts), which waits for the v3 server (tracks 3 and 4).
//
// A PUT and every call with its own headers (H-02's If-Match; H-07, H-11 and H-25's Idempotency-Key) go through the
// REST client's send(), which carries the headers and answers an error with its typed code; the rest keep get, post
// and delete as before.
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

type RestResult<T> = { ok: true; data: T } | { ok: false; status?: number; code?: string; error: string };
type Rest = {
  get<T>(path: string): Promise<RestResult<T>>;
  post<T>(path: string, body?: unknown): Promise<RestResult<T>>;
  delete<T>(path: string): Promise<RestResult<T>>;
  /** src/net/apiClient.ts send(): the session's bearer plus the caller's headers; an error keeps its typed code. */
  send<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, opts: { body?: unknown; headers?: Record<string, string> }): Promise<RestResult<T>>;
};

export function restHttpPort(rest: Rest): HttpPort {
  return {
    async request<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResult<T>> {
      const r = method === 'PUT' || (headers && Object.keys(headers).length)
        ? await rest.send<T>(method as 'GET' | 'POST' | 'PUT' | 'DELETE', path, { body, headers })
        : method === 'GET' ? await rest.get<T>(path) : method === 'POST' ? await rest.post<T>(path, body) : await rest.delete<T>(path);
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
   * The device id H-25 carries. BLOCKED (MB-413): the app keeps no installation or device id on the phone yet, so
   * production passes an empty one.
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
