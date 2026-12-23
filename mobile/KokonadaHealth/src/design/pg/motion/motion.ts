// Motion values and the reduced-motion plan (T-15, T-16). One function turns the OS setting into every duration and
// scale a component animates with, so a component never branches on the setting itself and a test can read the whole
// plan. Values are the contract's (motion.*); with reduced motion on, nothing runs longer than the 200 ms crossfade and
// the press scale, the breath, the field, sheets, dialogs, toasts and the scrim do not animate at all.
import { breathScale as inkBreath } from '../ink/pebbleModel';
import { PEBBLE } from '../tokens/pebble.generated';

const M = PEBBLE.motion;

/** A CSS cubic-bezier's four numbers. */
export type Curve = readonly number[];
/** The CSS keywords the prototype leaves to the browser: `ease` (its fades, presses and slides) and `ease-out` (the touch ring). */
export const EASE: Curve = [0.25, 0.1, 0.25, 1];
export const EASE_OUT: Curve = [0, 0, 0.58, 1];
export const LINEAR: Curve = [0, 0, 1, 1];

// Read from docs/build-plan/prototype.html where the token contract has no name for it, or another number (its line beside it).
const PROTO = {
  sheetRiseMs: 380, // :80 .sheet rise .38s (the contract still says 320)
  popFromYDp: 8, // :96 @keyframes pop translate(.., 8px)
  popFromScale: 0.97, // :96 scale(.97)
  rowPressMs: 200, // :117 button.row background-color .2s
  stepDotMs: 200, // :151 .step5 button i transform .2s
  touch: { durationMs: 600, fromScale: 0.4, toScale: 1.3, sizeDp: 44 }, // :91-92 .touchfx
  skeletonMs: 1600, // :102 .skel 1.6s linear infinite
  lateFade: { delayMs: 450, durationMs: 350 }, // :102 .efade>* fade .35s .45s
  leaveMs: 240, // a dialog and a toast leave as the sheet falls (the round's ruling; the prototype cuts)
  toastPerCharMs: 1000 / 14, // :368 max(4, length / 14) seconds
} as const;

export type MotionPlan = {
  readonly press: { readonly durationMs: number; readonly scale: number; readonly easing: Curve };
  /** A pressed row's colour coming and going (it has no scale). */
  readonly rowPressMs: number;
  readonly sheet: { readonly riseMs: number; readonly fallMs: number; readonly easing: readonly number[] };
  readonly dialog: { readonly popMs: number; readonly fromScale: number; readonly fromTranslateYDp: number; readonly easing: readonly number[] };
  readonly enter: { readonly durationMs: number; readonly fromTranslateYDp: number; readonly easing: readonly number[] };
  /** A dialog and a toast going: the pop, backwards. */
  readonly leaveMs: number;
  readonly scrimFadeMs: number;
  readonly toastPopMs: number;
  /** The toast and the coach mark start this far down and this small, as the dialog does. */
  readonly popFrom: { readonly translateYDp: number; readonly scale: number };
  readonly stepDotMs: number;
  /** The ring under a finger; 0 ms draws none. */
  readonly touch: { readonly durationMs: number; readonly fromScale: number; readonly toScale: number; readonly sizeDp: number };
  /** One pass of the skeleton's light; 0 holds it still. */
  readonly skeletonMs: number;
  /** A legal screen's parts arrive after the pebble has glided away. */
  readonly lateFade: { readonly delayMs: number; readonly durationMs: number };
  readonly toggleSlideMs: number;
  readonly stateChangeMs: number;
  readonly pebbleGlideMs: number;
  readonly screenTransition: { readonly kind: 'crossfade' | 'enter'; readonly durationMs: number };
  readonly fieldFrozen: boolean;
  readonly breathRunning: boolean;
  readonly touchBloom: 'plain-colour' | 'bloom';
};

export function motionPlan(reducedMotion: boolean): MotionPlan {
  if (reducedMotion) {
    return {
      press: { durationMs: 0, scale: 1, easing: EASE },
      rowPressMs: 0,
      sheet: { riseMs: 0, fallMs: 0, easing: M.sheet.easing },
      dialog: { popMs: 0, fromScale: 1, fromTranslateYDp: 0, easing: M.dialog.easing },
      enter: { durationMs: 0, fromTranslateYDp: 0, easing: M.enter.easing },
      leaveMs: 0,
      scrimFadeMs: 0,
      toastPopMs: 0,
      popFrom: { translateYDp: 0, scale: 1 },
      stepDotMs: 0,
      touch: { ...PROTO.touch, durationMs: 0 },
      skeletonMs: 0,
      lateFade: { delayMs: 0, durationMs: 0 },
      toggleSlideMs: 0,
      stateChangeMs: M.stateChange,
      pebbleGlideMs: 0,
      screenTransition: { kind: 'crossfade', durationMs: M.reducedMotion.screenTransition.durationMs },
      fieldFrozen: true,
      breathRunning: false,
      touchBloom: 'plain-colour',
    };
  }
  return {
    press: { durationMs: M.press.durationMs, scale: M.press.scale, easing: EASE },
    rowPressMs: PROTO.rowPressMs,
    sheet: { riseMs: PROTO.sheetRiseMs, fallMs: M.sheet.fallMs, easing: M.sheet.easing },
    dialog: { popMs: M.dialog.popMs, fromScale: M.dialog.fromScale, fromTranslateYDp: PROTO.popFromYDp, easing: M.dialog.easing },
    enter: { durationMs: M.enter.durationMs, fromTranslateYDp: M.enter.fromTranslateYDp, easing: M.enter.easing },
    leaveMs: PROTO.leaveMs,
    scrimFadeMs: M.scrimFadeMs,
    toastPopMs: M.toast.popMs,
    popFrom: { translateYDp: PROTO.popFromYDp, scale: PROTO.popFromScale },
    stepDotMs: PROTO.stepDotMs,
    touch: PROTO.touch,
    skeletonMs: PROTO.skeletonMs,
    lateFade: PROTO.lateFade,
    toggleSlideMs: M.toggleSlide,
    stateChangeMs: M.stateChange,
    pebbleGlideMs: M.pebbleGlide.durationMs,
    screenTransition: { kind: 'enter', durationMs: M.enter.durationMs },
    fieldFrozen: false,
    breathRunning: true,
    touchBloom: 'bloom',
  };
}

/**
 * The pebble's scale at `tMs`: the ink's own breath (pebbleModel: 1 to 1.02 in 2.4 s and back in 3.6), so there is one breath
 * in the app. It has one input, time, and no body signal reaches it (DEC-207); reduced motion stops it at 1.
 */
export function breathScale(tMs: number, reducedMotion: boolean): number {
  return reducedMotion ? 1 : inkBreath(tMs / 1000);
}

/** How long a toast stays: 4 s, or a second for every 14 letters when it is longer (the prototype's reading time). */
export function toastMs(text: string): number {
  return Math.max(M.toast.minVisibleMs, Math.round(text.length * PROTO.toastPerCharMs));
}
