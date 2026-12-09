// P14's adapter (B3 P14 charter §1 "Ports and adapters"): AboutPort over React Native's Linking and the shell's links
// port. The composition root builds it once and hands it to P14's routes through AboutPortsProvider.
//
//   · The mail and the web-deletion link go through Linking.openURL; a rejection resolves { ok: false } and the page
//     shows the address as selectable text. canOpenURL is never called (RA-121): on Android 11+ it answers false
//     without a <queries> entry even where a mail app exists.
//   · The contact is the bound privacy contact (DEC-194 item 22). The held branch's `legal.privacyContact` replaces
//     PRIVACY_CONTACT when it lands; until then this is its one spelling in the app.
//   · The version is the native versionName and versionCode (appVersion.ts); the commit is null until P14-B's
//     generated build info lands.

import { Linking } from 'react-native';
import { APP_VERSION_CODE, APP_VERSION_NAME } from '../../appVersion.ts';
import type { AboutPort, AboutVersion, OpenResult } from '../ports/about.ts';
import type { CatalogLanguage } from '../ports/common.ts';
import type { LegalDocName, ShellLinksPort } from '../ports/shell.ts';

/** DEC-194 item 22: the address people write to, for their data, the app, misuse and accessibility. */
export const PRIVACY_CONTACT = 'privacy@kokonada.com';

/** The one Linking member the adapter uses. */
export interface UrlOpener {
  openURL(url: string): Promise<unknown>;
}

export interface AboutAdapterDeps {
  readonly links: ShellLinksPort;
  /** The catalog the page renders in, so a document counts as bundled only in that language. */
  readonly language: CatalogLanguage;
  /** Defaults to React Native's Linking. */
  readonly linking?: UrlOpener;
  /** Defaults to appVersion.ts, with no commit. */
  readonly version?: AboutVersion;
  /** The hosted web-deletion page; null (the default) while it is not hosted (CMP-082). */
  readonly webDeletionUrl?: string | null;
  /** True only while a Garmin surface ships with the official tile (CA-B3W2-04). Defaults to false. */
  readonly garminSurface?: () => boolean;
}

async function open(linking: UrlOpener, url: string): Promise<OpenResult> {
  try {
    await linking.openURL(url);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function createAboutAdapter(deps: AboutAdapterDeps): AboutPort {
  const linking = deps.linking ?? Linking;
  const version: AboutVersion = deps.version ?? { name: APP_VERSION_NAME, code: APP_VERSION_CODE, commit: null };
  const webDeletionUrl = deps.webDeletionUrl ?? null;
  const garmin = deps.garminSurface ?? (() => false);
  return {
    version: () => version,
    contactAddress: PRIVACY_CONTACT,
    openMail: () => open(linking, `mailto:${PRIVACY_CONTACT}`),
    webDeletionUrl,
    openWebDeletion: () => (webDeletionUrl === null ? Promise.resolve({ ok: false }) : open(linking, webDeletionUrl)),
    legalDocBundled: (doc: LegalDocName) => deps.links.resolveLegalDoc(doc, deps.language) !== null,
    openLegalDoc: (doc: LegalDocName) => deps.links.openLegalDoc(doc),
    garminSurface: garmin,
  };
}

export interface AboutPortFake extends AboutPort {
  /** Every URL the fake was asked to open, in order. */
  readonly opened: readonly string[];
  /** Every document the fake was asked to open, in order. */
  readonly docs: readonly LegalDocName[];
  /** From now on every open resolves { ok: false } (true) or { ok: true } (false). */
  failOpens(fail: boolean): void;
}

export interface AboutPortFakeOptions {
  readonly version?: AboutVersion;
  readonly webDeletionUrl?: string | null;
  readonly bundled?: readonly LegalDocName[];
  readonly garminSurface?: boolean;
}

/** A plain, stateful fake for tests and the lab: it opens nothing, records each open and fails them on demand. */
export function createAboutPortFake(options: AboutPortFakeOptions = {}): AboutPortFake {
  const opened: string[] = [];
  const docs: LegalDocName[] = [];
  let fail = false;
  const webDeletionUrl = options.webDeletionUrl ?? null;
  const bundled = options.bundled ?? [];
  const record = (url: string): Promise<OpenResult> => {
    opened.push(url);
    return Promise.resolve(fail ? { ok: false } : { ok: true });
  };
  return {
    opened,
    docs,
    failOpens: (next) => {
      fail = next;
    },
    version: () => options.version ?? { name: APP_VERSION_NAME, code: APP_VERSION_CODE, commit: null },
    contactAddress: PRIVACY_CONTACT,
    openMail: () => record(`mailto:${PRIVACY_CONTACT}`),
    webDeletionUrl,
    openWebDeletion: () => (webDeletionUrl === null ? Promise.resolve({ ok: false }) : record(webDeletionUrl)),
    legalDocBundled: (doc) => bundled.includes(doc),
    openLegalDoc: (doc) => {
      docs.push(doc);
    },
    garminSurface: () => options.garminSurface ?? false,
  };
}
