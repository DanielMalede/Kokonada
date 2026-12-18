// The screens the pebble is placed for (layout.pebblePlacement) and which of them are legal or entry surfaces, which
// never wear a mood (R-07, T-08).
import { PEBBLE } from '../tokens/pebble.generated';

export const PLACEMENTS = PEBBLE.layout.pebblePlacement.screens;
export type ScreenId = keyof typeof PLACEMENTS;
export const SCREENS = Object.keys(PLACEMENTS) as ScreenId[];

type SurfaceName = (typeof PEBBLE.components.legalSurface.surfaces)[number];

/** Each legal surface the contract names, and the screens that draw it. A new surface in the contract fails the test until it is mapped. */
export const LEGAL_SURFACE_SCREENS: Readonly<Record<SurfaceName, readonly ScreenId[]>> = {
  splash: ['splash'],
  onboarding: ['onboarding'],
  age: ['age', 'ageBlocked'],
  'sign in': ['signIn', 'emailForm'],
  connect: ['connect'],
  consent: ['consent'],
  vault: ['vault'],
  about: ['about'],
  widget: ['widget'],
  documents: ['document'],
  'deletion pending': ['deletionPending'],
};

const LEGAL = new Set<ScreenId>(Object.values(LEGAL_SURFACE_SCREENS).flat());
export const isLegalScreen = (screen: ScreenId): boolean => LEGAL.has(screen);

/** Screens that are not legal surfaces of the contract but never wear a mood: what the phone shows to anyone who picks it up (prototype:382). */
export const ALWAYS_NEUTRAL_SCREENS: readonly ScreenId[] = ['lockScreen', 'appLock'];
/** The surface wears the neutral palette: a legal screen, or a lock screen. */
export const isNeutralScreen = (screen: ScreenId): boolean => LEGAL.has(screen) || ALWAYS_NEUTRAL_SCREENS.includes(screen);

/** The entry screens (prototype:383): the screens a person meets before any mood, whose ink has no quiet zone and wears the neutral palette. */
export const ENTRY_SCREENS: readonly ScreenId[] = ['splash', 'onboarding', 'age', 'ageBlocked', 'signIn', 'emailForm', 'connect', 'consent'];
export const isEntryScreen = (screen: ScreenId): boolean => ENTRY_SCREENS.includes(screen);

export type PebblePlacement = { cx: number; cy: number; r: number; opacity: number };

/** The placement in the contract's 390 by 844 frame, scaled to this screen (positions by each axis, radius by the smaller). */
export function placementFor(screen: ScreenId, width: number, height: number): PebblePlacement {
  const [x, y, r, opacity] = PLACEMENTS[screen];
  const sx = width / PEBBLE.layout.baseScreen.widthDp;
  const sy = height / PEBBLE.layout.baseScreen.heightDp;
  return { cx: x * sx, cy: y * sy, r: r * Math.min(sx, sy), opacity };
}
