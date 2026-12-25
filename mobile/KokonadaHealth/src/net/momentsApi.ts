// Moments over HTTP (http.md H-04…H-08). A note moment carries taps and a closed context key only — journal
// words never leave the phone (DEC-215, R-23). Writes the outbox may repeat carry a client id or an
// Idempotency-Key.
import type {
  ContextKey, DeleteMomentQuery, MomentDetail, MomentsPage, MomentTrackTitle, MomentTracksPage, PostMomentResponse, PutAnswersBody, PutAnswersResponse, SentenceReportBody, Tap,
} from './wire';
import type { HttpPort, HttpResult } from '../app/ports/http';
import { newId } from '../app/ids';
import { tapsToWire } from '../state/v3/plate';
import { admitContextKey, admitTimeZone } from './closedValues';
import { artUrlOf } from './playlistReady';

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const count = (x: unknown): number | null => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : null);

/** One track of H-12, read field by field: a string title, string artists, a Spotify cover URL or null, nothing else kept. */
function titleOf(raw: unknown): MomentTrackTitle | null {
  if (!isObj(raw) || typeof raw.id !== 'string') return null;
  return {
    id: raw.id,
    title: typeof raw.title === 'string' && raw.title.length > 0 ? raw.title : null,
    artists: Array.isArray(raw.artists) ? raw.artists.filter((a): a is string => typeof a === 'string' && a.length > 0) : [],
    uri: typeof raw.uri === 'string' && /^spotify:track:[A-Za-z0-9]{22}$/.test(raw.uri) ? raw.uri : null,
    art: artUrlOf(raw.art),
  };
}

function pageOf(raw: unknown): MomentTracksPage | null {
  if (!isObj(raw) || !Array.isArray(raw.tracks)) return null;
  const total = count(raw.total);
  const offset = count(raw.offset);
  if (total === null || offset === null) return null;
  const sec = count(raw.retryAfterSec);
  return {
    tracks: raw.tracks.map(titleOf).filter((t): t is MomentTrackTitle => t !== null),
    total,
    offset,
    next: count(raw.next),
    complete: raw.complete === true,
    retryAfterSec: sec,
    tracksExpired: raw.tracksExpired === true,
  };
}

export class MomentsApi {
  constructor(private readonly http: HttpPort, private readonly now: () => Date = () => new Date()) {}

  /** `clientAt` and `tz`: when the person saved it and the zone the phone was in then (RA-10: a note uploaded later keeps its own). */
  saveNote(m: { taps: readonly Tap[]; contextKey: ContextKey | null; clientId?: string; clientAt?: string; tz?: string | null }): Promise<HttpResult<PostMomentResponse>> {
    const tz = admitTimeZone(m.tz);
    const body = { clientId: m.clientId ?? newId(), clientAt: m.clientAt ?? this.now().toISOString(), taps: tapsToWire(m.taps), contextKey: admitContextKey(m.contextKey), ...(tz ? { tz } : {}) };
    return this.http.request<PostMomentResponse>('POST', '/api/moments', body);
  }

  list(before?: string, limit = 30): Promise<HttpResult<MomentsPage>> {
    const q = `limit=${limit}${before ? `&before=${encodeURIComponent(before)}` : ''}`;
    return this.http.request<MomentsPage>('GET', `/api/moments?${q}`);
  }

  get(momentId: string): Promise<HttpResult<MomentDetail>> {
    return this.http.request<MomentDetail>('GET', `/api/moments/${encodeURIComponent(momentId)}`);
  }

  /** H-12: the titles of what played, for this sheet only (BE-722). A page of 20 by default; `offset` asks for the next. */
  async tracks(momentId: string, offset = 0, limit = 20): Promise<HttpResult<MomentTracksPage>> {
    const r = await this.http.request<unknown>('GET', `/api/moments/${encodeURIComponent(momentId)}/tracks?offset=${offset}&limit=${limit}`);
    if (!r.ok) return r;
    const data = pageOf(r.data);
    return data ? { ok: true, status: r.status, data } : { ok: false, status: r.status, code: 'BAD_RESPONSE', error: 'BAD_RESPONSE' };
  }

  putAnswers(momentId: string, body: PutAnswersBody): Promise<HttpResult<PutAnswersResponse>> {
    return this.http.request<PutAnswersResponse>('PUT', `/api/moments/${encodeURIComponent(momentId)}/answers`, body, { 'Idempotency-Key': newId() });
  }

  /** H-13 (BE-843): reports a sentence of the moment by its key; only the three closed fields are sent, never its text. */
  report(momentId: string, b: SentenceReportBody): Promise<HttpResult<Record<string, never>>> {
    const body = { sentenceKey: b.sentenceKey, reason: b.reason, lang: b.lang };
    return this.http.request<Record<string, never>>('POST', `/api/moments/${encodeURIComponent(momentId)}/report`, body);
  }

  /** H-08: `forget` defaults to true ("גם לשכוח ממנו?" is ticked by default). 204 also when not found. */
  remove(momentId: string, q: DeleteMomentQuery = {}): Promise<HttpResult<null>> {
    const forget = q.forget ?? true;
    return this.http.request<null>('DELETE', `/api/moments/${encodeURIComponent(momentId)}?forget=${forget}`);
  }

  /** H-61: H-08 for a note whose moment id never reached the phone. 204 also when there is no such note, and no tombstone. */
  removeByClient(clientId: string, q: DeleteMomentQuery = {}): Promise<HttpResult<null>> {
    return this.http.request<null>('DELETE', `/api/moments/by-client/${encodeURIComponent(clientId)}?forget=${q.forget ?? true}`);
  }
}
