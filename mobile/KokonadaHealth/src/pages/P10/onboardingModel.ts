// P10's model (B1 P10 charter §3, §4, §7; spec §1, §2): the onboarding's three steps as a pure reducer, and the page's
// pure constants and laws. No React, no port: OnboardingPage.tsx runs the reducer and performs its one effect.
//
//   · The points are page-local: at most ONBOARDING_RING, the oldest evicted; never emitted or persisted (RA-39). They
//     persist across steps and are discarded at the exit. The list path places through the same action, under the
//     same cap (RA-128).
//   · Continue moves to the next step; on step 3 the commit is Begin. Begin and Skip are exits: each asks for markSeen
//     once (DEC-195 CTA wiring), and after an exit nothing changes the state again.
//   · Back (RA-153): an open sheet closes first; then steps 2 and 3 go to the previous step and keep the points; on
//     step 1 back is not handled, so the system's default runs and the app exits, with no sign-out.

import { BASE, DIRECTIONS } from '../../design/v2/tokens/tokens.generated.ts';
import type { PlatePoint } from '../../design/v2/components/Plate/geometry.ts';
import type { PlateHapticEvent } from '../../design/v2/components/PlateTouch/plateTouchModel.ts';

export type OnboardingStep = 1 | 2 | 3;
export type OnboardingExit = 'skip' | 'begin';

export const STEP_COUNT = 3;
/** The cold lane's ring: a placement on a full plate replaces the oldest (spec §1 "Plate behaviour"). */
export const ONBOARDING_RING = 3;
/** The still tier's fixed field time t* (charter §3 "Field"). */
export const STILL_TIME_MS = 11000;

export interface OnboardingState {
  readonly step: OnboardingStep;
  /** Oldest first, on the unit disc, y up. */
  readonly taps: readonly PlatePoint[];
  readonly sheetOpen: boolean;
  readonly exit: OnboardingExit | null;
}

export type OnboardingAction =
  | { readonly kind: 'place'; readonly point: PlatePoint }
  | { readonly kind: 'removeLatest' }
  | { readonly kind: 'commit' }
  | { readonly kind: 'skip' }
  | { readonly kind: 'openSheet' }
  | { readonly kind: 'closeSheet' }
  | { readonly kind: 'back' };

export interface OnboardingResult {
  readonly state: OnboardingState;
  /** The one effect the page performs: the flags port's markOnboardingSeen, at an exit. */
  readonly effect: 'markSeen' | null;
  /** For back only: false hands the press to the system (step 1 exits the app). */
  readonly handled: boolean;
}

export function onboardingInitial(): OnboardingState {
  return { step: 1, taps: [], sheetOpen: false, exit: null };
}

const same = (state: OnboardingState, handled = true): OnboardingResult => ({ state, effect: null, handled });
const next = (state: OnboardingState): OnboardingResult => ({ state, effect: null, handled: true });
const exitWith = (state: OnboardingState, exit: OnboardingExit): OnboardingResult => ({
  state: { ...state, exit, taps: [], sheetOpen: false },
  effect: 'markSeen',
  handled: true,
});

export function onboardingReduce(state: OnboardingState, action: OnboardingAction): OnboardingResult {
  // After an exit the page is leaving: nothing changes, and back is left to the system.
  if (state.exit !== null) return same(state, action.kind !== 'back');
  switch (action.kind) {
    case 'place': {
      const taps = [...state.taps, action.point];
      return next({ ...state, taps: taps.slice(Math.max(0, taps.length - ONBOARDING_RING)) });
    }
    case 'removeLatest':
      return state.taps.length === 0 ? same(state) : next({ ...state, taps: state.taps.slice(0, -1) });
    case 'commit':
      return state.step < STEP_COUNT ? next({ ...state, step: (state.step + 1) as OnboardingStep }) : exitWith(state, 'begin');
    case 'skip':
      return exitWith(state, 'skip');
    case 'openSheet':
      return state.sheetOpen ? same(state) : next({ ...state, sheetOpen: true });
    case 'closeSheet':
      return state.sheetOpen ? next({ ...state, sheetOpen: false }) : same(state);
    case 'back':
      if (state.sheetOpen) return next({ ...state, sheetOpen: false });
      if (state.step > 1) return next({ ...state, step: (state.step - 1) as OnboardingStep });
      return same(state, false);
  }
}

/** The haptic a list choice fires (spec §4): place, or replace on a full plate. */
export function hapticForPlacement(tapsBefore: number): PlateHapticEvent {
  return tapsBefore >= ONBOARDING_RING ? 'replace' : 'place';
}

export type StepLineKey = `onboarding.step.${OnboardingStep}.line`;
export const stepLineKey = (step: OnboardingStep): StepLineKey => `onboarding.step.${step}.line`;
export const ctaKey = (step: OnboardingStep): 'onboarding.continue' | 'onboarding.begin' => (step === STEP_COUNT ? 'onboarding.begin' : 'onboarding.continue');

/** FieldView's `active` (RA-151): the field runs only while the screen is focused and the app is in the foreground. */
export const fieldActive = (focused: boolean, appActive: boolean): boolean => focused && appActive;

/**
 * The plate's diameter in dp (spec §2 "Large screens"; the hero's plate law): the short side less the direction's
 * inset, between plate.minDiameter and plate.maxDiameter and never past the viewport margin; above font 1 it grows
 * with the label band by 2 × (band − band.min), still inside the viewport margin.
 */
export function plateDiameter(shortSide: number, fontScale: number): number {
  const min = BASE.plate.labelBand.min;
  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const band = Math.max(min, min * scale);
  const room = shortSide - 2 * BASE.plate.viewportMargin;
  const atOne = Math.min(Math.max(shortSide - 2 * DIRECTIONS.abyss.plate.inset, BASE.plate.minDiameter), BASE.plate.maxDiameter, room);
  return Math.min(atOne + 2 * (band - min), room);
}

/**
 * The list's places (DEC-195 FY-6; spec §1 "The list"): one per octant of the circumplex, at 0.7 of the radius, x
 * pleasantness and y energy. Their names are `list.item.*` keys (P2's family, worded by the serial copy owner,
 * UI-361); the points are this page's and provisional until P2's G4 fixes the shared list.
 */
export interface ListPlace {
  readonly key: string;
  readonly point: PlatePoint;
}
const D = 0.7;
const DD = Math.round(D * Math.SQRT1_2 * 1000) / 1000;
export const LIST_PLACES: readonly ListPlace[] = [
  { key: 'list.item.energetic', point: { x: 0, y: D } },
  { key: 'list.item.excited', point: { x: DD, y: DD } },
  { key: 'list.item.pleasant', point: { x: D, y: 0 } },
  { key: 'list.item.calm', point: { x: DD, y: -DD } },
  { key: 'list.item.tired', point: { x: 0, y: -D } },
  { key: 'list.item.low', point: { x: -DD, y: -DD } },
  { key: 'list.item.unpleasant', point: { x: -D, y: 0 } },
  { key: 'list.item.tense', point: { x: -DD, y: DD } },
];

/**
 * The face's floor above font 1, in dp (E2E #87): below it the plate stops being a place to put a finger (3 × target.min).
 * At 1.0 the plate law's own minimum (plate.minDiameter) is the floor.
 */
export const PLATE_FACE_FLOOR = 144;

/** The room a plate may take in the scroll viewport: what is left after the padding, the step line and the two gaps. */
export function plateRoom(viewportHeight: number, stepLineHeight: number, gap: { readonly aiToVoice: number; readonly voiceToPlate: number; readonly plateToWell: number }): number {
  return viewportHeight - gap.aiToVoice - stepLineHeight - gap.voiceToPlate - gap.plateToWell;
}

/**
 * The plate's diameter sized to the room left (E2E #87, S1): the law's size (plateDiameter, which at 2.0 grows with the
 * rim band to 56 dp) cut down to `room`, never below the floor. `fits` is false when even the floor is taller than the
 * room, which is when the page scrolls (the Well stays pinned either way, so Continue is always on screen).
 */
export function plateDiameterFit(shortSide: number, fontScale: number, room: number): { readonly diameter: number; readonly fits: boolean } {
  const cap = plateDiameter(shortSide, fontScale);
  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const band = Math.max(BASE.plate.labelBand.min, BASE.plate.labelBand.min * scale);
  const floor = Math.min(cap, scale <= 1 ? BASE.plate.minDiameter : 2 * band + PLATE_FACE_FLOOR);
  const space = Number.isFinite(room) ? room : 0;
  const diameter = Math.max(floor, Math.min(cap, space));
  return { diameter, fits: diameter <= space };
}

/** The platform's touch slop in dp (Android ViewConfiguration): a touch that travels further is a drag, not a tap. */
export const TOUCH_SLOP = 8;

/** Did a touch that began at `from` travel past the slop to `to`? A point that is not a number is no tap. */
export function exceedsSlop(from: { readonly x: number; readonly y: number }, to: { readonly x: number; readonly y: number }): boolean {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return !(d <= TOUCH_SLOP);
}
