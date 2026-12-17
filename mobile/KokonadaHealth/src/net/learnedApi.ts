// "מה Kokonada למדה" over HTTP (http.md H-09…H-11; DEC-213, ADR-0019). The server sends facets with a copy key
// and counts; the sentence is the app's (catalog), never the server's.
import type { Learned } from './wire';
import type { HttpPort, HttpResult } from '../app/ports/http';
import { newId } from '../app/ports/http';

export class LearnedApi {
  constructor(private readonly http: HttpPort) {}

  get(): Promise<HttpResult<Learned>> {
    return this.http.request<Learned>('GET', '/api/learned');
  }

  /** H-10 "לשכוח שורה": every row of that facet (OPEN-03). */
  forget(facetKey: string): Promise<HttpResult<null>> {
    return this.http.request<null>('DELETE', `/api/learned/facets/${encodeURIComponent(facetKey)}`);
  }

  /** H-11: all the user's learning rows; the moments stay. */
  reset(): Promise<HttpResult<null>> {
    return this.http.request<null>('POST', '/api/learned/reset', {}, { 'Idempotency-Key': newId() });
  }
}
