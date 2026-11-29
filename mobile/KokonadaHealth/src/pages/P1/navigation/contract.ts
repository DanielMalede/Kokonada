// P1's navigation contract (B1 P1 charter §5 `contract.ts`; PR-SEAMS). One of P1's three leaf seams every
// page may import (§0.1). Types only, importing nothing but react's types and the type-only ports.
//
// The shared port types live in src/app/ports/shell.ts and are re-exported here: dependencies point one way,
// pages -> app/ports, and nothing App.tsx or index.js reaches imports from src/pages (OPS-506).

import type { ComponentType } from 'react';

export type {
  AgePort,
  ConnectionCause,
  ConnectionPort,
  ConnectionView,
  ExitCause,
  IngestPort,
  LegalDoc,
  LegalDocName,
  LegalDocSection,
  LifecyclePort,
  NowPlayingPorts,
  PolicyPort,
  ShellAuthPort,
  ShellFlagsPort,
  ShellLinksPort,
  ShellPorts,
  ShellProfile,
  SplashPort,
  StripPlacement,
} from '../../../app/ports/shell.ts';

/** The four navigator groups (§5 RootStack): the boot group, the tabs, the pushed group and the modal group. */
export type RouteGroup = 'boot' | 'tabs' | 'pushed' | 'modal';

/** The boot machine's interactive routes, each drawn by its page (§4). */
export type BootRouteName = 'age' | 'ageBlocked' | 'signIn' | 'onboarding' | 'connect';

/** The three root tabs (§5 MainTabs): Session, Body and Archive. */
export type TabName = 'session' | 'body' | 'archive';

/** (R2b, items 81 and 95) The end reason the machine carries (§4). */
export type EndReason = 'none' | 'loggedOut' | 'sessionEnded' | 'accountDeleted';

/** (R3, item 95) What the age page may draw above the question. */
export type AgeNotice = EndReason | 'signInIncomplete';

/**
 * Every route and its params, augmentable: each page declares its own routes into this interface from its
 * route.ts (`declare module '<…>/pages/P1/navigation/contract.ts' { interface PageRoutes { 'P2.session':
 * undefined } }`), so the route table is typed without P1 importing any page.
 */
export interface PageRoutes {}

/** A route name a page declared. */
export type PageRouteName = Extract<keyof PageRoutes, string>;

/**
 * One row of the route table (§5). `regulatedKeys` is required (R2b, RA-158): the page's R keys from its
 * copy/keys.ts, derived and never hand-listed. The production ROUTE_TABLE accepts a route only when every
 * key in it is approved (RA-121, shadow.regulatedSlots).
 */
export interface PageRoute<RKey extends string = string> {
  readonly name: PageRouteName;
  readonly group: RouteGroup;
  readonly component: ComponentType<object>;
  readonly tab?: TabName;
  readonly boot?: BootRouteName;
  /** The screen draws a field: the chrome is transparent over it, in flow otherwise. */
  readonly field?: boolean;
  /** The screen is the now-playing screen: no strip over it (P1-L B, R-P3-1). */
  readonly showsNowPlaying?: boolean;
  readonly regulatedKeys: readonly RKey[];
}

/** A rectangle in window coordinates, in dp. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The chrome's measured rectangles (§5 MainTabs, ChromeHost; B2 P2 §3 "Quiet zones"): the avatar, the strip
 * and NavBar together, the shell's notice slot, and the strip alone, for a modal's clearance. A rect is null
 * while that piece is absent; useChromeRects() is null as a whole before the first layout.
 */
export interface ChromeRects {
  readonly avatar: Rect | null;
  readonly navAndStrip: Rect | null;
  readonly notice: Rect | null;
  readonly strip: Rect | null;
}

/** What ChromeHost provides: the current rects and a change subscription (useChromeRects reads it). */
export interface ChromeRectsSource {
  get(): ChromeRects | null;
  subscribe(onChange: () => void): () => void;
}

/** What each screen layout provides from its navigator's focus (useScreenFocus reads it). */
export interface ScreenFocusSource {
  get(): boolean;
  subscribe(onChange: () => void): () => void;
}
