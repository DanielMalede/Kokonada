// The composition point (B1 P1 charter §0.1 "the composition root adapts the singletons to the ports";
// the full test build's integration seam). AppRoot binds the shell's own services over the real
// singletons (bindShellServices, below) and hands them to the integrator's `compose`, which returns one
// AppComposition: each page lane's adapter factory is called there, with the services it needs, and its
// screens are bound to their ports. Every slot is optional: a missing one falls back to a harmless
// default, so the app runs before every lane lands.
//
// Slots (AppComposition):
//   routes      the route table; default ROUTE_TABLE (src/app/routeTable.ts, C0), gated by RA-121
//   screens     per route name, the page's component bound to its ports by the integrator
//               (e.g. 'P2.session': () => <SessionPage session={sessionPort} health={healthStatePort} />);
//               a route left out keeps its route.ts component
//   nowPlaying  the injected strip (B2 G8-6; ShellPorts.nowPlaying), from the playback lane; absent, no strip
//   fallbacks   the boot routes' stand-ins while P10, P11 or P6 has not landed (default: fallbacks.tsx)
//   onLink      a delivered deep link's handler (P6's integrations return); true when it took the link
//   keyStatus   the gate's approved check (default heldKeyStatus); the test build's draft-overlay policy goes here
//   gateMode    'preview' in the test build (every route enters, R slots held); 'enforce' at the cutover
//   labMode     draws the held R slots' outlines and tags, so the test build shows where each goes
//   copyBudgets other pages' R budgets for the app copy port, from their copy/keys.ts
//   Providers   the pages' port contexts, mounted once above the navigator (every route reads its own)
//   wrapCopy    wraps the app copy port (the test build's draft overlay); absent, the catalogs alone
//   heldText    the words a held slot draws (the test build's drafts); absent, every held slot holds its budget
//
// Services (ShellServices, handed to compose):
//   store       the boot machine's store
//   shell       ShellPorts (auth, connection, ingest, lifecycle, links, splash, flags, motion, age, policy)
//   signIn      SignInPort (P11's page port)
//   onboarding  OnboardingPort (P10's page port)
//   session     logout() and deleteAccount() for P9: each runs the end through the machine
//   navigation  push(name, params), goBack(), openLegalDoc(doc) over the root navigator

import type { ComponentType, ReactNode } from 'react';
import type { CopyPort } from '../design/v2/copy/CopyPort.ts';
import type { HeldTextLookup } from '../design/v2/components/ReservedSlot/heldText.tsx';
import type { NowPlayingPorts, ShellPorts } from './ports/shell.ts';
import type { SignInPort } from './ports/signIn.ts';
import type { OnboardingPort } from './ports/onboarding.ts';
import type { BootRouteName, LegalDocName, PageRoute } from '../pages/P1/navigation/contract.ts';
import type { BootStore } from '../pages/P1/boot/useBoot.ts';
import type { GateMode, KeyStatus } from '../pages/P1/navigation/routeGate.ts';

export interface SessionControl {
  /** The person's own logout (P9): LOGGED_OUT, the server logout and the teardown, then the age route with no notice. */
  logout(): Promise<void>;
  /** The account deletion (P9): the DELETE; on a 2xx ACCOUNT_DELETED, then the age route with its notice. */
  deleteAccount(): Promise<{ readonly ok: boolean }>;
}

export interface ShellNavigation {
  push(name: string, params?: object): void;
  goBack(): void;
  openLegalDoc(doc: LegalDocName): void;
}

export interface ShellServices {
  readonly store: BootStore;
  readonly shell: ShellPorts;
  readonly signIn: SignInPort;
  readonly onboarding: OnboardingPort;
  readonly session: SessionControl;
  readonly navigation: ShellNavigation;
}

export interface AppComposition {
  readonly routes?: readonly PageRoute[];
  readonly screens?: Readonly<Partial<Record<string, ComponentType<object>>>>;
  readonly nowPlaying?: NowPlayingPorts;
  readonly fallbacks?: Readonly<Partial<Record<BootRouteName, ComponentType<object>>>>;
  readonly onLink?: (url: string) => boolean;
  readonly gateMode?: GateMode;
  /** The RA-121 'approved' check; default the catalogs' held status. The test build passes its draft-overlay policy. */
  readonly keyStatus?: KeyStatus;
  readonly labMode?: boolean;
  readonly copyBudgets?: Readonly<Record<string, { readonly chars: number; readonly lines: number }>>;
  readonly Providers?: ComponentType<{ readonly children?: ReactNode }>;
  readonly wrapCopy?: (base: CopyPort) => CopyPort;
  readonly heldText?: HeldTextLookup;
}

export type Compose = (services: ShellServices) => AppComposition;

/** The test build's defaults. */
export const TEST_BUILD_DEFAULTS = { gateMode: 'preview' as GateMode, labMode: true } as const;

/** The route table with each screen override applied. */
export function applyScreens(routes: readonly PageRoute[], screens: AppComposition['screens'] = {}): PageRoute[] {
  return routes.map((route) => {
    const own = screens[route.name];
    return own ? { ...route, component: own } : route;
  });
}
