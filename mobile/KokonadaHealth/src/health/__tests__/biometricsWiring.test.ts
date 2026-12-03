// Suspect #3 (QA4 — Biometric Validation): warmStore.setLiveHr had NO production
// caller. The BLE / Health-Connect stream POSTed HR to the backend but never fed the
// warm lane, so PulseScreen rendered a liveHr that nothing on-device ever set. This
// wiring is the missing feeder: it bridges the live HR stream → warm store, and is
// additive — the existing pushLiveHr(backend) path inside startLiveHr is untouched.

import { startBiometrics, clearBiometricFeed, heartOneShot } from '../biometricsWiring';
import { createWarmStore } from '../../state/warm/warmStore';
import type { LiveHrSession } from '../liveHr';
import type { LiveHrCallbacks } from '../bleHeartRate';

function fakeStart(mode: LiveHrSession['mode'], emit: (cb: LiveHrCallbacks) => void) {
  return async (cb: LiveHrCallbacks): Promise<LiveHrSession> => {
    emit(cb);
    return { mode, stop: jest.fn(), demandChanged: jest.fn(), pushRefused: () => false };
  };
}

describe('startBiometrics — feed the warm lane (Suspect #3)', () => {
  it('routes each plausible HR reading into warmStore.liveHr', async () => {
    const warm = createWarmStore();
    await startBiometrics({ warm, start: fakeStart('ble', (cb) => { cb.onHr?.(72); cb.onHr?.(81); }) });
    expect(warm.getState().liveHr).toBe(81);
  });

  it('marks the biometric source from the active tier (ble)', async () => {
    const warm = createWarmStore();
    await startBiometrics({ warm, start: fakeStart('ble', () => {}) });
    expect(warm.getState().biometricSource).toBe('ble');
  });

  it('maps the rest-fallback tier to health-connect', async () => {
    const warm = createWarmStore();
    await startBiometrics({ warm, start: fakeStart('rest-fallback', () => {}) });
    expect(warm.getState().biometricSource).toBe('health-connect');
  });

  it('respects the warm plausibility gate (an absurd HR never lands)', async () => {
    const warm = createWarmStore();
    await startBiometrics({ warm, start: fakeStart('ble', (cb) => { cb.onHr?.(9999); }) });
    expect(warm.getState().liveHr).toBeNull();
  });

  it('never throws into bootstrap when the stream fails to start', async () => {
    const warm = createWarmStore();
    const boom = async () => { throw new Error('no bluetooth'); };
    await expect(startBiometrics({ warm, start: boom })).resolves.toBeNull();
    expect(warm.getState().biometricSource).toBe('none');
  });
});

// H2: the health lane tears the feed down on withdrawal / Disconnect / logout. Readings that
// arrive after that — or a start that only resolves after it — must never repopulate the warm
// lane (the next account on the phone would otherwise see the previous account's heart rate).
describe('startBiometrics — isActive guard (H2 teardown)', () => {
  it('drops a reading that arrives after the lane went inactive', async () => {
    const warm = createWarmStore();
    let active = true;
    let emit!: (hr: number) => void;
    await startBiometrics({
      warm,
      isActive: () => active,
      start: fakeStart('ble', (cb) => { emit = (hr) => cb.onHr?.(hr); }),
    });
    emit(72);
    expect(warm.getState().liveHr).toBe(72);
    active = false;
    emit(95);
    expect(warm.getState().liveHr).toBe(72); // the late reading never lands
  });

  it('a start that resolves after teardown is stopped at once and never sets a source', async () => {
    const warm = createWarmStore();
    let active = true;
    let resolveStart!: (s: LiveHrSession) => void;
    const session: LiveHrSession = { mode: 'ble', stop: jest.fn(), demandChanged: jest.fn(), pushRefused: () => false };
    const pending = startBiometrics({
      warm,
      isActive: () => active,
      start: () => new Promise<LiveHrSession>((r) => { resolveStart = r; }),
    });
    active = false; // torn down while the start was in flight
    resolveStart(session);
    await expect(pending).resolves.toBeNull();
    expect(session.stop).toHaveBeenCalledTimes(1);
    expect(warm.getState().biometricSource).toBe('none');
  });
});

describe('clearBiometricFeed — the lane-teardown wipe (S12-1 safe)', () => {
  it('clears liveHr and the source but leaves the server connection and the permissions alone', () => {
    const warm = createWarmStore();
    warm.getState().setConnection('connected');
    warm.getState().setPermissions({ bluetooth: 'granted', health: 'granted' });
    warm.getState().setBiometricSource('ble');
    warm.getState().setLiveHr(72);

    clearBiometricFeed(warm);

    const s = warm.getState();
    expect(s.liveHr).toBeNull();
    expect(s.biometricSource).toBe('none');
    expect(s.connection).toBe('connected');
    expect(s.permissions).toEqual({ bluetooth: 'granted', health: 'granted' });
  });
});

// C-P2-4 (item 124), RA-62: the wiring hands the lane's push demand and its two outcomes to the feed,
// clears the reading and its stamp on the feed's onError, and builds the heart press's one-shot from
// the warm lane's fresh reading.
describe('startBiometrics — the push demand and the feed outcomes (C-P2-4)', () => {
  it('passes the push demand and the refused / consent-closed outcomes to the feed start', async () => {
    const warm = createWarmStore();
    const pushDemand = jest.fn(() => true);
    const onConsentClosed = jest.fn();
    const onPushRefused = jest.fn();
    const start = jest.fn(async (_cb: LiveHrCallbacks, o: any) => {
      expect(o.pushDemand()).toBe(true);
      o.onConsentClosed();
      o.onPushRefused();
      return { mode: 'ble' as const, stop: jest.fn(), demandChanged: jest.fn(), pushRefused: () => false };
    });
    await startBiometrics({ warm, start, pushDemand, onConsentClosed, onPushRefused });
    expect(start).toHaveBeenCalledTimes(1);
    expect(onConsentClosed).toHaveBeenCalledTimes(1);
    expect(onPushRefused).toHaveBeenCalledTimes(1);
  });

  it('with no demand wired, the feed is told the demand is off', async () => {
    const warm = createWarmStore();
    let seen: boolean | null = null;
    await startBiometrics({ warm, start: async (_cb, o: any) => { seen = o.pushDemand(); return { mode: 'ble', stop: jest.fn(), demandChanged: jest.fn(), pushRefused: () => false }; } });
    expect(seen).toBe(false);
  });

  it("the feed's onError clears the reading and its stamp (RA-62)", async () => {
    const warm = createWarmStore({ now: () => 10 });
    let fail!: () => void;
    await startBiometrics({ warm, start: fakeStart('ble', (cb) => { cb.onHr?.(72); fail = () => cb.onError?.(new Error('link lost')); }) });
    expect(warm.getState().liveHrAt).toBe(10);
    fail();
    expect(warm.getState().liveHr).toBeNull();
    expect(warm.getState().liveHrAt).toBeNull();
  });

  it('clearBiometricFeed clears the stamp too', () => {
    const warm = createWarmStore({ now: () => 3 });
    warm.getState().setLiveHr(72);
    clearBiometricFeed(warm);
    expect(warm.getState().liveHrAt).toBeNull();
  });
});

describe('heartOneShot — the strap reading is the warm lane\'s fresh one (C-P2-4, RA-62)', () => {
  it('a fresh reading is returned and Health Connect is not read', async () => {
    let t = 1_000;
    const warm = createWarmStore({ now: () => t });
    warm.getState().setLiveHr(70);
    const latestHeartRate = jest.fn();
    await expect(heartOneShot(warm, { monotonic: () => t, allowed: () => true, hc: { latestHeartRate } })).resolves.toBe(70);
    expect(latestHeartRate).not.toHaveBeenCalled();
  });

  it('a stale reading is no strap value: Health Connect is asked instead', async () => {
    const warm = createWarmStore({ now: () => 0 });
    warm.getState().setLiveHr(70);
    const latestHeartRate = jest.fn(async () => null);
    await expect(heartOneShot(warm, { monotonic: () => 10 * 60_000, allowed: () => true, hc: { latestHeartRate } })).resolves.toBeNull();
    expect(latestHeartRate).toHaveBeenCalledTimes(1);
  });
});
