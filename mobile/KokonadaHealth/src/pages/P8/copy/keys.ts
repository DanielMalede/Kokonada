// P8's copy keys (spec §6; charter §6). Every key is N: under P8-D B the page carries no T11 string. The one R use the
// spec names, P2's shared plate region words inside archive.row.a11y, has no key in the catalogs yet, so the row label
// speaks the count of points without their regions (reported; P2 owns those keys).

import type { CopySpec } from '../../../design/v2/copy/CopyPort.ts';

const N = { class: 'N' } as const;

export const ARCHIVE_COPY = {
  'archive.heading': N,
  'archive.hint': N,
  'archive.empty.title': N,
  'archive.empty.body': N,
  'archive.empty.action': N,
  'archive.loading.a11y': N,
  'archive.error.title': N,
  'archive.error.retry': N,
  'archive.refresh.error': N,
  'archive.more.loading': N,
  'archive.more.error': N,
  'archive.more.retry': N,
  'archive.source.points': N,
  'archive.source.heartRate': N,
  'archive.row.begin.hint': N,
  'archive.row.noStart': N,
  'archive.row.points.a11y': N,
  'archive.row.a11y': N,
  'time.today': N,
  'time.yesterday': N,
} as const satisfies CopySpec;

/** TEST BUILD ONLY: keys the catalogs do not carry yet; their words live in src/i18n/testBuildDraft.en.ts (archive.end, the end marker, DT-B3 designer review). */
export const ARCHIVE_DRAFT_COPY = {
  'archive.end': N,
} as const satisfies CopySpec;

export type ArchiveCopySpec = typeof ARCHIVE_COPY;
export type ArchiveKey = keyof ArchiveCopySpec;

type RKeys<S extends CopySpec> = { [K in keyof S]: S[K] extends { readonly class: 'R' } ? K : never }[keyof S] & string;

/** The page's R keys, derived from the spec above (RA-158): none. */
export const REGULATED_KEYS: readonly RKeys<ArchiveCopySpec>[] = (Object.keys(ARCHIVE_COPY) as ArchiveKey[]).filter(
  (key): key is RKeys<ArchiveCopySpec> => (ARCHIVE_COPY[key] as { readonly class: string }).class === 'R',
);
