// The HTTP port the v3 clients (src/net/{setClient,momentsApi,learnedApi,offerClient}.ts) speak through. A route
// answers `{ ok: true, data }` or `{ ok: false, code? }` and never throws: the screens render from `code` only
// (http.md § Conventions). Tests drive it with a stateful fake server; production adapts the app's REST client.
export type HttpResult<T> =
  | { ok: true; status?: number; data: T }
  | { ok: false; status?: number; code?: string; error: string };

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface HttpPort {
  request<T>(method: HttpMethod, path: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResult<T>>;
}

/** An Idempotency-Key / client id (RFC 4122 v4 layout). Uses the platform CSPRNG when there is one. */
export function newId(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
