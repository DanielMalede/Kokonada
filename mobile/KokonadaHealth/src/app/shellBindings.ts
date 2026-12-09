// The real bindings of the shell's services (the composition root's one place that touches the app's
// singletons for P1): the shell adapter over the warm store, the socket, AuthSession, the current user,
// the ingest notice, the connect store and C8's per-account onboarding flag; the sign-in adapter over
// auth.ts's googleStep and exchangeGoogle and prodBootstrap's completeSignIn; and the session control
// over v1's profile controller, whose teardown (C9) is the one teardown per epoch.
// Production only: the tests bind createShellAdapter and createSignInAdapter to stateful fakes.

import { AppState } from 'react-native';
import * as Keychain from 'react-native-keychain';
import { authSession } from '../auth/session.ts';
import { exchangeGoogle, googleStep } from '../auth/auth.ts';
// P11's (LG-B1-1 client half): what the exchange carries beside the idToken, every switch off until M4.
import { exchangeSendsFor } from '../legal/terms.ts';
import { currentUserStore } from '../auth/currentUser.ts';
import { bootSecureStore, completeSignIn, startAppLocalFirst } from '../prodBootstrap.ts';
import { warmStore } from '../state/store.ts';
import { ingestNoticeStore } from '../state/warm/ingestNoticeStore.ts';
import { connectStore } from '../experience/connect/connectStore.ts';
import { kokoSocket } from '../experience/playback/playbackServices.ts';
import { profileController } from '../experience/profile/profileServices.ts';
import { createAccountOnboarding } from '../onboarding/accountOnboarding.ts';
import { reduceMotionSource } from '../design/v2/motion/reduceMotionSource.ts';
import type { MotionPorts, PowerSaveSource } from '../design/v2/motion/ports.ts';
import { createSplashHide } from '../pages/P12/index.ts';
import { createMotionTierReader } from './motionTierReader.ts';
import type { BootStore } from '../pages/P1/boot/useBoot.ts';
import { createShellAdapter, type Source } from './adapters/shellAdapter.ts';
import { createSignInAdapter } from './adapters/signInAdapter.ts';
import { createOnboardingPort } from './adapters/onboardingAdapter.ts';
import { runFirstBoot } from './firstBoot.ts';
import { TEST_BUILD } from './testBuild.ts';
import { draftLegalDoc } from './testBuildWiring.ts';
import type { ShellNavigation, ShellServices } from './composition.ts';

/** No battery-saver signal outside the lab yet (motion/ports.ts: a native module at F3): the full tier. */
const NO_POWER_SAVE: PowerSaveSource = { read: async () => false, subscribe: () => () => {} };
/** The shell's motion ports, once per process (a new source is a new, unanswered one). */
const SHELL_MOTION: MotionPorts = { reduceMotion: reduceMotionSource, powerSave: NO_POWER_SAVE };

const zustand = <S, T>(store: { getState(): S; subscribe(fn: () => void): () => void }, pick: (s: S) => T): Source<T> => ({
  get: () => pick(store.getState()),
  subscribe: (fn) => store.subscribe(fn),
});

// C8 over the store the boot opened (late-bound: it opens in phase 1).
const onboarding = createAccountOnboarding({
  getItem: (k) => bootSecureStore()?.getItem(k) ?? null,
  setItem: (k, v) => bootSecureStore()?.setItem(k, v) ?? false,
  removeItem: (k) => { bootSecureStore()?.removeItem(k); },
});

let socketView: { status: 'connected' | 'connecting' | 'disconnected'; cause: 'network' | 'refused' | 'storm' | null } | null = null;

export function bindShellServices(store: BootStore, navigation: ShellNavigation): ShellServices & { ignite(): Promise<void> } {
  const adapter = createShellAdapter({
    store,
    session: authSession,
    socket: {
      // One object per change, so a reader comparing snapshots sees each change once.
      get: () => {
        const w = warmStore.getState();
        if (!socketView || socketView.status !== w.connection || socketView.cause !== w.connectionCause) socketView = { status: w.connection, cause: w.connectionCause };
        return socketView;
      },
      subscribe: (fn) => warmStore.subscribe(fn),
      reconnect: () => { void kokoSocket.reconnect(); },
    },
    user: zustand(currentUserStore, (s) => s.user),
    ingest: { ...zustand(ingestNoticeStore, (s) => s.visible), dismiss: () => ingestNoticeStore.getState().dismiss() },
    appActive: {
      get: () => AppState.currentState === 'active',
      subscribe: (fn) => {
        const sub = AppState.addEventListener('change', fn);
        return () => sub.remove();
      },
    },
    // P12's handoff: one frame after the first routed layout, the tier's fade (none at still), one hide per showing.
    hideSplash: createSplashHide(createMotionTierReader(SHELL_MOTION).tier),
    kv: () => bootSecureStore(),
    connect: zustand(connectStore, (s) => ({ resolved: s.resolved, moodOnly: s.moodOnly })),
    onboarding,
    // The bundled documents (src/legal/documents/**) arrive with the held branch; none yet.
    bundledPolicyVersion: () => null,
    // ROWS_OWED #134: the test build opens a DRAFT marker instead of an empty reader; off the test build, still none.
    resolveLegalDoc: (doc, language) => (TEST_BUILD ? draftLegalDoc(doc, language) : null),
    openLegalDoc: (doc) => navigation.openLegalDoc(doc),
    motion: SHELL_MOTION,
    // C9's teardown is profileServices' (one per epoch). A dead session or a /me mismatch runs it through
    // the logout path (its server call is harmless for a dead family and revokes a mismatched one); an
    // account deletion has run it already, inside deleteAccount, before ACCOUNT_DELETED.
    teardown: async (reason) => {
      if (reason === 'accountDeleted') return;
      await profileController.logout();
    },
  });

  const signIn = createSignInAdapter({
    store,
    appActive: () => AppState.currentState === 'active',
    googleStep,
    exchangeGoogle,
    completeSignIn,
    sends: (language) => exchangeSendsFor(language),
  });

  const services: ShellServices & { ignite(): Promise<void> } = {
    store,
    shell: adapter.ports,
    signIn,
    onboarding: createOnboardingPort({ flags: adapter.ports.flags }),
    navigation,
    session: {
      logout: async () => {
        store.dispatch({ type: 'LOGGED_OUT', epoch: authSession.sessionEpoch() });
      },
      deleteAccount: async () => {
        const epoch = authSession.sessionEpoch();
        const res = await profileController.deleteAccount();
        if (res.ok) store.dispatch({ type: 'ACCOUNT_DELETED', epoch });
        return { ok: res.ok };
      },
    },
    ignite: async () => {
      await startAppLocalFirst(adapter.localFirst);
      await runFirstBoot({ kv: bootSecureStore(), resetKeychain: (service) => Keychain.resetGenericPassword({ service }) });
    },
  };
  return services;
}

/** The connect stand-in's one action: the mood-only path, one-way, for the record's uid (C8's store). */
export function resolveConnectMoodOnly(): void {
  connectStore.getState().setMoodOnly();
}
