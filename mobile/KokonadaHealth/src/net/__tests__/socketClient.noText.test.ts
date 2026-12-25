// Owner ruling 2026-12-22 (round 4, item 4-1): the release build must not be able to send the user's
// typed words to the server. The v2 flow (compiled in as the sign-in fallback) used to put `textPrompt`
// on `emotion_update`; the server dropped it, but Google Play counts data that leaves the device as
// collected. Nothing the socket client emits may carry free text, whatever the intent supplies.

import { KokonadaSocket } from '../socketClient';
import type { SocketLike } from '../socketClient';

const CANARY = 'my private journal words 7f3a';
const ALLOWED_KEYS: Record<string, string[]> = {
  emotion_update: ['activity', 'taps'],
  request_playlist: ['reqId'],
  request_heart_playlist: ['heartRate', 'reqId'],
  live_mode: ['enabled'],
};

class FakeSocket implements SocketLike {
  handlers = new Map<string, Array<(p?: any) => void>>();
  emitted: Array<{ event: string; payload?: any }> = [];
  on(event: string, cb: (p?: any) => void) { this.handlers.set(event, [...(this.handlers.get(event) ?? []), cb]); }
  off(event: string, cb: (p?: any) => void) { this.handlers.set(event, (this.handlers.get(event) ?? []).filter((h) => h !== cb)); }
  emit(event: string, payload?: any) { this.emitted.push({ event, payload }); }
  connect() { this.fire('connect'); }
  disconnect() {}
  fire(event: string, payload?: any) { (this.handlers.get(event) ?? []).slice().forEach((cb) => cb(payload)); }
}

function drive(intent: () => any) {
  const sockets: FakeSocket[] = [];
  const client = new KokonadaSocket({
    createSocket: () => { const s = new FakeSocket(); sockets.push(s); return s; },
    getAccessToken: () => 'access-1',
    refreshToken: async () => 'access-2',
    getEmotionIntent: intent as any,
    getLiveMode: () => true,
    onPlaylist: jest.fn(),
    onLoggedOut: jest.fn(),
  } as any);
  client.connect();            // the connect-time re-hydration
  client.requestPlaylist();
  client.requestHeartPlaylist(72);
  client.syncLiveMode();
  sockets[0].fire('disconnect', 'transport close');
  sockets[0].fire('connect');  // a reconnect re-hydrates the intent again
  return sockets.flatMap((s) => s.emitted);
}

describe('KokonadaSocket never puts typed text on the wire (DEC-215 line, v2 client)', () => {
  it('emotion_update carries taps and activity only, even when the intent supplies a prompt', () => {
    const emitted = drive(() => ({ taps: [{ x: 0.1, y: 0.2 }], textPrompt: CANARY, freeText: CANARY, activity: 'running' }));
    const updates = emitted.filter((e) => e.event === 'emotion_update');
    expect(updates.length).toBeGreaterThanOrEqual(2);
    for (const u of updates) {
      expect(Object.keys(u.payload).sort()).toEqual(['activity', 'taps']);
      expect(u.payload).not.toHaveProperty('textPrompt');
    }
  });

  it('no emitted payload, on any event, contains the typed words or a key outside the closed set', () => {
    const emitted = drive(() => ({ taps: [], textPrompt: CANARY, activity: null }));
    expect(emitted.length).toBeGreaterThan(4);
    for (const e of emitted) {
      expect(JSON.stringify(e.payload ?? null)).not.toContain(CANARY);
      const allowed = ALLOWED_KEYS[e.event];
      expect(allowed).toBeDefined();
      for (const k of Object.keys(e.payload ?? {})) expect(allowed).toContain(k);
    }
  });
});
