// RA-117 · QA-174 (B1 P1 brief, RED-FIRST TESTS item 6; charter §2 C2): a refresh the server refuses
// mid-session starts the teardown, once, as sessionEnded; the teardown's own clear() never starts a second
// one. RED at de19f3f: nothing in src subscribes to AuthSession (MB-226). (R2) The subscription lives in C2's
// ignition, so the `bindSessionEnd` binding adapts to it: it is exported by prodBootstrap, and its signal is
// the boot machine's ENDED{reason, epoch}, which maps to SESSION_DEAD and then to the teardown.
export {};

jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 31 },
  PermissionsAndroid: { PERMISSIONS: {}, RESULTS: {}, check: jest.fn(async () => false), requestMultiple: jest.fn() },
}));
jest.mock('../experience/playback/playbackServices', () => ({
  player: { connect: jest.fn(async () => true) },
  playbackSocket: { ensureConnected: jest.fn() },
  orchestrator: { resume: jest.fn() },
  kokoSocket: { replaceFor: jest.fn() },
}));
jest.mock('../storage/secureStoreFactory', () => ({
  createSecureStore: jest.fn(async () => { throw new Error('no native MMKV in jest'); }),
}));
jest.mock('../health/healthSync', () => ({ syncMedicalProfile: jest.fn(async () => ({ synced: false })) }));
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => true),
  getGrantedPermissions: jest.fn(async () => []),
  requestPermission: jest.fn(),
  readRecords: jest.fn(async () => ({ records: [] })),
}));

import { AuthSession } from '../auth/authSession';
import { bindSessionEnd, startAppLocalFirst } from '../prodBootstrap';

const UID = 'c1'.repeat(12);

describe('shadow · RA-117 · the shell owns the end signal', () => {
  it('dead → one teardown as sessionEnded; cleared → none; unbinding stops delivery', async () => {
    const session = new AuthSession({
      loadTokens: async () => null,
      saveTokens: async () => {},
      clearTokens: async () => {},
      refreshEndpoint: async () => ({ kind: 'dead' }),
    });
    await session.setSession({ access: 'a1', refresh: 'r1' });
    const startTeardown = jest.fn();
    const unbind = bindSessionEnd(session, startTeardown);
    await session.refresh();
    expect(startTeardown).toHaveBeenCalledTimes(1);
    expect(startTeardown).toHaveBeenCalledWith(expect.objectContaining({ reason: 'sessionEnded' }));
    await session.setSession({ access: 'a2', refresh: 'r2' });
    await session.clear(); // the teardown's own credential clear
    expect(startTeardown).toHaveBeenCalledTimes(1);
    unbind();
    await session.setSession({ access: 'a3', refresh: 'r3' });
    await session.refresh();
    expect(startTeardown).toHaveBeenCalledTimes(1);
  });

  it('the signal names the session that ended, never the next one', async () => {
    const session = new AuthSession({
      loadTokens: async () => null,
      saveTokens: async () => {},
      clearTokens: async () => {},
      refreshEndpoint: async () => ({ kind: 'dead' }),
    });
    await session.setSession({ v: 2, access: 'a1', refresh: 'r1', uid: UID });
    const held = session.sessionEpoch();
    const startTeardown = jest.fn();
    bindSessionEnd(session, startTeardown);
    await session.refresh();
    expect(startTeardown.mock.calls).toEqual([[{ type: 'ENDED', reason: 'sessionEnded', epoch: held }]]);
  });

  it('the production ignition makes exactly one subscription to authSession, however often it is started', async () => {
    const { authSession } = require('../auth/session');
    const subscribe = jest.spyOn(authSession, 'subscribe');
    const deps = { dispatch: jest.fn(), policy: { serverVersion: jest.fn() }, onboardingSeen: () => false };
    const first = await startAppLocalFirst(deps);
    await startAppLocalFirst(deps);
    await first.network;
    expect(subscribe).toHaveBeenCalledTimes(1);
    first.dispose();
  });
});
