import { AppState } from 'react-native';
import { bootstrapApp, type ColdPersistenceLike } from './appBootstrap';
import { authSession } from './auth/session';
import type { AgePass, AuthSession, SessionRecord } from './auth/authSession';
import { apiGet } from './net/apiClient';
import { currentUserStore, getCurrentUserId, getSessionUid } from './auth/currentUser';
import type { KokonadaUser } from './auth/auth';
import { playbackSocket, player, orchestrator, kokoSocket } from './experience/playback/playbackServices';
import { connectPlayerIfLinked } from './experience/player/playerBootGate';
import type { IntegrationsStatus } from './experience/profile/profileController';
import { healthLane, countPairedStrap, createInterimPushDemand, latestHealthConnectHr, currentGrantId, onConsentWithdrawn, onWearableLinked, strapReady } from './health/healthLaneServices';
import { configureHealthReadGate } from './health/healthReadGate';
import { bindLiveHrSwitchKV, liveHrLinkKey, liveHrSwitch } from './health/liveHrSwitch';
import { forgetImport, holdImport, importState, openImport, subscribeImport, syncMedicalProfile } from './health/healthSync';
import { store, warmStore } from './state/store';
import { resetEmotion } from './state/cold/emotionSlice';
import { ColdPersistence } from './state/cold/coldPersistence';
import { setColdPersistence } from './state/cold/coldPersistenceHolder';
import { createSecureStore } from './storage/secureStoreFactory';
import { bindLiveModeKV, liveModeStore } from './experience/generate/liveModeStore';
import { playerStatusStore } from './experience/player/playerStatusStore';
import { nowPlayingStore } from './experience/playback/nowPlayingStore';
import { bindOnboardingKV } from './onboarding/onboardingStore';
import { bindConnectKV, connectStore } from './experience/connect/connectStore';
import type { SecureStore } from './storage/secureStore';
import { createV3Health } from './app/v3Health';

// Production ignition. Composes the tested `bootstrapApp` sequence with the real
// singletons, adds identity recovery (a stored session → GET /api/auth/me → currentUser
// so a returning user lands on the tabs), and exposes onSignedIn() for the login flow
// to wire the authenticated session. Everything is guarded — bootstrap must never throw
// into React's render.

let secureStore: SecureStore | null = null;

// C9 (RA-5): the encrypted store this boot opened, or null when it could not be opened. The account
// deletion's teardown removes the account's keys through it rather than opening a second instance.
export function bootSecureStore(): SecureStore | null {
  return secureStore;
}
let coldPersistence: ColdPersistence | null = null;

function makeColdPersistence(): ColdPersistenceLike {
  // SA-V2NT-7 (b), RA-16: with no store there is nothing to load, but the previous account's taps and activity may still sit in
  // memory (a session that died without a logout), and the socket would send them under the next account. So a load with
  // no store is a reset.
  if (!secureStore) return { rehydrate() { store.dispatch(resetEmotion()); }, attach() {} };
  // RA-3: one writer at a time. A session that ended without a logout (a dead refresh) never had its
  // writer wiped, and a write it still had pending would land under the next account's key.
  coldPersistence?.detach();
  const cp = new ColdPersistence({ store, secure: secureStore, getUserId: getCurrentUserId, throttleMs: 400 });
  coldPersistence = cp;
  setColdPersistence(cp);
  return cp;
}

// MB-330 (L1's composition-root half; C-P5-7, MB-250, DEC-194 items 141, 155, 162 and 165). Both ignitions
// call wireHealthBoot right after the Live preference is bound and hydrated:
//   • the health-read gate reads the store this boot opened (none opened: every health read fails closed);
//   • this module is the ONE writer of the lane's push demand (shadow.pushDemandSingleWriter). Until C-P2-3
//     gives the lane the effective Live mode, the demand is the interim condition, true only while all of
//     these hold at the same moment: the foreground, the signed-in account's own Live choice, v1's player
//     status 'connected' (item 162), a track loaded and playback not paused (item 165). It is re-read on
//     every change of any of them. A Live toggle is recorded as the signed-in account's own choice; the
//     preference hydrated at boot is never recorded as anyone's, so a preference another account left on
//     sends nothing (item 155). C-P2-3's PR deletes this interim wire.
let healthBootWired = false;
// RA-2 (#340): set while any wiring step failed; the demand is then written off, never on, because a step that
// never ran (an event listener) cannot turn it off later.
let wiringBroken = false;
// RA-11 (the delta audit at bba0035): the verified identity, unless the held session names another account (a
// session that died without a logout leaves the old current user in place while the next one is installed).
// Then the demand reads nobody and no toggle is recorded for anyone, until the identity catches up.
function agreedUid(): string | null {
  const user = getCurrentUserId();
  const sessionUid = authSession.getSessionUid();
  if (user && sessionUid && user !== sessionUid) return null;
  return user;
}
const wiredSteps = new Set<string>();
const interimDemand = createInterimPushDemand({
  liveMode: () => liveModeStore.getState().liveMode,
  appActive: () => AppState?.currentState === 'active',
  availabilityReady: () => playerStatusStore.getState().status === 'connected',
  trackLoaded: () => nowPlayingStore.getState().track != null,
  playing: () => nowPlayingStore.getState().isPlaying === true,
  sessionUid: () => agreedUid(),
  // RA-5: before /me lands (local-first), a toggle belongs to the session record's own uid.
  choiceUid: () => agreedUid() ?? (getCurrentUserId() === null && authSession.hasSession() ? authSession.getSessionUid() : null),
  // Late-bound to the boot's store: with none open, no choice reads and none is kept, so the demand stays off.
  kv: {
    getString: (k: string) => secureStore?.getItem(k) ?? null,
    set: (k: string, v: string) => { secureStore?.setItem(k, v); },
  },
});

function syncPushDemand(): void {
  healthLane.setPushDemand(!wiringBroken && interimDemand.current());
}

// The boot never throws (H2, C2). Each wiring step runs on its own, under a fixed code. A step that throws is
// reported by that code alone (no error text, no id: the text could carry either), marks the wiring broken so
// the demand is written off from then on, and is retried at the next ignition; healthBootWired is set only once
// every step has run.
const WIRING_STEPS: ReadonlyArray<readonly [code: string, run: () => void]> = [
  // RA-8: only the person's own toggle is recorded as the account's choice; a hydrate never is.
  ['liveMode', () => { liveModeStore.subscribe((now, before) => {
    if (now.source === 'toggle' && now.liveMode !== before.liveMode) interimDemand.recordLiveChoice(now.liveMode);
    syncPushDemand();
  }); }],
  ['appState', () => { AppState.addEventListener('change', syncPushDemand); }],
  ['playerStatus', () => { playerStatusStore.subscribe(syncPushDemand); }],
  ['nowPlaying', () => { nowPlayingStore.subscribe(syncPushDemand); }],
  ['currentUser', () => { currentUserStore.subscribe(syncPushDemand); }],
  // MB-332, RA-1 (#340): any verdict but `open` (a withdrawal or a Disconnect here goes through stop(), which
  // publishes `unknown`; a withdrawal elsewhere gives `closed`) drops the socket's pending heart request, so
  // no reconnect or building retry re-sends a heart rate once the lane is not armed.
  ['laneVerdict', () => { healthLane.subscribe((v) => { if (v.state !== 'open') kokoSocket.abandonPendingHeart(); }); }],
];

function runStep(code: string, run: () => void): boolean {
  try {
    run();
    return true;
  } catch {
    console.warn('[koko] health wiring step failed', code);
    return false;
  }
}

function wireHealthBoot(s: SecureStore | null): void {
  runStep('readGate', () => configureHealthReadGate({ kv: s ? { getString: (k: string) => s.getItem(k) } : null }));
  if (!healthBootWired) {
    for (const [code, run] of WIRING_STEPS) {
      if (wiredSteps.has(code)) continue;
      if (runStep(code, run)) wiredSteps.add(code);
    }
    wiringBroken = wiredSteps.size !== WIRING_STEPS.length;
    healthBootWired = !wiringBroken;
  }
  runStep('sync', syncPushDemand);
}

// MB-230: the sync's KV deletes the old device-wide keys.
const syncKv = (s: SecureStore | null) => (s
  ? { getString: (k: string) => s.getItem(k), set: (k: string, v: string) => { s.setItem(k, v); }, delete: (k: string) => { s.removeItem(k); } }
  : null);

export async function startApp(): Promise<void> {
  try {
    secureStore = await createSecureStore();
  } catch {
    secureStore = null;
  }

  // Persist the Live/Manual preference through the same encrypted store (Part 2b),
  // adapted to the KV port bindLiveModeKV expects. Best-effort — a null store just
  // leaves liveMode at its in-memory Manual default.
  const s = secureStore;
  if (s) {
    const kv = { getString: (k: string) => s.getItem(k) ?? undefined, set: (k: string, v: string) => { s.setItem(k, v); } };
    bindLiveModeKV(kv);
    // Hydrate the one-shot FTUE flag so the splash can resolve straight to Sign-in for a
    // returning (but logged-out) device, skipping Onboarding.
    bindOnboardingKV(kv);
    // H2: the per-account wearable link on this phone (and its live-HR switch) persists through the
    // same store; a withdrawal deletes it.
    bindLiveHrSwitchKV({ ...kv, delete: (k: string) => { s.removeItem(k); } });
  }
  wireHealthBoot(s);

  // Recover the logged-in identity from a stored session (currentUser is in-memory and
  // does not survive a restart; the token does). C2: a failed /me signs out only a DEAD session,
  // and AuthSession has already ended that one itself (a 401 whose refresh the server refused).
  // An offline or 5xx /me, or a refresh the server could not answer, keeps the session, so the
  // next launch with a network recovers the user without a new sign-in.
  //
  // RA-4 (S0), RA-3: /me has no deadline, and the splash stops waiting after 8 s (AppFlow), so the user
  // can sign in as ANOTHER account while it is in flight. A sign-in or a sign-out moves the session
  // epoch (a rotation does not); once it moved, onSignedIn owns the session, and this boot sets no
  // identity and starts nothing under it.
  const bootEpoch = authSession.sessionEpoch();
  const superseded = () => authSession.sessionEpoch() !== bootEpoch;
  try {
    if (await authSession.bootstrap() && !superseded()) {
      const me = await apiGet<KokonadaUser>('/api/auth/me');
      if (me.ok && !superseded()) currentUserStore.getState().setUser(me.data);
    }
  } catch {
    /* degrade to signed-out */
  }

  // §4: hydrate the Connect gate for THIS account (per-userId keys) AFTER /me recovery, so the
  // splash resolves straight to the app for an already-resolved returning user (no connect flash),
  // and to Connect Services for a fresh/unresolved one. Runs before the dwell (startApp is awaited).
  if (s) {
    const connectKv = { getString: (k: string) => s.getItem(k) ?? undefined, set: (k: string, v: string) => { s.setItem(k, v); } };
    bindConnectKV(connectKv, getCurrentUserId);
  }

  // H2: the health lane's boot answer — does this signed-in account have a wearable link AND a
  // current Art.9 grant? Stays false when bootstrapApp never reaches the biometrics step (no session).
  let laneBoot: Promise<boolean> = Promise.resolve(false);

  await bootstrapApp({
    // A kept session with no recovered identity starts nothing: v1 shows SignIn for it, and a
    // socket opened under it is the one a sign-in as another account would inherit.
    // RA-4/RA-3: nor does a boot whose session a sign-in or a sign-out replaced meanwhile.
    bootstrapSession: async () => !superseded() && authSession.getAccessToken() !== null && getCurrentUserId() !== null,
    getUserId: getCurrentUserId,
    connectSocket: () => playbackSocket.ensureConnected(),
    // H2: only a signed-in account whose Spotify link the server confirms now (fail closed).
    connectPlayer: () => {
      void connectPlayerIfLinked({
        fetchIntegrations: () => apiGet<IntegrationsStatus>('/api/integrations/status'),
        connect: () => player.connect(),
      });
    },
    // H2 (DT-6): the live-HR feed, the whr_ mint and any Bluetooth use start ONLY through the
    // health lane — a wearable link AND a fresh, current Art.9 grant; a mood-only account makes no
    // health request at all. The lane holds the session handle, so logout / withdrawal can stop it.
    startBiometrics: () => (laneBoot = healthLane.evaluate({ allowStart: true })),
    setupColdPersistence: makeColdPersistence,
  });

  // D-4a: silent incremental medical-profile sync — never prompts, throttled to 12h via the
  // encrypted KV, fail-soft. H2: it reads Health Connect and uploads Art.9 data, so it waits for the
  // lane's answer and runs only when the gate is open — never signed out, never for a mood-only
  // account, never after a withdrawal (the OS Health Connect grant survives one).
  void laneBoot.then((open) => { if (open) void syncMedicalProfile({ kv: syncKv(s) }); }).catch(() => {});
}

// After a fresh login: wire the authenticated session (socket + biometrics + cold
// persistence for the now-known user). Mirrors bootstrapApp's post-auth steps.
export async function onSignedIn(): Promise<void> {
  // SA-V2NT-7: the account swap of the emotional state comes FIRST and in its own try. It used to follow resume() and
  // ensureConnected() in one try, so a throw in either left the previous account's writer attached under the new
  // account's id. Whatever else fails, the swap has happened, or the state has been reset.
  try {
    if (getCurrentUserId()) {
      const cp = makeColdPersistence();
      cp.rehydrate();
      cp.attach();
    }
  } catch {
    try { coldPersistence?.detach(); store.dispatch(resetEmotion()); } catch { /* best-effort */ }
  }
  try {
    // HX-2 B1: a Spotify disconnect suspends the playback conductor (a late playlist must not
    // reconnect Spotify). A fresh sign-in starts clean; the player still connects only on the
    // server-confirmed link at boot, or on first play.
    orchestrator.resume();
    playbackSocket.ensureConnected();
    // H2: a fresh sign-in starts the health lane from nothing. A session can die without a logout (a
    // revoked refresh family only clears the session pair), so the teardown that stops the feed and
    // wipes the whr_ credential may never have run: the previous account's feed can still be running,
    // or its credential still sit in the phone's one Keychain slot. Both are stopped and forgotten
    // BEFORE the new account's gate is read — one account's credential never carries another's
    // readings. Then the same gate as boot: the feed starts only for an account linked here and
    // consented.
    void healthLane.stop({ forgetToken: true }).then(() => healthLane.evaluate({ allowStart: true }));
    if (getCurrentUserId()) {
      // §4: hydrate the Connect gate for the freshly-signed-in account — a returning account that
      // already resolved on this device skips Connect Services; a new one sees it.
      if (secureStore) {
        const store = secureStore;
        bindConnectKV({ getString: (k: string) => store.getItem(k) ?? undefined, set: (k: string, v: string) => { store.setItem(k, v); } }, getCurrentUserId);
      }
    }
  } catch {
    /* best-effort */
  }
}

// ---------------------------------------------------------------------------------------------------------
// C2 (design v2 B1, P1 charter §2): the local-first ignition. v1's startApp and onSignedIn above stay as
// they are until the cutover; nothing below changes them. The boot machine (P1's bootMachine.ts) and the
// policy port (C10) are not built yet, so the composition root hands them in (LocalFirstDeps); until the
// cutover no production file calls startAppLocalFirst or completeSignIn (QA-116's dead list, MB-290 and MB-291).
//
// Phase 1 is local only: the secure store, then the session record (C1's generation guard), then the
// per-account flags, then LOCAL_READ, so the route resolves with no network (invariant 4). Phase 2 runs in
// v1's order behind it: /me (apiClient refreshes on a 401), the /me id against the record's uid (RA-1),
// the socket, the player if linked, the health lane, the medical sync. A network error, a 5xx, a 429 or
// a timeout keeps the session, and the shell retries (Ignition.retry). Only a dead session ends, and it
// ends through AuthSession's `ended` event, which the one subscription below turns into ENDED.
//
// MB-250 (L1, DEC-194 items 141 and 155): when L1's interim heart-rate push demand lands in this file, it is
// wired in startHealthLane below as well as in startApp, so both ignitions keep one health door.

/** The per-account flags phase 1 reads for the record's uid (charter §4 BootFacts.flags). */
export interface BootFlags {
  readonly uid: string;
  readonly onboardingSeen: boolean;
  readonly connectResolved: boolean;
}

/**
 * What the ignition and completeSignIn dispatch into P1's boot machine (charter §4 events). ENDED is the
 * session-end bridge's signal and maps to SESSION_DEAD, then to the teardown (RA-117); SESSION_DEAD is
 * the /me uid check's own (RA-1, invariant 13).
 */
export type BootEvent =
  | { readonly type: 'LOCAL_READ'; readonly session: 'none' | 'active'; readonly uid: string | null; readonly flags: BootFlags | null }
  | { readonly type: 'PROFILE'; readonly user: KokonadaUser }
  | { readonly type: 'ENDED'; readonly reason: 'sessionEnded'; readonly epoch: number }
  | { readonly type: 'SESSION_DEAD'; readonly reason: 'sessionEnded'; readonly epoch: number }
  | { readonly type: 'SIGNED_IN'; readonly uid: string; readonly epoch: number; readonly flags: BootFlags };

export interface LocalFirstDeps {
  /** P1's boot machine. */
  dispatch(event: BootEvent): void;
  /**
   * (R3, items 92 and 97; C10) The server's policy version S, as /me or the exchange sent it. The policy
   * port's pure rule (policyNotice.ts) judges it; nothing here validates, stores or routes on it.
   */
  policy: { serverVersion(version: unknown): void };
  /** C8's per-account onboarding flag (accountOnboarding.isSeen, P10), for the record's uid. */
  onboardingSeen(uid: string): boolean;
}

export interface Ignition {
  /** Phase 2: settles when /me and the steps behind it are done, or the session was kept or ended. */
  readonly network: Promise<void>;
  /** The shell's retry after a kept session: phase 2 again, once at a time, only while the same session is held unrecovered. */
  retry(): Promise<void>;
  /** Process teardown: removes the one subscription to authSession. */
  dispose(): void;
}

/**
 * (R2, RA-117) The session-end bridge: an `ended{reason:'dead'}` is ENDED{sessionEnded, the ended epoch};
 * `cleared` is the teardown's own clear and never starts another. Returns the unsubscribe.
 */
export function bindSessionEnd(
  session: Pick<AuthSession, 'subscribe'>,
  onEnded: (event: Extract<BootEvent, { type: 'ENDED' }>) => void,
): () => void {
  return session.subscribe((event) => {
    if (event.type === 'ended' && event.reason === 'dead') onEnded({ type: 'ENDED', reason: 'sessionEnded', epoch: event.epoch });
  });
}

const kvOver = (s: SecureStore) => ({ getString: (k: string) => s.getItem(k) ?? undefined, set: (k: string, v: string) => { s.setItem(k, v); } });

// The flags of `uid` alone: the connect store is keyed on the session record's uid (C3), never on v1's
// in-memory user, and hydrated for it before it is read.
function readFlags(deps: LocalFirstDeps, uid: string): BootFlags {
  if (secureStore) bindConnectKV(kvOver(secureStore), getSessionUid);
  let connectResolved = false;
  let onboardingSeen = false;
  try { connectResolved = secureStore !== null && connectStore.getState().resolved; } catch { /* fails toward connect */ }
  try { onboardingSeen = deps.onboardingSeen(uid) === true; } catch { /* fails toward onboarding */ }
  return { uid, onboardingSeen, connectResolved };
}

// H2 and QA-098: the health lane is the only door to live heart rate, the whr_ mint and Bluetooth, and
// the Art.9 sync waits for its answer, exactly as startApp's. L1's interim push demand (MB-250) joins here.
function startHealthLane(): void {
  const s = secureStore;
  const laneBoot = healthLane.evaluate({ allowStart: true });
  void laneBoot.then((open) => { if (open) void syncMedicalProfile({ kv: syncKv(s) }); }).catch(() => {});
}

interface LocalFirstState {
  readonly deps: LocalFirstDeps;
  ignition: Promise<Ignition> | null;
  // The session phase 2 last left kept (a network error, a 5xx, a 429, a timeout), or null.
  keptEpoch: number | null;
  inFlight: Promise<void> | null;
}

let localFirst: LocalFirstState | null = null;

// Phase 2 for the session held at `epoch`. Every step after an await first checks that the session is
// still that one: a sign-in or a sign-out moves the epoch, and then completeSignIn or the teardown owns it.
async function runNetworkPhase(state: LocalFirstState, epoch: number): Promise<void> {
  const superseded = () => authSession.sessionEpoch() !== epoch || !authSession.hasSession();
  const uid = authSession.getSessionUid();
  state.keptEpoch = null;
  let me: Awaited<ReturnType<typeof apiGet<KokonadaUser & { policy?: { version?: unknown } }>>> | null;
  try {
    me = await apiGet<KokonadaUser & { policy?: { version?: unknown } }>('/api/auth/me');
  } catch {
    me = null;
  }
  if (superseded()) return; // ended (ENDED came through the bridge), or replaced by a sign-in
  if (!me || !me.ok) {
    state.keptEpoch = epoch;
    return;
  }
  // (R3, item 92) S rides on /me and is handed to the policy port alone; the profile never carries it.
  const { policy, ...user } = (me.data ?? {}) as KokonadaUser & { policy?: { version?: unknown } };
  if (uid === null) {
    // A v1-era pair (no uid in the record): /me answers, but there is no record uid to hold it to, so
    // nothing runs under it; the machine reads the answer (LOCAL_READ's bounded v1 hold). MB-292 owns
    // the migration of the record.
    if (typeof user.id === 'string') state.deps.dispatch({ type: 'PROFILE', user });
    return;
  }
  if (user.id !== uid) {
    // RA-1 (S0): the token is not the record's account. No identity, no policy, no socket, no health.
    state.deps.dispatch({ type: 'SESSION_DEAD', reason: 'sessionEnded', epoch });
    return;
  }
  currentUserStore.getState().setUser(user);
  state.deps.dispatch({ type: 'PROFILE', user });
  state.deps.policy.serverVersion(policy?.version);
  playbackSocket.ensureConnected();
  void connectPlayerIfLinked({
    fetchIntegrations: () => apiGet<IntegrationsStatus>('/api/integrations/status'),
    connect: () => player.connect(),
  });
  startHealthLane();
  const cp = makeColdPersistence();
  cp.rehydrate();
  cp.attach();
}

function networkOnce(state: LocalFirstState, epoch: number): Promise<void> {
  if (state.inFlight) return state.inFlight;
  const run = runNetworkPhase(state, epoch).catch(() => { /* bootstrap never throws into render */ });
  state.inFlight = run.finally(() => { state.inFlight = null; });
  return state.inFlight;
}

async function ignite(state: LocalFirstState): Promise<Ignition> {
  const unsubscribe = bindSessionEnd(authSession, (event) => state.deps.dispatch(event));
  const startEpoch = authSession.sessionEpoch();
  const ignition = (network: Promise<void>): Ignition => ({
    network,
    retry: () => {
      const kept = state.keptEpoch;
      if (kept === null || kept !== authSession.sessionEpoch() || !authSession.hasSession()) return Promise.resolve();
      return networkOnce(state, kept);
    },
    dispose: unsubscribe,
  });

  // #332 RA-4: a fault anywhere below (a machine that throws, a store bind that throws) never rejects the
  // ignition: it still resolves, and it still carries dispose, so its one subscription can always be removed.
  try {
    try {
      secureStore = await createSecureStore();
    } catch {
      secureStore = null;
    }
    const s = secureStore;
    if (s) {
      bindLiveModeKV(kvOver(s));
      bindLiveHrSwitchKV({ ...kvOver(s), delete: (k: string) => { s.removeItem(k); } });
    }
    wireHealthBoot(s);

    try { await authSession.bootstrap(); } catch { /* an unreadable store reads as no session */ }
    const epoch = authSession.sessionEpoch();
    const active = authSession.hasSession();
    const uid = active ? authSession.getSessionUid() : null;

    // #332 RA-3: a sign-in that landed while phase 1 was reading (a hung store past the machine's deadline)
    // owns its session, and completeSignIn has run its steps; but they ran with no store, so the session-owned
    // wiring that needs one (the cold writer, the connect flags) is done here once the store is open. Phase 2
    // never runs again under it.
    if (epoch !== startEpoch && active && s && getCurrentUserId()) {
      bindConnectKV(kvOver(s), getCurrentUserId);
      const cp = makeColdPersistence();
      cp.rehydrate();
      cp.attach();
    }

    state.deps.dispatch({ type: 'LOCAL_READ', session: active ? 'active' : 'none', uid, flags: uid ? readFlags(state.deps, uid) : null });
    return ignition(active && epoch === startEpoch ? networkOnce(state, epoch) : Promise.resolve());
  } catch {
    return ignition(Promise.resolve());
  }
}

/** C2: the local-first ignition. One per process: a second call returns the first one's Ignition. */
export function startAppLocalFirst(deps: LocalFirstDeps): Promise<Ignition> {
  if (!localFirst) localFirst = { deps, ignition: null, keptEpoch: null, inFlight: null };
  const state = localFirst;
  state.ignition ??= ignite(state);
  return state.ignition;
}

/** What the sign-in adapter hands completeSignIn after a valid exchange (P11 C7's `exchanged` outcome). */
export interface SignInCompletion {
  readonly record: SessionRecord;
  readonly user: KokonadaUser;
  /** The exchange 200's policy version, when it carried one (C10). */
  readonly policyVersion?: number;
  /** Present only while AGE_ATTESTATION_RECORDING is on (off until M4, item 69). */
  readonly age?: AgePass;
  /** The boot machine's `age === 'passed'` in this process (invariant 15's second line, RA-157). */
  readonly passed: boolean;
}

export type SignInCompletionResult =
  | { readonly ok: true; readonly uid: string; readonly epoch: number }
  | { readonly ok: false; readonly reason: 'noPass' | 'invalid' | 'notIgnited' | 'storeFailed' | 'superseded' };

/**
 * C2, SIGNED_IN (charter §4): validate; one record; hydrate the flags; replaceFor(epoch); setUser;
 * onSignedIn; dispatch. Without a pass it makes 0 requests and 0 writes.
 *
 * #332 RA-1: every step acts only for the session this call installed. C1's setSession validates and moves
 * the epoch synchronously, before its Keychain write, so the epoch read right after the call is this
 * sign-in's own; a later sign-in or an end moves it, and from then on this call does nothing more.
 * #332 RA-2: a record C1 refuses leaves the epoch where it was (`invalid`, nothing installed). A record the
 * Keychain refuses to store is undone, scoped to this session, and reported as `storeFailed`: a session that
 * lives only in memory would vanish at the next launch, so the sign-in fails now, where it can be retried.
 */
export async function completeSignIn(input: SignInCompletion): Promise<SignInCompletionResult> {
  if (input.passed !== true) return { ok: false, reason: 'noPass' };
  // Not awaited: a sign-in may land while phase 1 still reads a hung store (invariant 5); its flags then
  // read as not seen and not resolved, which fails toward onboarding and connect.
  const state = localFirst;
  if (!state?.ignition) return { ok: false, reason: 'notIgnited' };
  const { record } = input;
  // #332 RA-8: S rides on the exchange as on /me, and reaches the policy port alone; the profile never carries it.
  const user = { ...input.user } as KokonadaUser & { policy?: unknown };
  delete user.policy;
  if (!record || typeof user.id !== 'string' || record.uid !== user.id) return { ok: false, reason: 'invalid' };

  const before = authSession.sessionEpoch();
  const install = authSession.setSession({ v: 2, access: record.access, refresh: record.refresh, uid: record.uid, ...(input.age ? { age: input.age } : {}) });
  const mine = authSession.sessionEpoch();
  if (mine === before) {
    await install.catch(() => {});
    return { ok: false, reason: 'invalid' }; // C1 refused the record before installing anything
  }
  const owned = () => authSession.sessionEpoch() === mine && authSession.getSessionUid() === record.uid;
  try {
    await install;
  } catch {
    try { await authSession.clear({ onlyIfEpoch: mine }); } catch { /* ended in memory regardless */ }
    return { ok: false, reason: 'storeFailed' };
  }
  if (!owned()) return { ok: false, reason: 'superseded' };

  const flags = readFlags(state.deps, record.uid);
  kokoSocket.replaceFor(mine);
  currentUserStore.getState().setUser(user);
  await onSignedIn();
  if (!owned()) return { ok: false, reason: 'superseded' };
  state.deps.dispatch({ type: 'SIGNED_IN', uid: record.uid, epoch: mine, flags });
  if (input.policyVersion !== undefined) state.deps.policy.serverVersion(input.policyVersion);
  return { ok: true, uid: record.uid, epoch: mine };
}

// ---------------------------------------------------------------------------------------------------------
// MB-441: what the v3 app needs of this file (src/app/pebbleIgnition.ts runs it). The encrypted store, the health-read
// gate and the live-HR switch over it, and the health lane. No push demand: under v3 nothing sets it, so it stays off.
export async function openV3Store(): Promise<void> {
  countPairedStrap();
  if (secureStore) return;
  try { secureStore = await createSecureStore(); } catch { secureStore = null; }
  const s = secureStore;
  if (s) bindLiveHrSwitchKV({ ...kvOver(s), delete: (k: string) => { s.removeItem(k); } });
  runStep('readGate', () => configureHealthReadGate({ kv: s ? { getString: (k: string) => s.getItem(k) } : null }));
}

/** MB-557: when the lane runs under v3 (src/app/v3Health.ts), bound to this phone. */
export const v3Health = createV3Health({
  lane: healthLane,
  // Before GET /me named the person, the stored session's own account says whether it was linked here.
  isLinked: () => {
    if (getCurrentUserId()) return liveHrSwitch.isLinkedHere();
    const uid = authSession.getSessionUid();
    return !!uid && !!secureStore?.getItem(liveHrLinkKey(uid));
  },
  link: () => onWearableLinked(),
  withdrawn: () => onConsentWithdrawn(),
  sync: () => syncMedicalProfile({
    kv: syncKv(secureStore),
    grant: () => { const uid = getCurrentUserId(); return uid ? currentGrantId(uid) : null; },
  }),
  history: {
    account: () => getCurrentUserId() ?? authSession.getSessionUid(),
    open: (uid) => openImport(syncKv(secureStore), uid),
    forget: (uid, withdrawn) => forgetImport(syncKv(secureStore), uid, withdrawn),
    state: () => importState(),
    subscribe: (cb) => subscribeImport(cb),
    hold: (on) => holdImport(on),
  },
  strapReady,
  feedIsStrap: () => warmStore.getState().biometricSource === 'ble',
  latestHc: latestHealthConnectHr,
  resetWarm: () => warmStore.getState().reset(),
  onForeground: (cb) => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') cb(true); else if (st === 'background') cb(false); });
    return () => sub?.remove(); // the test preset's AppState mock returns no subscription
  },
});
