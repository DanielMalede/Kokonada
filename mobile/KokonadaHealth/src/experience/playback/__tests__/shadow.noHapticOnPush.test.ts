// shadow.noHapticOnPush (B2 P3 charter §3 C-P3-2, RA-55; (R2, P2-I A) no haptic on any playlist_ready;
// RA-120 wiring; QA-070): onPlaylist fired fireHaptic('success') for every playlist_ready (playbackServices.ts
// :69 at 4bc06ef), Live pushes included. The commit haptic is SessionPort's, inside commit(). Drives the REAL
// wiring; only the socket factory is the Q3 fake. The resilience brief's proposed test (G1 B2 P3, round 1,
// §5), widened from the biometric push to every trigger (P2-I A).
export {};

import { FakeSocketServer } from '../../../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../../../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

describe('shadow · RA-55 · no playlist_ready vibrates the phone', () => {
  it('ten pushed biometric sets and an answered request, with no user input: 0 haptic triggers', async () => {
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const { Vibration } = require('react-native');
    const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    const fire = jest.spyOn(require('../../../design/haptics'), 'fireHaptic');
    const { authSession } = require('../../../auth/session');
    const { kokoSocket } = require('../playbackServices');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    kokoSocket.connect();
    mockServer.flush();
    expect(mockServer.latest().state).toBe('connected');
    vibrate.mockClear();
    fire.mockClear();

    for (let i = 0; i < 10; i += 1) {
      mockServer.send('playlist_ready', { trigger: 'biometric', mode: 'live', reqId: 0, buffered: true,
        tracks: [{ id: `b${i}`, uri: `spotify:track:b${i}`, title: 't', artist: 'a', receipt: null, recordingKey: null }] });
    }
    const reqId = kokoSocket.requestPlaylist();
    mockServer.send('playlist_ready', { trigger: 'emotion', reqId,
      tracks: [{ id: 'e1', uri: 'spotify:track:e1', title: 't', artist: 'a', receipt: null, recordingKey: null }] });
    const delivered = mockServer.deliver();
    await settle();

    expect(delivered.filter((p) => p.event === 'playlist_ready')).toHaveLength(11); // control
    expect(mockServer.dropped).toEqual([]);
    expect(fire).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();
    kokoSocket.disconnect();
  });
});
