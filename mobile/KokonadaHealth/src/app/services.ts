// The production services behind the v3 store's ports. The v3 app is mounted only when PEBBLE_APP_ENABLED is on
// (src/app/flags.ts), which waits for the v3 server (tracks 3 and 4).
//
// Every call goes through the REST client's send(): it carries a call's own headers (H-02's If-Match; H-07, H-11 and
// H-25's Idempotency-Key) and answers an error with the server's typed code and its wait. The client's get, post and
// delete drop both, and the store decides from the code alone (H-03's NOT_FOUND, H-12's RECONNECT_REQUIRED).
import type { HttpMethod, HttpPort, HttpResult } from './ports/http';
import type { AckSocket } from '../net/setClient';
import { SetClient, PlanApi } from '../net/setClient';
import { OfferClient } from '../net/offerClient';
import { MomentsApi } from '../net/momentsApi';
import { LearnedApi } from '../net/learnedApi';
import { ConsentClient } from '../state/v3/consentClient';
import { PulseClient } from '../state/v3/pulseClient';
import type { DeviceServices } from '../state/v3/deviceServices';
import type { AppServices } from '../state/v3/appStore';
import { setAsPlaylist } from './flags';
import { spotifyPlayer, type RemoteLike } from './spotifyPlayer';

type RestResult<T> = { ok: true; data: T } | { ok: false; status?: number; code?: string; retryAfterSec?: number; malformed?: true; error: string };
type Rest = {
  /** src/net/apiClient.ts send(): the session's bearer plus the caller's headers; an error keeps its typed code. */
  send<T>(method: HttpMethod, path: string, opts: { body?: unknown; headers?: Record<string, string> }): Promise<RestResult<T>>;
};

export function restHttpPort(rest: Rest): HttpPort {
  return {
    async request<T>(method: HttpMethod, path: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResult<T>> {
      const r = await rest.send<T>(method, path, { body, headers });
      if (r.ok) return { ok: true, data: r.data };
      return { ok: false, status: r.status, code: r.code, ...(r.retryAfterSec !== undefined ? { retryAfterSec: r.retryAfterSec } : {}), ...(r.malformed ? { malformed: true as const } : {}), error: r.error };
    },
  };
}


export type ServiceDeps = {
  /** The v3 socket (createV3Socket), connected by the caller. */
  socket: AckSocket;
  rest: Rest;
  remote: RemoteLike;
  /** The device id H-25 carries: this phone's installation id (src/native/installation.ts), '' while it has none. */
  deviceId: () => string | Promise<string>;
  /** The existing grant flow (src/health/consentApi.ts grantConsent, owner (c)) → the new grantId, or null. */
  grant?: () => Promise<string | null>;
  /** The player's lines for a development build. */
  trace?: (line: string) => void;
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
    player: spotifyPlayer(d.remote, { asPlaylist: setAsPlaylist, trace: d.trace }),
    grantConsent: d.grant,
    device: d.device,
    pulse: new PulseClient(http),
  };
}
