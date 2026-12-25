// What the Pebble & Glass surface (src/design/pg/surface) wears behind each v3 screen: which of the contract's placed screens
// it is (layout.pebblePlacement, and with it neutral or mood-coloured), and the mood the user's own state says, as the
// prototype's moodNow() reads it: the mean of the taps, else the body word, fresher (0.85) while a body reading is live and
// 0.65 without. Only the taps, the body word and that recency reach the field: never a heart-rate number (the field's speed
// comes from the tap's arousal, track 1's rule).
import type { BodyState, Tap } from '../../net/wire';
import type { SurfaceMood } from '../../design/pg/surface/ScreenSurface';
import type { ScreenId } from '../../design/pg/surface/screens';
import type { Screen } from '../../state/v3/appStore';
import { meanOf } from '../../state/v3/pebbleFace';

/**
 * The store's screens on the contract's placed screens. `notif` is in the prototype's LEGAL list at the documents'
 * geometry ([195, 440, 0, 0.7]); `hcentry`, `remote` and `termsno` have placements in the prototype that the contract
 * does not carry yet, so they borrow a neutral screen of the nearest geometry: never a mood-coloured one, which would
 * show a mood where the prototype may not (row UI-718).
 */
const SURFACE: Record<Screen, ScreenId> = {
  splash: 'splash', onb: 'onboarding', session: 'session', genesis: 'genesis', playing: 'playing', archive: 'archive',
  you: 'you', learned: 'learned', consent: 'consent', about: 'about', connect: 'connect', receipt: 'receipt',
  music: 'musicSettings', body: 'body', notif: 'document',
  signin: 'signIn', email: 'emailForm', age: 'age', blocked: 'ageBlocked', vault: 'vault', lock: 'lockScreen',
  applock: 'appLock', doc: 'document', delpend: 'deletionPending',
  hcentry: 'age', remote: 'deletionPending', termsno: 'deletionPending',
};

/** The system lane's screens (P13: crash, update required, server down), which the store's Screen does not name yet: the
 *  prototype places all three as SCN.crash / update / down = [195, 300, 84, 1] (:900), the contract's appLock. */
export type SystemScreen = 'down' | 'update' | 'crash';
const SYSTEM_SURFACE: Record<SystemScreen, ScreenId> = { down: 'appLock', update: 'appLock', crash: 'appLock' };

export function surfaceScreenOf(screen: Screen | SystemScreen): ScreenId {
  return (SYSTEM_SURFACE as Partial<Record<string, ScreenId>>)[screen] ?? SURFACE[screen as Screen];
}

const LIVE_RECENCY = 0.85;
const STALE_RECENCY = 0.65;

export type SurfaceInput = {
  screen: Screen;
  taps: readonly Tap[];
  /** The board's body word (S-15), null without a grant. */
  bodyState: BodyState | null;
  /** "ואיך עכשיו?": the body word is hidden (pebbleFace). */
  afterMode: boolean;
  /** The body screen's own reading (its pulse), which is what that screen shows. */
  pulseWord: BodyState | null;
};

export function surfaceMoodOf({ screen, taps, bodyState, afterMode, pulseWord }: SurfaceInput): Required<SurfaceMood> {
  const mean = taps.length ? meanOf(taps) : null;
  const point = mean ? { valence: mean.x, arousal: mean.y } : null;
  const body = screen === 'body' ? pulseWord : afterMode ? null : bodyState;
  return { point, body, recency: body !== null ? LIVE_RECENCY : STALE_RECENCY };
}
