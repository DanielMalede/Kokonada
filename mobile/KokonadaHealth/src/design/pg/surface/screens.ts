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
  documents: ['document', 'notif'],
  'deletion pending': ['deletionPending'],
};

const LEGAL = new Set<ScreenId>(Object.values(LEGAL_SURFACE_SCREENS).flat());
export const isLegalScreen = (screen: ScreenId): boolean => LEGAL.has(screen);

/** Screens that are not legal surfaces of the contract but never wear a mood: what the phone shows to anyone who picks it up (prototype:382). */
export const ALWAYS_NEUTRAL_SCREENS: readonly ScreenId[] = ['lockScreen', 'appLock'];

/** The entry screens (prototype:383): the screens a person meets before any mood, whose ink has no quiet zone and wears the neutral palette. */
export const ENTRY_SCREENS: readonly ScreenId[] = ['splash', 'onboarding', 'age', 'ageBlocked', 'signIn', 'emailForm', 'connect', 'consent', 'hcEntry', 'remote', 'termsNo', 'crash', 'update', 'down'];
export const isEntryScreen = (screen: ScreenId): boolean => ENTRY_SCREENS.includes(screen);

/** The surface wears the neutral palette: a legal screen, a lock screen, or an entry screen. */
export const isNeutralScreen = (screen: ScreenId): boolean => LEGAL.has(screen) || ALWAYS_NEUTRAL_SCREENS.includes(screen) || ENTRY_SCREENS.includes(screen);

export type PebblePlacement = { cx: number; cy: number; r: number; opacity: number };

/** Sign-in at large text (prototype LAYL :1427): above 100% the pebble rises to 236 at r 56 so the buttons fit; at 200%
 *  it stands at 200 with no pebble. [cy, r] at the 390 by 844 base; cx and ink stay the contract's. */
const SIGN_IN_LARGE: readonly [number, number] = [236, 56];
const SIGN_IN_200: readonly [number, number] = [200, 0];
const LARGE_TEXT_FROM = 1;
const TEXT_200 = 2;

/** The app's first frame (prototype sc :389): the pebble starts here, then glides to the first screen's place. */
const FIRST_PLACE: readonly [number, number, number, number] = [195, 360, 98, 1];
export function firstPlacement(width: number, height: number): PebblePlacement {
  const [x, y, r, opacity] = FIRST_PLACE;
  const sx = width / PEBBLE.layout.baseScreen.widthDp;
  const sy = height / PEBBLE.layout.baseScreen.heightDp;
  return { cx: x * sx, cy: y * sy, r: r * Math.min(sx, sy), opacity };
}

/** The placement in the contract's 390 by 844 frame, scaled to this screen (positions by each axis, radius by the smaller). */
export function placementFor(screen: ScreenId, width: number, height: number, fontScale = 1): PebblePlacement {
  const [x, y0, r0, opacity] = PLACEMENTS[screen];
  const [y, r] = screen === 'signIn' && fontScale > LARGE_TEXT_FROM ? (fontScale >= TEXT_200 ? SIGN_IN_200 : SIGN_IN_LARGE) : [y0, r0];
  const sx = width / PEBBLE.layout.baseScreen.widthDp;
  const sy = height / PEBBLE.layout.baseScreen.heightDp;
  return { cx: x * sx, cy: y * sy, r: r * Math.min(sx, sy), opacity };
}
