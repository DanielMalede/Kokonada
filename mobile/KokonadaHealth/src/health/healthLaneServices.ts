import { Platform } from 'react-native';
import { initialize, getGrantedPermissions } from 'react-native-health-connect';
import { createHealthLane, type HealthLane } from './healthLane';
import { startBiometrics, clearBiometricFeed, heartOneShot } from './biometricsWiring';
import { fetchConsentStatus } from './consentApi';
import { clearWatchToken } from './liveHrClient';
import { liveHrSwitch } from './liveHrSwitch';
import { healthReadAllowed } from './healthReadGate';
import { readLatestHealthConnectSample } from './restFallback';
import { checkBlePermissions } from './blePermissions';
import * as Strap from '../native/strap';
import { getCurrentUserId } from '../auth/currentUser';
import { warmStore } from '../state/store';

// H2 — the production health lane and the handful of moments that drive it. The lane itself (the
// gate, the single session, the teardown order) is healthLane.ts; this file only binds it to the
// real device and names the triggers, so every caller goes through ONE singleton:
//
//   boot / sign-in ......... healthLane.evaluate({ allowStart: true })   (prodBootstrap)
//   a new wearable link .... onWearableLinked()                          (connectController)
//   back to the foreground . recheckHealthOnForeground() — stop only     (AppLifecycle, DT-H2-5 F1)
//   consent withdrawn ...... onConsentWithdrawn()                        (ProfileScreen)
//   Disconnect (live HR) ... onLiveHrDisconnected()                      (ProfileScreen)
//   logout / delete ........ stopLaneThenClearToken(...)                 (profileServices)

/**
 * This PHONE holds a Health Connect grant for Kokonada. Reads the OS grant table and never shows
 * UI; not Android, or any failure, reads as no link. The grant belongs to the phone, not to an
 * account, so on its own it is never the opt-in (review H2-C1) — see hasWearableOptIn.
 */
export async function hasHealthConnectLink(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    if (!(await initialize())) return false;
    const granted = await getGrantedPermissions();
    return Array.isArray(granted) && granted.length > 0;
  } catch {
    return false;
  }
}

/**
 * The wearable opt-in (compliance B5, review H2-C1): the signed-in ACCOUNT made an explicit wearable
 * link on THIS phone (the per-account marker, written only by onWearableLinked) AND the phone still
 * holds the Health Connect grant (it can be revoked in Settings). The marker is read first, so an
 * account that never linked here costs nothing at all: no Health Connect call, no network.
 */
export async function hasWearableOptIn(): Promise<boolean> {
  if (!liveHrSwitch.isLinkedHere()) return false;
  if (await hasHealthConnectLink()) return true;
  return strapCounts && hasPairedStrap();
}

/** MB-557: under the v3 app a strap paired in Android's own picker is a source of its own, without Health Connect. */
let strapCounts = false;
export function countPairedStrap(): void { strapCounts = true; }

const hasPairedStrap = async (): Promise<boolean> => (await Strap.associations().catch(() => [])).length > 0;

/** A strap is paired and Android lets the app read it. Only checks the permission; nothing here asks for it. */
export async function strapReady(): Promise<boolean> {
  return (await hasPairedStrap()) && checkBlePermissions();
}

/** How far back the number on the Body screen may come from; older than this it says there is no reading. */
const DISPLAY_WINDOW_MS = 24 * 3_600_000;
/** The newest Health Connect heart rate for this phone's own screens (never sent), behind the health-read gate. */
export const latestHealthConnectHr = (): Promise<{ bpm: number; at: number } | null> =>
  readLatestHealthConnectSample(new Date(), () => healthReadAllowed(getCurrentUserId(), 'healthConnect'), DISPLAY_WINDOW_MS);

/** The grant the server last named to this account (H-24): the history upload's mark belongs to it (MB-789). */
let lastGrant: { uid: string; id: string } | null = null;
export const currentGrantId = (uid: string): string | null => (lastGrant?.uid === uid ? lastGrant.id : null);

export const healthLane: HealthLane = createHealthLane({
  hasWearableOptIn,
  fetchConsentStatus: async () => {
    const uid = getCurrentUserId();
    const res = await fetchConsentStatus();
    // An answer that did not come says nothing of the grant.
    if (res.ok && uid === getCurrentUserId()) lastGrant = uid && res.data?.grantId ? { uid, id: res.data.grantId } : null;
    return res;
  },
  // C-P2-4: the feed reads while armed and sends only on the lane's push demand.
  startFeed: (isActive, feed) => startBiometrics({ warm: warmStore, isActive, ...feed }),
  clearFeed: () => clearBiometricFeed(warmStore),
  clearWatchToken,
  feedSwitchedOff: () => liveHrSwitch.isOff(),
  forgetWearableOptIn: () => liveHrSwitch.unlink(),
  // C-P5-7: evaluate is a gated start; an owed withdrawal closes the lane before any request.
  readAllowed: () => healthReadAllowed(getCurrentUserId(), 'other'),
  oneShot: () => heartOneShot(warmStore),
});

// DEC-194 item 141 (FK-B2-1 A) and item 155; MB-250. Until C-P2-3 gives the lane the effective Live
// mode, the composition root sets the push demand from this interim condition:
//   v1's Live preference ∧ the foreground ∧ availability==='ready' ∧ the signed-in ACCOUNT's own Live
//   choice ∧ a track loaded ∧ playback not paused.
// Item 162: until the PlaybackPort adapter exists, availability==='ready' is v1's player status 'connected'.
// Item 165 (it changes item 162): the send is allowed only while all of these hold at the same moment.
// v1's preference (`koko.liveMode`) is one device-wide key, so on a phone shared by two accounts B would
// inherit A's Live (RA-157). The account's own choice is recorded here, per account, each time the Live
// toggle moves (`recordLiveChoice`, which the composition root calls from its Live subscription); a
// preference no choice was recorded for (another account's, or one set before this build) reads as off.
// The key is in the account's live-HR family, which an account deletion removes (accountKeyPrefixes).
// This module only computes; the composition root is the demand's single writer. C-P2-3 deletes it.
export const LIVE_CHOICE_KEY_PREFIX = 'koko.liveHr';
export const liveChoiceKey = (uid: string): string => `${LIVE_CHOICE_KEY_PREFIX}.${uid}.live`;

export interface InterimPushDemandDeps {
  /** v1's stored Live preference (liveModeStore). */
  liveMode(): boolean;
  /** AppState is 'active'. */
  appActive(): boolean;
  /** The playback availability is 'ready' (item 162: v1's player status is 'connected'). */
  availabilityReady(): boolean;
  /** A track is loaded (item 165). */
  trackLoaded(): boolean;
  /** Playback is not paused (item 165). */
  playing(): boolean;
  /** The signed-in account, verified (the demand reads only this one). */
  sessionUid(): string | null;
  /**
   * RA-5 (#340): the account a toggle is recorded for. Defaults to sessionUid; the composition root also names
   * the session record's own uid while no verified identity is held yet (local-first, before /me).
   */
  choiceUid?(): string | null;
  kv: { getString(key: string): string | null | undefined; set(key: string, value: string): void } | null;
}

export interface InterimPushDemand {
  current(): boolean;
  /** The Live toggle moved: record it as the signed-in account's own choice. */
  recordLiveChoice(on: boolean): void;
}

export function createInterimPushDemand(d: InterimPushDemandDeps): InterimPushDemand {
  return {
    current() {
      try {
        const uid = d.sessionUid();
        if (!uid || !d.kv) return false;
        return d.liveMode() === true
          && d.kv.getString(liveChoiceKey(uid)) === '1'
          && d.appActive() === true
          && d.availabilityReady() === true
          && d.trackLoaded() === true
          && d.playing() === true;
      } catch {
        return false;
      }
    },
    recordLiveChoice(on) {
      try {
        const uid = d.choiceUid ? d.choiceUid() : d.sessionUid();
        if (uid) d.kv?.set(liveChoiceKey(uid), on ? '1' : '0');
      } catch { /* unrecorded reads as off */ }
    },
  };
}

/**
 * The logout / account-delete binding for sessionTeardown's watch-credential step: the running
 * feed stops FIRST (so a late reading can never refill the warm store after its reset, and no push
 * rides the credential being wiped), then the credential is cleared. The teardown ORDER itself is
 * unchanged — this only adds the stop inside the existing slot. A failing stop never blocks the wipe.
 */
export async function stopLaneThenClearToken(
  lane: Pick<HealthLane, 'stop'>,
  clear: () => Promise<void>,
): Promise<void> {
  try { await lane.stop(); } catch { /* the credential wipe must still happen */ }
  await clear();
}

/** The explicit wearable-path action — a real Health Connect grant through the consent wall on THIS
 *  phone (connectController.runSync) — and the ONLY way an account becomes linked here: it marks
 *  the account linked with live HR on, and starts the feed if the gate is open. */
export function onWearableLinked(): Promise<boolean> {
  liveHrSwitch.markLinked();
  return healthLane.evaluate({ allowStart: true });
}

/** Disconnect on the Live heart rate card: switch live HR off for this account, durably (it stays
 *  off across restarts until the next wearable link), stop the feed and forget the credential. The
 *  link itself stays, so the Art.9 sync keeps running; a Disconnect never creates a link. */
export async function onLiveHrDisconnected(): Promise<void> {
  liveHrSwitch.switchOff();
  await healthLane.stop({ forgetToken: true });
}

/** A successful consent withdrawal: the account's wearable link on this phone ends (compliance B5 —
 *  a re-consent given elsewhere never reopens it; only a new link here does), the feed stops and
 *  the credential the server just revoked is forgotten, so a later re-link mints a fresh one. */
export async function onConsentWithdrawn(): Promise<void> {
  lastGrant = null;
  liveHrSwitch.unlink();
  await healthLane.stop({ forgetToken: true });
}

/** Return to the foreground (DT-H2-5 F1): re-check the gate, which can only STOP a running feed —
 *  it never starts one, so it can never silently mint right after a Disconnect. */
export function recheckHealthOnForeground(): Promise<boolean> {
  return healthLane.evaluate({ allowStart: false });
}
