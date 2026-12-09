// What P5 draws (spec §2.1, §3 document modes, §4 states), as data: the page maps this onto components and never
// decides a key itself. Pure: no React.
//
//   · Regulated text comes from one source per render: `held` (every R key a heldCopy ReservedSlot at its budget, the
//     batch mode) or `draft` (the TEST BUILD ONLY unapproved draft, copy/testBuildDraft.ts, for the owner's look at the
//     test build). A key the draft has no proposal for stays held either way.
//   · preview (capture not approved, every build before M4) shows the marker and the proposed version, and no pair;
//     inForce shows the version and the pair.
//   · Nothing above the pair is computed at runtime except the version digits (spec §3).

import type { ConsentBlock } from '../../design/v2/components/ConsentDocument/ConsentDocument.tsx';
import type { ConsentIntent } from '../../app/ports/consent.ts';
import { framingOf, latched, type ConsentState } from './consentModel.ts';
import { DOCUMENT_HELD_SECTIONS, R_BUDGETS, type HeldBudget, type P5RKey } from './copy/keys.ts';
import { TEST_BUILD_DRAFT_EN } from './copy/testBuildDraft.ts';

export type RegulatedSource = 'draft' | 'held';

export type Piece =
  | { readonly kind: 'text'; readonly key: P5RKey; readonly text: string }
  | { readonly kind: 'held'; readonly key: P5RKey; readonly budget: HeldBudget };

/** A notice in the state-notice position: an R piece, or the N check error. */
export type Notice = Piece;

export type Footer =
  | { readonly kind: 'none' }
  | { readonly kind: 'pair'; readonly decline: Piece; readonly agree: Piece }
  /** submit_error: Decline + Try again (consent.retry, N), equal geometry (AG4-B3-01 A). */
  | { readonly kind: 'retryPair'; readonly decline: Piece }
  | { readonly kind: 'close' }
  /** decline_error: Try again (secondary), then Close (text). No Agree. */
  | { readonly kind: 'retryClose' }
  | { readonly kind: 'ack'; readonly text: Piece };

export interface ScreenView {
  readonly title: Piece | null;
  readonly aiLine: Piece | null;
  readonly subtitle: Piece | null;
  /** needs_update's body (in place of the subtitle). */
  readonly body: Piece | null;
  readonly notice: Notice | null;
  readonly checkError: boolean;
  readonly document: boolean;
  readonly marker: Piece | null;
  readonly version: Piece | null;
  readonly privacyLink: boolean;
  readonly status: 'checking' | 'submitting' | null;
  readonly footer: Footer;
  readonly latched: boolean;
}

/** The ICU subset P5's keys use: a plain {name} argument. */
function fill(text: string, args: Readonly<Record<string, string | number>> | undefined): string {
  if (!args) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in args ? String(args[name]) : whole));
}

export function regulated(key: P5RKey, source: RegulatedSource, args?: Readonly<Record<string, string | number>>): Piece {
  const draft = source === 'draft' ? TEST_BUILD_DRAFT_EN.keys[key] : undefined;
  if (draft === undefined) return { kind: 'held', key, budget: R_BUDGETS[key] };
  return { kind: 'text', key, text: fill(draft, args) };
}

export type DocumentView = { readonly kind: 'blocks'; readonly blocks: readonly ConsentBlock[] } | { readonly kind: 'held'; readonly sections: number };

/** The document: the draft's sections, its category list exactly the categories a grant sends, in their order. */
export function documentView(source: RegulatedSource, categories: readonly string[]): DocumentView {
  if (source === 'held') return { kind: 'held', sections: DOCUMENT_HELD_SECTIONS };
  const labels = TEST_BUILD_DRAFT_EN.categories;
  const blocks: ConsentBlock[] = [];
  for (const section of TEST_BUILD_DRAFT_EN.document) {
    blocks.push({ kind: 'heading', text: section.heading });
    for (const p of section.paragraphs) blocks.push({ kind: 'paragraph', text: p });
    if (section.categories) blocks.push({ kind: 'list', items: categories.map((id) => ({ text: labels[id] ?? id })) });
  }
  return { kind: 'blocks', blocks };
}

/** The proposed text's version is set at M4 (C-P5-2 moves 1 → N); until then the preview names it N. */
export const PROPOSED_VERSION_LABEL = '⟦N⟧';

const subtitleKey = (framing: ConsentIntent): P5RKey => `consent.subtitle.${framing}` as P5RKey;
const ackKey = (framing: ConsentIntent): P5RKey => `consent.ack.${framing}` as P5RKey;

const EMPTY: ScreenView = {
  title: null,
  aiLine: null,
  subtitle: null,
  body: null,
  notice: null,
  checkError: false,
  document: false,
  marker: null,
  version: null,
  privacyLink: false,
  status: null,
  footer: { kind: 'none' },
  latched: false,
};

export function screenView(state: ConsentState, source: RegulatedSource): ScreenView {
  const r = (key: P5RKey, args?: Readonly<Record<string, string | number>>) => regulated(key, source, args);
  const framing = framingOf(state);
  const busy = latched(state);
  // The question's surface: everything above the pair (spec §3's hashed screen), in reading order.
  const question = (): ScreenView => ({
    ...EMPTY,
    title: r(state.stale ? 'consent.title.renew' : 'consent.title.first'),
    aiLine: r('legal.aiDisclosure.short'),
    subtitle: r(subtitleKey(framing)),
    document: true,
    version: r('consent.version', { version: state.version ?? state.clientVersion }),
    privacyLink: true,
    latched: busy,
  });
  const pair: Footer = { kind: 'pair', decline: r('consent.decline'), agree: r('consent.agree') };
  switch (state.phase) {
    case 'checking':
      return { ...EMPTY, status: 'checking', latched: true };
    case 'check_error':
      return { ...EMPTY, checkError: true, footer: { kind: 'close' } };
    case 'preview_only': {
      // TEST BUILD (draft): the page cannot grant anything here, so it is a review of proposed text and not a step the person
      // chose ("You chose to set up Health Connect" is false when it was opened from P9); and the proposed version's number
      // is open until M4, so its line is left out rather than showing ⟦N⟧. Held source (the batch) keeps both slots as specified.
      const draft = source === 'draft';
      return {
        ...EMPTY,
        title: r('consent.title.first'),
        aiLine: r('legal.aiDisclosure.short'),
        subtitle: draft ? null : r(subtitleKey(state.intent)),
        notice: r('consent.notice.unavailable'),
        document: true,
        marker: r('consent.preview.marker'),
        version: draft ? null : r('consent.version.proposed', { version: PROPOSED_VERSION_LABEL }),
        privacyLink: true,
        footer: { kind: 'close' },
      };
    }
    case 'consent_required':
    case 'consent_stale':
      return { ...question(), status: state.pending !== null && state.pending.cause !== 'foreground' ? 'checking' : null, footer: pair };
    case 'submitting_grant':
    case 'declining':
      return { ...question(), status: 'submitting', footer: pair };
    case 'submit_error':
      return {
        ...question(),
        notice: r(state.submitFromStale ? 'consent.error.submit.renew' : 'consent.error.submit'),
        status: state.pending !== null ? 'checking' : null,
        footer: { kind: 'retryPair', decline: r('consent.decline') },
      };
    case 'decline_error':
      return { ...question(), notice: r('consent.error.decline'), footer: { kind: 'retryClose' } };
    case 'granted_ack':
      return { ...question(), footer: { kind: 'ack', text: r(ackKey(framing)) } };
    case 'needs_update': {
      const dir = state.direction ?? 'clientOld';
      return {
        ...EMPTY,
        title: r(`consent.needsUpdate.${dir}.title` as P5RKey),
        body: r(`consent.needsUpdate.${dir}.body` as P5RKey),
        footer: { kind: 'close' },
      };
    }
    case 'settled':
      return EMPTY;
  }
}
