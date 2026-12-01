// C-P4-2 wiring (B2 P4 charter §2): the REAL playbackServices graph. A playlist_ready the conductor loads
// replaces setAimsStore with that set's aims; a set with no aims (a fallback path, or a payload from before
// C-P4-1) clears them; Spotify disconnect (the conductor's clear(), profileServices' clearQueue) clears them.
// Only the socket factory is the stateful fake.
export {};

import { FakeSocketServer } from '../../../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../../../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };
const TRACKS = [{ id: 'e1', uri: 'spotify:track:e1', title: 't', artist: 'a', receipt: null, recordingKey: null }];
const AIMS = { shapedByReadings: false, energyCeiling: 0.7, tempoBand: null, cadenceLocked: false, activityDriven: false, confidenceWord: null, liveSource: null };

describe('playbackServices — setAimsStore follows the set the conductor loads', () => {
  it('a set with aims fills it; a set without aims clears it; Spotify disconnect clears it', async () => {
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const { authSession } = require('../../../auth/session');
    const { kokoSocket, orchestrator } = require('../playbackServices');
    const { setAimsStore } = require('../setAimsStore');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    kokoSocket.connect();
    mockServer.flush();

    const r1 = kokoSocket.requestPlaylist();
    mockServer.send('playlist_ready', { trigger: 'emotion', reqId: r1, tracks: TRACKS, aims: AIMS });
    mockServer.deliver();
    await settle();
    expect(setAimsStore.getState().aims).toEqual(AIMS);

    const r2 = kokoSocket.requestPlaylist();
    mockServer.send('playlist_ready', { trigger: 'emotion', reqId: r2, tracks: TRACKS });
    mockServer.deliver();
    await settle();
    expect(setAimsStore.getState().aims).toBeNull();

    const r3 = kokoSocket.requestPlaylist();
    mockServer.send('playlist_ready', { trigger: 'emotion', reqId: r3, tracks: TRACKS, aims: AIMS });
    mockServer.deliver();
    await settle();
    expect(setAimsStore.getState().aims).toEqual(AIMS); // control before the clear
    orchestrator.clear();
    expect(setAimsStore.getState().aims).toBeNull();

    orchestrator.resume();
    kokoSocket.disconnect();
  });
});
