// The WARM lane holds live, ephemeral device state — the current heart rate, the
// socket connection status, biometric source, and OS permission grants. It is
// NEVER persisted (raw biometrics stay in memory and die with the process — the
// zero-knowledge posture). Its hardest job is Background Permission Revocation:
// the user suspends the app, revokes Bluetooth/Health in OS settings, and
// foregrounds — the severed biometric pipeline must transition cleanly, not crash.

import { createWarmStore } from '../warmStore';

describe('warmStore — live HR (ephemeral)', () => {
  it('accepts a physiologically plausible HR', () => {
    const s = createWarmStore();
    s.getState().setLiveHr(72);
    expect(s.getState().liveHr).toBe(72);
  });

  it('rejects implausible HR values (keeps the last good value)', () => {
    const s = createWarmStore();
    s.getState().setLiveHr(70);
    for (const bad of [0, -5, 260, NaN, Infinity, 500]) s.getState().setLiveHr(bad as number);
    expect(s.getState().liveHr).toBe(70);
  });

  it('starts with no HR and disconnected', () => {
    const s = createWarmStore();
    expect(s.getState().liveHr).toBeNull();
    expect(s.getState().connection).toBe('disconnected');
    expect(s.getState().biometricSource).toBe('none');
  });
});

describe('warmStore — connection status', () => {
  it('tracks connection transitions independently of biometrics', () => {
    const s = createWarmStore();
    s.getState().setConnection('connecting');
    expect(s.getState().connection).toBe('connecting');
    s.getState().setConnection('connected');
    expect(s.getState().connection).toBe('connected');
  });
});

describe('warmStore — Background Permission Revocation (attack #7)', () => {
  it('severs the biometric pipeline cleanly when a permission is revoked', () => {
    const s = createWarmStore();
    s.getState().setConnection('connected'); // the Kokonada server socket is up
    s.getState().setPermissions({ bluetooth: 'granted', health: 'granted' });
    s.getState().setBiometricSource('ble');
    s.getState().setLiveHr(88);

    // user revoked Bluetooth in OS settings while backgrounded; foreground reconciles
    s.getState().setPermissions({ bluetooth: 'denied', health: 'granted' });

    expect(s.getState().biometricSource).toBe('none'); // pipeline severed
    expect(s.getState().liveHr).toBeNull();            // stale HR dropped, not served
    // the SERVER socket is an independent lane — killing Bluetooth must not fake a
    // socket disconnect (S12-1)
    expect(s.getState().connection).toBe('connected');
  });

  it('does not crash and stays usable when BOTH permissions are revoked', () => {
    const s = createWarmStore();
    s.getState().setPermissions({ bluetooth: 'granted', health: 'granted' });
    s.getState().setLiveHr(90);
    expect(() => s.getState().setPermissions({ bluetooth: 'denied', health: 'denied' })).not.toThrow();
    expect(s.getState().liveHr).toBeNull();
    expect(s.getState().biometricSource).toBe('none');
  });

  it('re-granting a permission does NOT resurrect the stale pre-revocation HR', () => {
    const s = createWarmStore();
    s.getState().setPermissions({ bluetooth: 'granted', health: 'granted' });
    s.getState().setLiveHr(100);
    s.getState().setPermissions({ bluetooth: 'denied', health: 'granted' });
    s.getState().setPermissions({ bluetooth: 'granted', health: 'granted' }); // re-granted
    expect(s.getState().liveHr).toBeNull(); // must come from a fresh reading, not memory
  });
});

describe('warmStore — never persisted / logout', () => {
  it('exposes no serialize/persist surface (biometrics must not reach disk)', () => {
    const s = createWarmStore();
    const api = s.getState() as Record<string, unknown>;
    expect(api.serialize).toBeUndefined();
    expect(api.persist).toBeUndefined();
    expect(api.toJSON).toBeUndefined();
  });

  it('reset() returns to a cold, biometric-free baseline (logout)', () => {
    const s = createWarmStore();
    s.getState().setLiveHr(77);
    s.getState().setConnection('connected');
    s.getState().setBiometricSource('health-connect');
    s.getState().reset();
    expect(s.getState().liveHr).toBeNull();
    expect(s.getState().connection).toBe('disconnected');
    expect(s.getState().biometricSource).toBe('none');
  });
});

// C5 (docs/design-v2/pages/B1/P1/charter.md:290): the socket's cause (C4) is passed through to the
// warm lane next to the status. It is set only while down; a reset or any other status clears it.
describe('warmStore — the connection cause (C5)', () => {
  it('starts with no cause; a down status keeps the cause it came with', () => {
    const s = createWarmStore();
    expect(s.getState().connectionCause).toBeNull();
    s.getState().setConnection('disconnected', 'refused');
    expect(s.getState()).toMatchObject({ connection: 'disconnected', connectionCause: 'refused' });
    s.getState().setConnection('disconnected', 'storm');
    expect(s.getState().connectionCause).toBe('storm');
    s.getState().setConnection('disconnected');
    expect(s.getState().connectionCause).toBeNull();
  });

  it('connecting and connected carry no cause, and reset clears it', () => {
    const s = createWarmStore();
    s.getState().setConnection('disconnected', 'network');
    s.getState().setConnection('connecting', 'network');
    expect(s.getState().connectionCause).toBeNull();
    s.getState().setConnection('disconnected', 'network');
    s.getState().setConnection('connected');
    expect(s.getState().connectionCause).toBeNull();
    s.getState().setConnection('disconnected', 'refused');
    s.getState().reset();
    expect(s.getState()).toMatchObject({ connection: 'disconnected', connectionCause: null });
  });
});

// RA-62 (C-P2-4): the reading carries a monotonic `liveHrAt`; presence uses the DEC-087 limit; a stale
// value is read as null. The limit is one constant, read by P2 and P7.
import { freshLiveHr } from '../../../health/liveHrLimits';
import { LIVE_HR_MAX_AGE_MS } from '../../../health/liveHrLimits';

describe('warmStore — liveHrAt and freshness (RA-62)', () => {
  it('a plausible reading stamps liveHrAt from the monotonic clock; an implausible one does not', () => {
    let t = 1_000;
    const s = createWarmStore({ now: () => t });
    s.getState().setLiveHr(70);
    expect(s.getState().liveHrAt).toBe(1_000);
    t = 2_000;
    s.getState().setLiveHr(500);
    expect(s.getState().liveHrAt).toBe(1_000);
  });

  it('freshLiveHr: the value within the limit, null past it, null with no stamp', () => {
    const s = createWarmStore({ now: () => 0 });
    expect(freshLiveHr(s.getState(), 0)).toBeNull();
    s.getState().setLiveHr(66);
    expect(freshLiveHr(s.getState(), LIVE_HR_MAX_AGE_MS)).toBe(66);
    expect(freshLiveHr(s.getState(), LIVE_HR_MAX_AGE_MS + 1)).toBeNull();
    expect(freshLiveHr(s.getState(), -1)).toBeNull(); // a clock behind the stamp is not fresh
  });

  it('clearLiveHr drops the value and its stamp (the feed\'s onError)', () => {
    const s = createWarmStore({ now: () => 5 });
    s.getState().setLiveHr(80);
    s.getState().clearLiveHr();
    expect(s.getState().liveHr).toBeNull();
    expect(s.getState().liveHrAt).toBeNull();
  });

  it('a severing permission set and reset() clear the stamp too', () => {
    const s = createWarmStore({ now: () => 5 });
    s.getState().setPermissions({ bluetooth: 'granted', health: 'granted' });
    s.getState().setLiveHr(80);
    s.getState().setPermissions({ bluetooth: 'denied', health: 'granted' });
    expect(s.getState().liveHrAt).toBeNull();
    s.getState().setPermissions({ bluetooth: 'granted', health: 'granted' });
    s.getState().setLiveHr(81);
    s.getState().reset();
    expect(s.getState().liveHrAt).toBeNull();
  });

  it('the limit is a positive finite number of milliseconds', () => {
    expect(Number.isFinite(LIVE_HR_MAX_AGE_MS) && LIVE_HR_MAX_AGE_MS > 0).toBe(true);
  });
});

// QA-043 (scoped tsc): the warm lane sits under the Stage 0 trees' closure, and src/health/ is a boundary
// of it, so the warm store holds the stamp and imports nothing from src/health; the freshness read lives
// with the limit, in src/health/liveHrLimits.ts.
describe('warmStore — no import from src/health (QA-043 boundary)', () => {
  it('warmStore.ts has no import or require of a health module', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const fs = require('fs') as typeof import('fs');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const path = require('path') as typeof import('path');
    const src = fs.readFileSync(path.resolve(__dirname, '..', 'warmStore.ts'), 'utf8');
    expect(src).not.toMatch(/from\s+['"][./]*health\/|require\(\s*['"][./]*health\//);
  });
});
