// The v3 set client (docs/contracts/socket.md S-01…S-08, S-14…S-17; http.md H-01…H-03). Every acked request
// resolves — to the server's ack, or to CLIENT_TIMEOUT / DISCONNECTED — and never throws. The phone sends no
// text prompt, no heart rate and no body word with a set (DEC-208, DEC-215): set_start carries taps, a closed
// context key and the plan version only.
import type {
  BodyStateEvent, ClientAcksV3, ClientToServerV3, ConsentWithdrawnEvent, ContextKey, AuthRevokedEvent, Lang,
  NextPlan, OfferAnsweredEvent, OfferCandidateEvent, OfferWithdrawnEvent, PlanSnapshot, SetEndedEvent,
  SetEndReasonPhone, SetState, SetTail, Tap, Playback, BoundaryCause,
} from './wire';
import type { HttpPort, HttpResult } from '../app/ports/http';
import { newId } from '../app/ids';
import { ACK_TIMEOUT_MS } from '../app/params';
import { admitContextKey, admitTimeZone } from './closedValues';
import { tapsToWire } from '../state/v3/plate';
import { artUrlOf } from './playlistReady';

/** The socket as the v3 clients see it: socket.io's `timeout(ms).emitWithAck` behind a port. */
export interface AckSocket {
  on(event: string, cb: (payload?: any) => void): void;
  off(event: string, cb: (payload?: any) => void): void;
  emit(event: string, payload?: unknown): void;
  emitWithAck(event: string, payload: unknown, timeoutMs: number): Promise<unknown>;
}

export type ClientFail = { ok: false; code: 'CLIENT_TIMEOUT' | 'DISCONNECTED' };
export type Acked<E extends keyof ClientAcksV3> = ClientAcksV3[E] | ClientFail;

class AckTimeout extends Error {}

export async function sendAcked<E extends keyof ClientAcksV3>(
  socket: AckSocket, event: E, payload: ClientToServerV3[E], timeoutMs: number,
): Promise<Acked<E>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new AckTimeout()), timeoutMs); });
  try {
    return (await Promise.race([socket.emitWithAck(event, payload, timeoutMs), deadline])) as ClientAcksV3[E];
  } catch (e) {
    return { ok: false, code: e instanceof AckTimeout ? 'CLIENT_TIMEOUT' : 'DISCONNECTED' };
  } finally {
    clearTimeout(timer);
  }
}

export type SetSourceWire = { kind: 'next' } | { kind: 'repeat'; momentId: string };
export type StartArgs = { source: SetSourceWire; planVersion: number; taps: readonly Tap[]; contextKey: ContextKey | null; lang: Lang; /** The phone's IANA zone now (D-01). */ tz?: string | null };

/** S-02 as the phone uses it: only a v3 set (with setId and plan) counts as ready. */
/** `art` (BE-717): the track's cover, one https://i.scdn.co URL string, or null; absent from an older server's payload. */
export type SetReadyEvent = { reqId: number; setId: string; plan: PlanSnapshot; tracks: Array<{ id: string | null; uri: string; title: string | null; artist: string | null; art?: string | null }>; /** The playlist that holds these tracks in this order; null: none was attached. */ contextUri?: string | null };

export type SetHandlers = Partial<{
  building: (e: { reqId: number; code: string | null }) => void;
  ready: (e: SetReadyEvent) => void;
  /** `retryAfterSec`: with PROVIDER_DOWN, the wait the server named. */
  error: (e: { reqId: number; reason: string | null; retryAfterSec: number | null }) => void;
  ended: (e: SetEndedEvent) => void;
  offerCandidate: (e: OfferCandidateEvent) => void;
  offerWithdrawn: (e: OfferWithdrawnEvent) => void;
  offerAnswered: (e: OfferAnsweredEvent) => void;
  bodyState: (e: BodyStateEvent) => void;
  /** S-20: the songs after the current one changed. */
  tail: (e: { setId: string; tail: SetTail }) => void;
  consentWithdrawn: (e: ConsentWithdrawnEvent) => void;
  authRevoked: (e: AuthRevokedEvent) => void;
  /** S-18: the server refused an event that has no ack; `code` is one of the set's refusals for a set_playback. */
  refused: (e: { event: string; code: string }) => void;
  /** The socket is (re)connected / dropped (RA-5, RA-6). */
  connected: () => void;
  disconnected: () => void;
}>;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const str = (x: unknown): string | null => (typeof x === 'string' ? x : null);

/** S-20's list, and H-03's `tail`: null when it is not one (a list with a hole in it would move every song after it). */
export function tailOf(raw: unknown): SetTail | null {
  if (!isObj(raw)) return null;
  const { rev, fromIndex, tracks } = raw;
  if (!Number.isSafeInteger(rev) || (rev as number) < 1 || !Number.isSafeInteger(fromIndex) || (fromIndex as number) < 0 || !Array.isArray(tracks)) return null;
  const list = tracks.filter(isObj).map((t) => ({ id: str(t.id), uri: str(t.uri) ?? '', title: str(t.title), artist: str(t.artist), art: artUrlOf(t.art) }));
  if (list.length !== tracks.length || list.some((t) => !t.uri)) return null;
  return { rev: rev as number, fromIndex: fromIndex as number, tracks: list };
}

function parseReady(raw: unknown): SetReadyEvent | null {
  if (!isObj(raw)) return null;
  const reqId = num(raw.reqId);
  const setId = str(raw.setId);
  if (reqId === null || !setId || !isObj(raw.plan)) return null;
  const tracks = Array.isArray(raw.tracks)
    ? raw.tracks.filter(isObj).map((t) => ({ id: str(t.id), uri: str(t.uri) ?? '', title: str(t.title), artist: str(t.artist), art: artUrlOf(t.art) })).filter((t) => t.uri)
    : [];
  return { reqId, setId, plan: raw.plan as PlanSnapshot, tracks, contextUri: str(raw.contextUri) };
}

export class SetClient {
  private reqSeq = 0;
  private lastReqId = 0;
  private readonly timeoutMs: number;

  constructor(private readonly socket: AckSocket, opts?: { ackTimeoutMs?: number }) {
    this.timeoutMs = opts?.ackTimeoutMs ?? ACK_TIMEOUT_MS;
  }

  /** Unique per user for 15 min across restarts (the server idempotency window): time-based, under 2^53. */
  newReqId(): number {
    this.reqSeq += 1;
    // RA-17: never below the last one, so a clock set back cannot repeat a reqId inside the server's window.
    this.lastReqId = Math.max(Date.now() * 1000 + (this.reqSeq % 1000), this.lastReqId + 1);
    return this.lastReqId;
  }

  /** `reqId` lets the caller bind the build to its state before the server's progress events can arrive. */
  async start(a: StartArgs & { reqId?: number }): Promise<{ reqId: number; ack: Acked<'set_start'> }> {
    const reqId = a.reqId ?? this.newReqId();
    const tz = admitTimeZone(a.tz);
    const base = { v: 3 as const, reqId, contextKey: admitContextKey(a.contextKey), lang: a.lang, ...(tz ? { tz } : {}) };
    const payload: ClientToServerV3['set_start'] = a.source.kind === 'next'
      ? { ...base, from: { kind: 'next', planVersion: a.planVersion }, taps: tapsToWire(a.taps) }
      : { ...base, from: { kind: 'repeat', momentId: a.source.momentId }, ...(a.taps.length ? { taps: tapsToWire(a.taps) } : {}) };
    return { reqId, ack: await sendAcked(this.socket, 'set_start', payload, this.timeoutMs) };
  }

  playing(setId: string, startedAt: string) {
    return sendAcked(this.socket, 'set_playing', { v: 3, setId, startedAt }, this.timeoutMs);
  }

  /** `trackId`: the song this phone plays at `toIndex` (BE-417). */
  boundary(setId: string, toIndex: number, cause: BoundaryCause, trackId?: string | null) {
    return sendAcked(this.socket, 'set_boundary', { v: 3, setId, toIndex, cause, ...(trackId ? { trackId } : {}) }, this.timeoutMs);
  }

  /** `reqId`: the one of the same press sent before and never answered (MB-706). */
  steer(setId: string, dir: -1 | 1, msToTrackEnd: number, reqId: string = newId()) {
    return sendAcked(this.socket, 'steer_set', { v: 3, setId, dir: dir < 0 ? 'softer' : 'livelier', reqId, msToTrackEnd }, this.timeoutMs);
  }

  end(setId: string, reason: SetEndReasonPhone, at?: string) {
    return sendAcked(this.socket, 'set_end', { v: 3, setId, reason, ...(at ? { at } : {}) }, this.timeoutMs);
  }

  playback(setId: string, state: Playback, at: string) {
    this.socket.emit('set_playback', { v: 3, setId, state, at });
  }

  subscribe(h: SetHandlers): () => void {
    const pairs: Array<[string, (p?: any) => void]> = [
      ['playlist_building', (p) => { const reqId = num(p?.reqId); if (reqId !== null) h.building?.({ reqId, code: str(p?.code) }); }],
      ['playlist_ready', (p) => { const e = parseReady(p); if (e) h.ready?.(e); }],
      ['playlist_error', (p) => { const reqId = num(p?.reqId); if (reqId !== null) h.error?.({ reqId, reason: str(p?.reason), retryAfterSec: num(p?.retryAfterSec) }); }],
      ['set_ended', (p) => { if (p?.v === 3) h.ended?.(p); }],
      ['offer_candidate', (p) => { if (p?.v === 3) h.offerCandidate?.(p); }],
      ['offer_withdrawn', (p) => { if (p?.v === 3) h.offerWithdrawn?.(p); }],
      ['offer_answered', (p) => { if (p?.v === 3) h.offerAnswered?.(p); }],
      ['body_state', (p) => { if (p?.v === 3) h.bodyState?.(p); }],
      ['set_tail', (p) => { const setId = str(p?.setId); const tail = tailOf(p); if (p?.v === 3 && setId && tail) h.tail?.({ setId, tail }); }],
      ['consent_withdrawn', (p) => { if (p?.v === 3) h.consentWithdrawn?.(p); }],
      ['auth_revoked', (p) => { if (p?.v === 3) h.authRevoked?.(p); }],
      ['wire_error', (p) => { const event = str(p?.event); const code = str(p?.code); if (p?.v === 3 && event && code) h.refused?.({ event, code }); }],
      // RA-5, RA-6: socket.io's own connection events (a reconnect after a drop fires 'connect' again).
      ['connect', () => { h.connected?.(); }],
      ['disconnect', () => { h.disconnected?.(); }],
    ];
    for (const [e, cb] of pairs) this.socket.on(e, cb);
    return () => { for (const [e, cb] of pairs) this.socket.off(e, cb); };
  }
}

/** H-01 / H-02 / H-03: the next set's draft (server side, OPEN-24) and a set's state after a reconnect. */
export class PlanApi {
  constructor(private readonly http: HttpPort) {}

  get(): Promise<HttpResult<NextPlan>> {
    return this.http.request<NextPlan>('GET', '/api/plan/next');
  }

  put(p: NextPlan): Promise<HttpResult<NextPlan>> {
    const { planVersion, ...body } = p;
    return this.http.request<NextPlan>('PUT', '/api/plan/next', body, { 'If-Match': String(planVersion) });
  }

  set(setId: string): Promise<HttpResult<SetState>> {
    return this.http.request<SetState>('GET', `/api/sets/${encodeURIComponent(setId)}`);
  }
}
