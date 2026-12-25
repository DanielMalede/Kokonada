// The card surface of the heart-rate offers (DEC-210; socket.md S-10, S-11; http.md H-22). JS reports only the
// `card` surface; the notification and lock surfaces are the native layer's (H-20/H-21, one writer per surface).
// The server counts and caps; this client sends and returns what the server said.
import type { AckSocket } from './setClient';
import { sendAcked } from './setClient';
import type { Features } from './wire';
import type { HttpPort, HttpResult } from '../app/ports/http';
import { newId } from '../app/ids';
import { ACK_TIMEOUT_MS } from '../app/params';

export class OfferClient {
  constructor(private readonly socket: AckSocket, private readonly http: HttpPort, private readonly timeoutMs = ACK_TIMEOUT_MS) {}

  shown(setId: string, offerId: string) {
    return sendAcked(this.socket, 'offer_shown', { v: 3, setId, offerId, surface: 'card' }, this.timeoutMs);
  }

  /** `msToTrackEnd`: what is left of the song, so the server can say on which song the change lands (MB-795). */
  answer(setId: string, offerId: string, accept: boolean, msToTrackEnd: number) {
    return sendAcked(this.socket, 'offer_answer', { v: 3, setId, offerId, accept, surface: 'card', idemKey: newId(), msToTrackEnd }, this.timeoutMs);
  }

  /** H-22: fails closed — anything but a clear `true` means the offer path stays off and its copy hidden. `unread`: called with the answer that was not one. */
  async features(unread?: (r: HttpResult<Features>) => void): Promise<Features> {
    const r = await this.http.request<Features>('GET', '/api/features');
    if (!r.ok) unread?.(r);
    return { hrOffers: r.ok && r.data?.hrOffers === true };
  }
}
