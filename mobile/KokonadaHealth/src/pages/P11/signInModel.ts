// P11's model (B1 P11 spec S.1 item 6, S.2, §C "The rateLimited rule"; charter §2 C7, §3, §4). Pure logic: what the
// sign-in Well shows, when a press may start the port, and which notice a typed outcome draws.
//
//   · It holds no wait of its own (RA-170, P11-R2-3): the page reads the port's waitUntil() and passes `waitHeld`.
//   · It never reads an outcome's `stage` (only src/app/adapters/signInAdapter.ts does, P1 §2) and never a `message`
//     (RA-34): a Google-stage outcome never reaches this page as an error, because the route has already left for P1's
//     age page (item 94), so every `failed` it is handed is drawn by its kind.
//   · The minutes are whole, rounded up, at least 1, only for a server wait of 1 to 900 s; anything else is the
//     number-less rateLimitedLater (DEC-196, RA-170).

import type { CatalogLanguage } from '../../app/ports/common.ts';
import type { SignInFailureKind, SignInOutcome } from '../../app/ports/signIn.ts';

/** The auth limiter's window (backend/app/middleware/rateLimiter.js): a longer wait gets no number (RA-170). */
const WAIT_MAX_SEC = 900;

export type WellView = 'termsHint' | 'waitHint' | 'button';

/** What the Well holds: the terms hint until ticked, the wait hint while a wait runs, else the Google button. */
export function wellView(state: { readonly ticked: boolean; readonly waitHeld: boolean }): WellView {
  if (!state.ticked) return 'termsHint';
  return state.waitHeld ? 'waitHint' : 'button';
}

/** A press starts the port only ticked, free of the latch and outside a wait (QA-176, RA-160): else 0 Google calls. */
export function canStart(state: { readonly ticked: boolean; readonly busy: boolean; readonly waitHeld: boolean }): boolean {
  return state.ticked && !state.busy && !state.waitHeld;
}

export type NoticeKey =
  | 'signIn.error.network'
  | 'signIn.error.noEmail'
  | 'signIn.error.rateLimited'
  | 'signIn.error.rateLimitedLater'
  | 'signIn.error.server'
  | 'signIn.error.rejected'
  | 'signIn.error.generic'
  | 'signIn.error.termsOutdated'
  | 'signIn.error.attestationRequired';

export type Notice = { readonly key: NoticeKey; readonly args?: { readonly minutes: number } };

/** Whole minutes, rounded up, at least 1, for a server wait of 1 to 900 s; null otherwise (no number). */
export function rateLimitedMinutes(retryAfterSec: number | undefined): number | null {
  if (typeof retryAfterSec !== 'number' || !Number.isInteger(retryAfterSec)) return null;
  if (retryAfterSec < 1 || retryAfterSec > WAIT_MAX_SEC) return null;
  return Math.max(1, Math.ceil(retryAfterSec / 60));
}

const KIND_KEY: Readonly<Record<Exclude<SignInFailureKind, 'rateLimited'>, NoticeKey>> = {
  network: 'signIn.error.network',
  noEmail: 'signIn.error.noEmail',
  server: 'signIn.error.server',
  rejected: 'signIn.error.rejected',
  unknown: 'signIn.error.generic',
  termsOutdated: 'signIn.error.termsOutdated',
  attestationRequired: 'signIn.error.attestationRequired',
  // Google-stage only, so never drawn here (item 94; its key is retired). Should one arrive, the generic words.
  playServices: 'signIn.error.generic',
};

/**
 * The notice an outcome draws: a Notice, null for nothing (a success, a cancel, a refusal: the route changes or the
 * page stays as it was before the press), or 'keep' for inProgress, which changes nothing (RA-166 hole 3).
 */
export function noticeFor(outcome: SignInOutcome): Notice | null | 'keep' {
  switch (outcome.type) {
    case 'inProgress':
      return 'keep';
    case 'failed': {
      if (outcome.kind !== 'rateLimited') return { key: KIND_KEY[outcome.kind] };
      const minutes = rateLimitedMinutes(outcome.retryAfterSec);
      return minutes === null ? { key: 'signIn.error.rateLimitedLater' } : { key: 'signIn.error.rateLimited', args: { minutes } };
    }
    default:
      return null;
  }
}

/** True for the two rate-limit notices, which leave when the wait ends (S.2 wait.over). */
export function isWaitNotice(notice: Notice | null): boolean {
  return notice !== null && (notice.key === 'signIn.error.rateLimited' || notice.key === 'signIn.error.rateLimitedLater');
}

/** The catalog language from the copy port's locale (item 93): the catalog rendered, never the device setting. */
export function catalogLanguage(locale: string): CatalogLanguage {
  return /^he(?:-|$)/i.test(locale) ? 'he' : 'en';
}

/** The type script for a catalog language. */
export function scriptFor(language: CatalogLanguage): 'latin' | 'hebrew' {
  return language === 'he' ? 'hebrew' : 'latin';
}

/**
 * The keyboard and TalkBack stops after the text, in order (spec X "Order"; D345-8): each sits in its own full-width
 * row, one below the other, so Android's focus sort can only take them top to bottom. `legalLinks.terms` is drawn only
 * once TERMS_OF_USE_LABEL is bound (the held branch); `status` only while it shows.
 */
export const P11_FOCUS_ORDER = ['legalLinks.privacy', 'legalLinks.terms', 'termsBox', 'status', 'googleSignIn'] as const;

export interface ContactSegment {
  readonly text: string;
  /** True for an e-mail address, which the page draws as one unbreakable unit (screen 156: it broke at ".com"). */
  readonly contact: boolean;
}

const CONTACT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

/** Splits a line at its e-mail addresses; the text is kept whole and in order (no character added or removed). */
export function splitContacts(text: string): readonly ContactSegment[] {
  const out: ContactSegment[] = [];
  let at = 0;
  for (const m of text.matchAll(CONTACT)) {
    // a sentence's full stop after the address is not part of it
    const found = m[0].replace(/\.+$/, '');
    const index = m.index ?? 0;
    if (index > at) out.push({ text: text.slice(at, index), contact: false });
    out.push({ text: found, contact: true });
    at = index + found.length;
  }
  if (at < text.length) out.push({ text: text.slice(at), contact: false });
  return out;
}
