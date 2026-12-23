// Moments over HTTP (http.md H-04…H-08). A note moment carries taps and a closed context key only — journal
// words never leave the phone (DEC-215, R-23). Writes the outbox may repeat carry a client id or an
// Idempotency-Key.
import type {
  ContextKey, DeleteMomentQuery, MomentDetail, MomentsPage, PostMomentResponse, PutAnswersBody, PutAnswersResponse, Tap,
} from './wire';
import type { HttpPort, HttpResult } from '../app/ports/http';
import { newId } from '../app/ids';
import { tapsToWire } from '../state/v3/plate';
import { admitContextKey } from './closedValues';

export class MomentsApi {
  constructor(private readonly http: HttpPort, private readonly now: () => Date = () => new Date()) {}

  /** `clientAt`: when the person saved it (RA-10: a note uploaded later keeps its own time); default now. */
  saveNote(m: { taps: readonly Tap[]; contextKey: ContextKey | null; clientId?: string; clientAt?: string }): Promise<HttpResult<PostMomentResponse>> {
    const body = { clientId: m.clientId ?? newId(), clientAt: m.clientAt ?? this.now().toISOString(), taps: tapsToWire(m.taps), contextKey: admitContextKey(m.contextKey) };
    return this.http.request<PostMomentResponse>('POST', '/api/moments', body);
  }

  list(before?: string, limit = 30): Promise<HttpResult<MomentsPage>> {
    const q = `limit=${limit}${before ? `&before=${encodeURIComponent(before)}` : ''}`;
    return this.http.request<MomentsPage>('GET', `/api/moments?${q}`);
  }

  get(momentId: string): Promise<HttpResult<MomentDetail>> {
    return this.http.request<MomentDetail>('GET', `/api/moments/${encodeURIComponent(momentId)}`);
  }

  putAnswers(momentId: string, body: PutAnswersBody): Promise<HttpResult<PutAnswersResponse>> {
    return this.http.request<PutAnswersResponse>('PUT', `/api/moments/${encodeURIComponent(momentId)}/answers`, body, { 'Idempotency-Key': newId() });
  }

  /** H-08: `forget` defaults to true ("גם לשכוח ממנו?" is ticked by default). 204 also when not found. */
  remove(momentId: string, q: DeleteMomentQuery = {}): Promise<HttpResult<null>> {
    const forget = q.forget ?? true;
    return this.http.request<null>('DELETE', `/api/moments/${encodeURIComponent(momentId)}?forget=${forget}`);
  }
}
