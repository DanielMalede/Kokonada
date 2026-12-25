// The few colours the prototype writes into its components and the token contract does not name yet, in one place with the
// line each comes from (docs/build-plan/prototype.html). When the contract takes one, it leaves this file.
/* eslint-disable kokonada/no-color-literals -- this is the one list of prototype colours that have no token; each names its line */
import type { Theme } from '../color/mood';

export const WHITE = '#FFFFFF';
/** The day ink, also the letter on the large avatar (:36, :149). */
export const INK = '#0E1B25';

type ByTheme = Readonly<Record<Theme, string>>;
/** .row:active (:119); by day the prototype's white shows nothing on white glass, so the day uses its ink. */
export const PRESS_WASH: ByTheme = { night: 'rgba(255,255,255,0.05)', day: 'rgba(14,27,37,0.05)' };
/** .skel (:102). */
/** A text area (prototype textarea, :88): white at 6% in both themes; the box is flat. */
export const TEXT_AREA_WASH = 'rgba(255,255,255,0.06)';
export const SKELETON_LIGHT: ByTheme = { night: 'rgba(255,255,255,0.06)', day: 'rgba(10,30,45,0.07)' };
/** .coach border (:167-168). */
export const COACH_BORDER: ByTheme = { night: 'rgba(255,255,255,0.22)', day: 'rgba(14,27,37,0.14)' };
export const COACH_SHADOW = '0px 14px 40px rgba(0,0,0,0.35)';
/** A moment with no taps (:704). */
export const EMPTY_ORB: ByTheme = { night: 'rgba(255,255,255,0.12)', day: 'rgba(14,27,37,0.12)' };
/** The avatar's edge by day (:205) and its letter's two shadows by night (.mp :124): one all round it, one close under it. */
export const AVATAR_DAY_RING = 'inset 0px 0px 0px 1px rgba(14,27,37,0.4)';
export const AVATAR_LETTER_HALO = 'rgba(0,0,0,0.7)';
export const AVATAR_LETTER_SHADOW = 'rgba(0,0,0,0.8)';
/** .dot (:65). */
export const DOT_GLOW = '0px 0px 6px rgba(255,255,255,0.85)';
/** .sw::after shadow while it is off (:68). */
export const THUMB_SHADOW = '0px 1px 4px rgba(0,0,0,0.25)';
/** The chosen tab's pill (:59-60). */
export const TAB_ON: ByTheme = { night: 'rgba(255,255,255,0.12)', day: 'rgba(14,27,37,0.07)' };
/** A step that is not chosen (.step5 i :141: var(--s2), which has no value of its own by day). */
export const STEP_OFF = '#10212D';
/** .sheet.morebelow .sbar::before (:206). */
export const MORE_BELOW: Readonly<Record<Theme, { from: string; to: string }>> = {
  night: { from: 'rgba(14,26,36,0)', to: 'rgba(14,26,36,0.55)' },
  day: { from: 'rgba(240,244,247,0)', to: 'rgba(240,244,247,0.9)' },
};
/** SYS (:1043): Android's own sheet, drawn. Its blue on white is under 4.5:1 by day, so the day's quiet button takes the dark blue. */
export const SYSTEM_SHEET: Readonly<Record<Theme, { ground: string; quiet: string }>> = {
  night: { ground: '#1D2326', quiet: '#A8C7FA' },
  day: { ground: '#FFFFFF', quiet: '#062E6F' },
};
export const SYSTEM_BUTTON = { fill: '#A8C7FA', text: '#062E6F' } as const;
