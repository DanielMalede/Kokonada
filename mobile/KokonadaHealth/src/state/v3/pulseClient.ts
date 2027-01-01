// The Body screen's one read (http.md H-26, DEC-207, DEC-211): the body-state word as an estimate with its source,
// and the resting heart rate with its source (Garmin Connect appears only here, for display).
import type { PulseStateV3 } from '../../net/wire';
import type { HttpPort, HttpResult } from '../../app/ports/http';

export class PulseClient {
  constructor(private readonly http: HttpPort) {}

  state(): Promise<HttpResult<PulseStateV3>> {
    return this.http.request<PulseStateV3>('GET', '/api/pulse/state');
  }
}
