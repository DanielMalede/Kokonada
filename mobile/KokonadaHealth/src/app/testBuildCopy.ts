// TEST BUILD ONLY (the owner's ruling of 2026-12-08: draft copy for his own test build, never to main). The draft overlay
// (src/i18n/testBuildDraft.{en,he}.ts) over the app's copy port: every key the overlay words resolves to its words (held
// R keys and placeholder N keys alike), every other key resolves as the catalogs say. The catalogs are never written,
// so the frozen-catalog pins (P3's INTERIM keys among them) still read them as they are. The composition root uses
// this only under TEST_BUILD (src/app/testBuild.ts).

import { createCopyPort, type Catalog, type CopyArgs, type CopyMode, type CopyPort, type CopyResult, type CopySpec } from '../design/v2/copy/CopyPort.ts';
import type { HeldTextLookup } from '../design/v2/components/ReservedSlot/heldText.tsx';
import { TEST_BUILD_DRAFT_EN } from '../i18n/testBuildDraft.en.ts';
import { TEST_BUILD_DRAFT_HE } from '../i18n/testBuildDraft.he.ts';
import { heldKeyStatus } from '../pages/P1/copy/appCopy.ts';
import type { KeyStatus } from '../pages/P1/navigation/routeGate.ts';

const own = (record: object, key: string): boolean => Object.prototype.hasOwnProperty.call(record, key);

/** The drafts for the port's locale: Hebrew for he, English otherwise (en and the en-XA pseudo-locale). */
export function testBuildOverlay(locale: string): Readonly<Record<string, string>> {
  return locale.startsWith('he') ? TEST_BUILD_DRAFT_HE : TEST_BUILD_DRAFT_EN;
}

/** The app port with the overlay first. The overlay's own messages are checked as N copy (strict builds throw on a bad one). */
export function createDraftCopyPort(base: CopyPort, overlay: Readonly<Record<string, string>>, options: { readonly mode?: CopyMode } = {}): CopyPort {
  const spec: Record<string, { class: 'N' }> = {};
  for (const key of Object.keys(overlay)) spec[key] = { class: 'N' };
  // The overlay port reads the drafts as the en catalogue: the copy port's only catalogue slot (D4-B). Its locale is
  // the base's, so the pseudo-locale still accents the drafts.
  const drafts = createCopyPort<CopySpec>({
    spec,
    catalogs: { en: overlay as Catalog },
    locale: base.locale,
    ...(options.mode !== undefined ? { mode: options.mode } : {}),
  });
  const resolve = (key: string, args?: CopyArgs): CopyResult => (own(overlay, key) ? drafts.resolve(key, args) : base.resolve(key as never, args));
  const text = (key: string, args?: CopyArgs): string => (own(overlay, key) ? drafts.text(key, args) : base.text(key as never, args));
  return { locale: base.locale, resolve, text } as CopyPort;
}

/** RA-121's status under the overlay: a worded key is approved; any other keeps the catalogs' held status. */
export function draftKeyStatus(worded: Iterable<string>, fallback: KeyStatus = heldKeyStatus): KeyStatus {
  const set = new Set(worded);
  return (key) => (set.has(key) ? 'approved' : fallback(key));
}

/** The held slots' words (ReservedSlot's HeldTextProvider): the overlay's message with no arguments, else null. */
export function draftHeldText(overlay: Readonly<Record<string, string>>): HeldTextLookup {
  return (key) => (own(overlay, key) ? overlay[key]! : null);
}
