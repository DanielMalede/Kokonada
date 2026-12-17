// Motion values and the reduced-motion plan (T-15, T-16). One function turns the OS setting into every duration and
// scale a component animates with, so a component never branches on the setting itself and a test can read the whole
// plan. Values are the contract's (motion.*); with reduced motion on, nothing runs longer than the 200 ms crossfade and
// the press scale, the breath, the field, sheets, dialogs, toasts and the scrim do not animate at all.
import { PEBBLE } from '../tokens/pebble.generated';

const M = PEBBLE.motion;

export type MotionPlan = {
  readonly press: { readonly durationMs: number; readonly scale: number };
  readonly sheet: { readonly riseMs: number; readonly fallMs: number; readonly easing: readonly number[] };
  readonly dialog: { readonly popMs: number; readonly fromScale: number; readonly easing: readonly number[] };
  readonly enter: { readonly durationMs: number; readonly fromTranslateYDp: number; readonly easing: readonly number[] };
  readonly scrimFadeMs: number;
  readonly toastPopMs: number;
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
      press: { durationMs: 0, scale: 1 },
      sheet: { riseMs: 0, fallMs: 0, easing: M.sheet.easing },
      dialog: { popMs: 0, fromScale: 1, easing: M.dialog.easing },
      enter: { durationMs: 0, fromTranslateYDp: 0, easing: M.enter.easing },
      scrimFadeMs: 0,
      toastPopMs: 0,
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
    press: { durationMs: M.press.durationMs, scale: M.press.scale },
    sheet: { riseMs: M.sheet.riseMs, fallMs: M.sheet.fallMs, easing: M.sheet.easing },
    dialog: { popMs: M.dialog.popMs, fromScale: M.dialog.fromScale, easing: M.dialog.easing },
    enter: { durationMs: M.enter.durationMs, fromTranslateYDp: M.enter.fromTranslateYDp, easing: M.enter.easing },
    scrimFadeMs: M.scrimFadeMs,
    toastPopMs: M.toast.popMs,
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
 * The pebble's scale at `tMs`: a 6 s breath of plus or minus 2% (a slow inhale over 40% of the period, then out). It has
 * one input, time. It is never tied to the heart rate (DEC-207); reduced motion stops it at 1.
 */
export function breathScale(tMs: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  const { periodMs, scaleAmplitude, inhaleFraction } = M.pebbleBreath;
  const phase = (((tMs % periodMs) + periodMs) % periodMs) / periodMs;
  const eased = phase < inhaleFraction
    ? 0.5 - 0.5 * Math.cos((Math.PI * phase) / inhaleFraction)
    : 0.5 + 0.5 * Math.cos((Math.PI * (phase - inhaleFraction)) / (1 - inhaleFraction));
  return 1 + scaleAmplitude * (2 * eased - 1);
}
