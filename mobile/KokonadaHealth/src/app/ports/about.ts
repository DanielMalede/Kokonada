// P14's port (B3 P14 charter §1 SHARED BASE "Ports and adapters", §3, §4; RA-121, RA-139 a). Types only: the about
// adapter (src/app/adapters/aboutAdapter.ts) binds it over React Native's Linking and the shell's links port.
//
//   · The two documents open in P1's reader through openLegalDoc and cannot fail; each row shows only once its
//     document is bundled (M4, regulatory P14-M5).
//   · The mail and the web-deletion link go through openURL, and a rejection is a result the page draws (the address
//     as selectable text). canOpenURL is never called (RA-121).
//   · The page never holds an address of its own: the contact is the bound privacy contact, and the mailto carries it
//     exactly, with nothing appended (compliance P14 Must 5).

import type { ComponentType } from 'react';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import type { LegalDocName } from './shell.ts';

/** What an open through the OS came to: a rejection is drawn, never thrown. */
export type OpenResult = { readonly ok: true } | { readonly ok: false };

/** The version line's fields (QA-164): the native versionName and versionCode, and the commit once P14-B lands. */
export interface AboutVersion {
  readonly name: string;
  readonly code: number;
  /** Null while the build carries no commit (the P14-B stub): the build-ID line collapses. */
  readonly commit: string | null;
}

export interface AboutPort {
  version(): AboutVersion;
  /** The bound privacy contact (DEC-194 item 22), shown and mailed exactly. */
  readonly contactAddress: string;
  /** Opens `mailto:<contactAddress>`, nothing appended. */
  openMail(): Promise<OpenResult>;
  /** The hosted web-deletion page, or null while it is not hosted (CMP-082): the row is then held. */
  readonly webDeletionUrl: string | null;
  /** Opens webDeletionUrl in the browser; { ok: false } when it is not hosted or the OS refuses. */
  openWebDeletion(): Promise<OpenResult>;
  /** True once the document is bundled for the catalog the page rendered (M4). */
  legalDocBundled(doc: LegalDocName): boolean;
  /** P1's reader, over whatever the machine resolves. */
  openLegalDoc(doc: LegalDocName): void;
  /** True only while a Garmin surface ships with the official tile (CA-B3W2-04); otherwise the trademark line is absent. */
  garminSurface(): boolean;
}

/** What P1's AppRoot hands P14's routes. */
export interface AboutPorts {
  readonly about: AboutPort;
  readonly motion: MotionPorts;
  /** P12's BrandMark, drawn at the size given (brand.mark.page); absent, the header shows the wordmark alone. */
  readonly Mark?: ComponentType<{ readonly size: number }>;
}
