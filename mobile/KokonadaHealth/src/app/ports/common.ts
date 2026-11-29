// The types every port shares (PR-SEAMS). Types only: a page that imports a port pulls no runtime code
// (B1 charter §0.1, DEC-088). Dependencies point one way, pages -> app/ports (OPS-506): no file under
// src/app/ports/ imports from src/pages/, not even a type (src/app/ports/__tests__/ports.test.ts).

/** Stops the calls a subscribe started. */
export type Unsubscribe = () => void;

/**
 * Called after a port's view changed; the reader asks the port again. Every subscribe on a port keeps
 * this contract, so a page can read a port through useSyncExternalStore.
 */
export type OnChange = () => void;

/**
 * The language of the catalog a page rendered, never the device setting (P1 §7, REG-P1-R2-1 (d); P11 C7,
 * item 93). The age consent, the terms language and the legal reader all take it from the page.
 */
export type CatalogLanguage = 'en' | 'he';

/** A per-account device write (C8: "writes return their results"). A failure is a state the page draws. */
export type WriteResult = { readonly ok: true } | { readonly ok: false };
