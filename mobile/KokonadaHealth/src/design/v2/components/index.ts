// The F10 lanes for batch B1, the controls (PR-F10-B1a) and the chrome and legal components (PR-F10-B1b), for batch
// B2, the media, legal and Options components (PR-F10-B2), and for batch B3, the consent, dialog, mark and placeholder
// components (PR-F10-B3): the components the B1, B2 and B3 pages compose. Pages import from here; the components below import each other by file. The hero parts,
// InlineNotice, LegalReader and the Well keep their own entry points.
//
// index.ts is core.ts and media.ts together (coreMediaBarrels.test.ts): a page that draws no media imports core.ts, so
// its graph never reaches the media group.

export * from './core.ts';
export * from './media.ts';
