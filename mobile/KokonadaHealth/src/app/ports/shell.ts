// The shell's ports (B1 P1 charter §5 `contract.ts`, §3, §4; PR-SEAMS). ShellPorts is what the composition
// root (src/app/**, reached only from the cutover on) hands P1's ShellRoot; the shell adapter binds each
// member over the v1 singletons. Its types live here, not in P1's contract.ts, so that the ports never
// import from src/pages (OPS-506): contract.ts re-exports them for the pages.
//
// Types only. The members the charter names are frozen as named; where the charter names a member but not
// its shape, the shape below is the smallest one its §3 field table reads, and the shell adapter's Q1
// contract test (src/app/__tests__/, P1's lane) pins it to the v1 module it adapts.

import type { ComponentType } from 'react';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import type { CatalogLanguage, OnChange, Unsubscribe, WriteResult } from './common.ts';

/** (R2b, item 81) Why a pre-sign-in root was left: back, Close on ageBlocked, or the app going to the background. */
export type ExitCause = 'back' | 'close' | 'background';

/** (R2b, DEC-194 item 88) The two bundled documents the legal reader shows. */
export type LegalDocName = 'privacy' | 'terms';

/** One section of a bundled document; TalkBack moves heading by heading (§6). */
export interface LegalDocSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

/**
 * (R3, P1-R2-3, P1-R2-5) A bundled document, structured. It has no address field: the route passes the
 * bound PRIVACY_POLICY_URL or TERMS_OF_USE_URL to the reader as a prop, so legalLinks.ts stays the one
 * source of the address. `version` is the document's own integer version (C10), `dateLabel` the date its
 * top line shows (`legal.reader.version`, P1-R2-6).
 */
export interface LegalDoc {
  readonly doc: LegalDocName;
  readonly language: CatalogLanguage;
  readonly version: number;
  readonly dateLabel: string;
  readonly title: string;
  readonly sections: readonly LegalDocSection[];
}

/** (R2, R2b, RA-154, RA-159) The age step's port. The page never reads AppState: the lifecycle's background report feeds the exit. */
export interface AgePort {
  /** max is the trusted current year, min that year minus 120; it never reveals the threshold (regulatory P11-2). */
  yearBounds(): { readonly min: number; readonly max: number };
  /**
   * The person's answer, with the box read at press time. The adapter ignores a submit without `consented`
   * (0 effects). `language` is the catalog the page rendered.
   */
  submit(answer: { readonly month: number; readonly year: number; readonly consented: true; readonly language: CatalogLanguage }): void;
  /** Dispatches PRE_SIGNIN_EXIT{cause} before the default back handler runs. No page can ask for the sign-in reset. */
  exit(cause: ExitCause): void;
}

/** (R2b, R3, DEC-194 items 88 and 89) The two documents open inside the app; pages call this instead of openURL for them. */
export interface ShellLinksPort {
  /** Pushes the modal P1.legalDoc{doc} over whatever the machine resolves, with no session too. */
  openLegalDoc(doc: LegalDocName): void;
  /** The structured document, or null while none is bundled. src/app/** binds the real documents; the lab binds the sample. */
  resolveLegalDoc(doc: LegalDocName, language: CatalogLanguage): LegalDoc | null;
}

/** The connection's cause when it is down (C4: a refused handshake, a dropped socket, the storm cap). The copy is cause-neutral (P1-N A). */
export type ConnectionCause = 'network' | 'refused' | 'storm';

/** §3 "Banner": ConnectionView is up, connecting, or down with a cause and retryAfterMs. */
export type ConnectionView =
  | { readonly status: 'up' }
  | { readonly status: 'connecting' }
  | { readonly status: 'down'; readonly cause: ConnectionCause; readonly retryAfterMs: number | null };

/** §3 "Banner" and "Retry". retryAfterMs reads authSession's read-only refreshHold() (C1). */
export interface ConnectionPort {
  view(): ConnectionView;
  subscribe(onChange: OnChange): Unsubscribe;
  /** "Try again". Inside the hold it makes no request (RA-136). */
  reconnect(): void;
}

/** §3 "Readings notice": the ingest port, rate-limited on a monotonic clock (C6). */
export interface IngestPort {
  /** A rejected reading is waiting to be told, at most once per window. */
  pending(): boolean;
  subscribe(onChange: OnChange): Unsubscribe;
  dismiss(): void;
}

/** §3 "Avatar": a monogram from profile.displayName only. The type has no avatarUrl (RA-125, shadow.noAvatarUrl). */
export interface ShellProfile {
  readonly displayName: string | null;
}

/** The session facts the shell draws. A page never holds a uid or a token. */
export interface ShellAuthPort {
  /** Null while /me is pending: the person glyph shows. */
  profile(): ShellProfile | null;
  subscribe(onChange: OnChange): Unsubscribe;
}

/** The app's foreground state. Only the shell adapter turns a background into PRE_SIGNIN_EXIT (§4). */
export interface LifecyclePort {
  active(): boolean;
  subscribe(onChange: OnChange): Unsubscribe;
}

/** §4 invariant 8: one splash hide per native showing. */
export interface SplashPort {
  hide(): void;
}

/**
 * The per-account flags (C2 phase 1, C8), for this record's uid: the adapter binds the uid, a page never
 * passes one. P6 reads connectResolved and moodOnly (B3 P6 charter §1); P10's Begin and Skip mark the
 * onboarding seen (P10 §3).
 */
export interface ShellFlagsPort {
  connectResolved(): boolean;
  moodOnly(): boolean;
  subscribe(onChange: OnChange): Unsubscribe;
  markOnboardingSeen(): Promise<WriteResult>;
}

/** (R3, items 92, 96 and 97) The policy notice, over policyNotice.ts. No page other than the shell reads it. */
export interface PolicyPort {
  view(): { readonly show: boolean; readonly version: number | null };
  dismiss(): void;
}

/** Where the injected strip sits (§6 "Strip"): above the NavBar on tabs, at the bottom of pushed screens and of modals. */
export type StripPlacement = 'tabs' | 'pushed' | 'modal';

/** (R2, architect G4 P1-5) The strip, injected; it owns its own presence, and ChromeHost reads only its laid-out height. */
export interface NowPlayingPorts {
  readonly Strip: ComponentType<{ readonly placement: StripPlacement }>;
}

/** §5: ShellPorts{auth, connection, ingest, lifecycle, links, splash, flags, motion, nowPlaying?, age} plus (R3) policy. */
export interface ShellPorts {
  readonly auth: ShellAuthPort;
  readonly connection: ConnectionPort;
  readonly ingest: IngestPort;
  readonly lifecycle: LifecyclePort;
  readonly links: ShellLinksPort;
  readonly splash: SplashPort;
  readonly flags: ShellFlagsPort;
  readonly motion: MotionPorts;
  /** Absent while no playback seam is bound: no media component and no ports/playback.ts enters P1's closure (§1). */
  readonly nowPlaying?: NowPlayingPorts;
  readonly age: AgePort;
  readonly policy: PolicyPort;
}
