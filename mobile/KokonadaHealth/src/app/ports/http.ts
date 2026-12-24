// The HTTP port the v3 clients (src/net/{setClient,momentsApi,learnedApi,offerClient}.ts) speak through. A route
// answers `{ ok: true, data }` or `{ ok: false, code? }` and never throws: the screens render from `code` only
// (http.md § Conventions). Tests drive it with a stateful fake server; production adapts the app's REST client.
export type HttpResult<T> =
  | { ok: true; status?: number; data: T }
  /** `retryAfterSec`: the wait the server asked for with its code (429 and 503). */
  | { ok: false; status?: number; code?: string; retryAfterSec?: number;
    /** MB-608: something answered, but not our server's JSON (a captive portal, a proxy page): not "no connection". */
    malformed?: true; error: string };

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface HttpPort {
  request<T>(method: HttpMethod, path: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResult<T>>;
}
